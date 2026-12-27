// StamPON optional daily nudge, done with Web Push (no message content is ever sent).
//
// What the server keeps for a person who turns the nudge on (and deletes when they turn it off):
//   - the push address of ONE device (an opaque URL issued by Apple/Google/Mozilla),
//   - the time they chose, their time zone, the date they last opened the app, the date we last nudged.
// It never receives or stores their records. The push itself carries no text: the app's service worker
// shows a fixed "StamPON!" notification and puts a badge on the icon.
//
// Endpoints (all under /api/push/):
//   GET  key                 -> { k }                   public VAPID key the browser needs to subscribe
//   POST sub  {endpoint,t,tz}-> { id }                  register / update this device
//   POST seen {id,day,tz?}   -> { ok }                  "the app was opened today" (suppresses today's nudge)
//   POST off  {id}           -> { ok }                  delete this device
//   POST test {id}           -> { status }              send one push now (not served on stampon.app)
// A scheduled run (every 5 minutes) calls runPush().

const enc = new TextEncoder();

const MAX_SUBS = 20000; // hard cap on stored devices
const MAX_SEND_PER_RUN = 40; // Workers free plan allows 50 subrequests per run (1 select + 2 batches + sends)
const WINDOW_MIN = 90; // a nudge is still sent up to this many minutes after the chosen time
const MAX_FAILS = 5;

// The server will POST to the address a browser gives us, so only genuine push services are accepted
// (otherwise this could be used to make our server call arbitrary URLs).
const HOSTS = ["web.push.apple.com", "fcm.googleapis.com", "updates.push.services.mozilla.com"];
const HOST_SUFFIXES = [".push.apple.com", ".notify.windows.com", ".push.services.mozilla.com"];

export function okEndpoint(ep) {
  if (typeof ep !== "string" || ep.length > 700) return false;
  let u;
  try { u = new URL(ep); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const h = u.hostname.toLowerCase();
  return HOSTS.includes(h) || HOST_SUFFIXES.some((s) => h.endsWith(s));
}

export function okTime(t) { return typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t); }

export function okTz(tz) {
  if (typeof tz !== "string" || !/^[A-Za-z0-9_\/+-]{1,64}$/.test(tz)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}

// Local calendar date (YYYY-MM-DD) and minutes since local midnight for an instant in a time zone.
export function localParts(ms, tz) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return { day: `${o.year}-${o.month}-${o.day}`, min: +o.hour * 60 + +o.minute };
}

function minutesOf(t) { const [h, m] = t.split(":"); return +h * 60 + +m; }

function b64u(buf) {
  const b = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// --- VAPID (the signing key that lets us send pushes). Generated once and kept in the database so no secret
// ever needs to live in the (public) repository. The test and live databases therefore have different keys.
let vapidCache = null;

async function getVapid(env) {
  if (vapidCache) return vapidCache;
  const db = env.DB;
  let row = await db.prepare("SELECT v FROM push_keys WHERE k = 'vapid'").first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
    const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
    await db.prepare("INSERT OR IGNORE INTO push_keys (k, v) VALUES ('vapid', ?)").bind(JSON.stringify({ priv, pub })).run();
    row = await db.prepare("SELECT v FROM push_keys WHERE k = 'vapid'").first(); // in case another request won the race
  }
  const { priv, pub } = JSON.parse(row.v);
  const key = await crypto.subtle.importKey("jwk", priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  vapidCache = { key, pub };
  return vapidCache;
}

export async function vapidHeader(env, endpoint, nowMs = Date.now()) {
  const { key, pub } = await getVapid(env);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(nowMs / 1000) + 12 * 3600,
    sub: "mailto:contact@stampon.app",
  })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + claims)); // raw r||s, as JWT wants
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${pub}`;
}

// One content-less push. Returns the HTTP status (0 on network failure).
export async function sendPush(env, endpoint, detail = false) {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapidHeader(env, endpoint),
        TTL: "3600", // if it cannot be delivered within an hour it is not worth showing later
        Urgency: "normal",
        // (no Topic header: Apple rejects it with BadWebPushTopic; the notification tag already merges repeats)
      },
    });
    if (detail) return { status: res.status, body: (await res.text().catch(() => "")).slice(0, 200) };
    return res.status;
  } catch (e) {
    if (detail) return { status: 0, body: String(e && e.message).slice(0, 200) };
    return 0;
  }
}

// Decide who is due and nudge them. `send` can be replaced in tests.
export async function runPush(env, nowMs = Date.now(), send = (ep) => sendPush(env, ep)) {
  const db = env.DB;
  const { results } = await db.prepare("SELECT id, endpoint, t, tz, seen, sent FROM push_subs WHERE fails < ?").bind(MAX_FAILS).all();
  const due = [];
  for (const s of results || []) {
    let lp;
    try { lp = localParts(nowMs, s.tz); } catch { continue; }
    if (s.seen === lp.day || s.sent === lp.day) continue; // already opened the app today, or already nudged today
    const target = minutesOf(s.t);
    if (lp.min < target || lp.min > target + WINDOW_MIN) continue;
    due.push({ ...s, day: lp.day });
    if (due.length >= MAX_SEND_PER_RUN) break;
  }
  if (!due.length) return { due: 0, sent: 0, removed: 0 };
  // Mark first, send second: if this run dies halfway, nobody is nudged twice.
  await db.batch(due.map((s) => db.prepare("UPDATE push_subs SET sent = ? WHERE id = ?").bind(s.day, s.id)));
  const codes = await Promise.all(due.map((s) => send(s.endpoint)));
  let sent = 0, removed = 0;
  const stmts = [];
  due.forEach((s, i) => {
    const c = codes[i];
    if (c === 404 || c === 410) { removed++; stmts.push(db.prepare("DELETE FROM push_subs WHERE id = ?").bind(s.id)); } // the device unsubscribed
    else if (c >= 200 && c < 300) { sent++; stmts.push(db.prepare("UPDATE push_subs SET fails = 0 WHERE id = ?").bind(s.id)); }
    else stmts.push(db.prepare("UPDATE push_subs SET fails = fails + 1 WHERE id = ?").bind(s.id));
  });
  await db.batch(stmts);
  return { due: due.length, sent, removed };
}

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS push_subs (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, t TEXT NOT NULL, tz TEXT NOT NULL, seen TEXT NOT NULL DEFAULT '', sent TEXT NOT NULL DEFAULT '', fails INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS push_keys (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];
export function pushSchema(db) { return SCHEMA.map((s) => db.prepare(s)); }

// h = { json, readJson, limited (database based), memLimited (in memory) } from worker.js
export async function handlePush(request, env, url, h) {
  const { json, readJson, limited, memLimited } = h;
  const db = env.DB;
  const name = url.pathname.slice("/api/push/".length);
  if (memLimited(request, "push", 120, 60_000)) return json({ error: "rate_limited" }, 429);

  if (name === "key" && request.method === "GET") {
    return json({ k: (await getVapid(env)).pub });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const { body } = await readJson(request);
  if (!body || typeof body !== "object") return json({ error: "bad_request" }, 400);

  if (name === "sub") {
    const { endpoint, t, tz } = body;
    if (!okEndpoint(endpoint) || !okTime(t) || !okTz(tz)) return json({ error: "bad_request" }, 400);
    if (await limited(request, env, "psub", 20, 3600_000)) return json({ error: "rate_limited" }, 429);
    const n = await db.prepare("SELECT COUNT(*) AS n FROM push_subs").first();
    const id = await sha256hex(endpoint);
    if (n && n.n >= MAX_SUBS) {
      const exists = await db.prepare("SELECT 1 AS x FROM push_subs WHERE id = ?").bind(id).first();
      if (!exists) return json({ error: "full" }, 503);
    }
    // If today's chosen time has already passed, the first nudge is tomorrow (not a surprise one right now).
    const lp = localParts(Date.now(), tz);
    const sent = lp.min >= minutesOf(t) ? lp.day : "";
    await db.prepare(
      "INSERT INTO push_subs (id, endpoint, t, tz, seen, sent, fails, created) VALUES (?, ?, ?, ?, ?, ?, 0, ?) " +
      "ON CONFLICT(id) DO UPDATE SET t = excluded.t, tz = excluded.tz, sent = excluded.sent, fails = 0"
    ).bind(id, endpoint, t, tz, lp.day, sent, Date.now()).run();
    return json({ id });
  }

  const id = body.id;
  if (typeof id !== "string" || !/^[0-9a-f]{64}$/.test(id)) return json({ error: "bad_request" }, 400);

  if (name === "seen") {
    const day = body.day;
    if (typeof day !== "string" || !/^\d{4}-\d\d-\d\d$/.test(day)) return json({ error: "bad_request" }, 400);
    if (Math.abs(Date.parse(day + "T12:00:00Z") - Date.now()) > 2 * 86400_000) return json({ error: "bad_request" }, 400);
    let r;
    if (body.tz !== undefined && okTz(body.tz)) r = await db.prepare("UPDATE push_subs SET seen = ?, tz = ? WHERE id = ?").bind(day, body.tz, id).run();
    else r = await db.prepare("UPDATE push_subs SET seen = ? WHERE id = ?").bind(day, id).run();
    const changed = r && r.meta ? r.meta.changes : 0;
    return json({ ok: true, known: changed > 0 });
  }
  if (name === "off") {
    await db.prepare("DELETE FROM push_subs WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (name === "test") {
    if (url.hostname === "stampon.app") return json({ error: "not_found" }, 404);
    if (await limited(request, env, "ptest", 10, 3600_000)) return json({ error: "rate_limited" }, 429);
    const row = await db.prepare("SELECT endpoint FROM push_subs WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "unknown" }, 404);
    const d = await sendPush(env, row.endpoint, true);
    return json({ status: d.status, reason: d.body });
  }
  return json({ error: "not_found" }, 404);
}
