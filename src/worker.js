// StamPON API (Cloudflare Worker)
// - /api/v/:id   GET / PUT / DELETE  … encrypted sync vault (the server never sees the contents)
// - /api/ping    POST                 … anonymous daily-active count (random device id only)
// Everything else is served from ./public (static assets).

const MAX_BODY = 1_900_000; // D1 values must stay under 2 MB
let ready = null;

function init(db) {
  if (!ready) {
    ready = db.batch([
      db.prepare(
        "CREATE TABLE IF NOT EXISTS vaults (id TEXT PRIMARY KEY, ver INTEGER NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS pings (dev TEXT NOT NULL, day TEXT NOT NULL, s INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (dev, day))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, kind TEXT NOT NULL, msg TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '', ua TEXT NOT NULL DEFAULT '', iph TEXT NOT NULL DEFAULT '')"
      ),
    ]).catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return { tooBig: true };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { body: null };
  }
}

async function vault(request, env, id) {
  const db = env.DB;
  if (request.method === "GET") {
    const row = await db.prepare("SELECT ver, data, updated FROM vaults WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "not_found" }, 404);
    return json(row);
  }
  if (request.method === "PUT") {
    const { body, tooBig } = await readJson(request);
    if (tooBig) return json({ error: "too_large" }, 413);
    if (!body || typeof body.data !== "string" || !Number.isInteger(body.ver) || body.ver < 0) {
      return json({ error: "bad_request" }, 400);
    }
    const now = Date.now();
    let res;
    if (body.ver === 0) {
      res = await db
        .prepare("INSERT INTO vaults (id, ver, data, created, updated) VALUES (?, 1, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
        .bind(id, body.data, now, now)
        .run();
    } else {
      res = await db
        .prepare("UPDATE vaults SET ver = ver + 1, data = ?, updated = ? WHERE id = ? AND ver = ?")
        .bind(body.data, now, id, body.ver)
        .run();
    }
    if (!res.meta || res.meta.changes !== 1) {
      const cur = await db.prepare("SELECT ver FROM vaults WHERE id = ?").bind(id).first();
      return json({ error: "conflict", ver: cur ? cur.ver : 0 }, 409);
    }
    return json({ ver: body.ver + 1 });
  }
  if (request.method === "DELETE") {
    await db.prepare("DELETE FROM vaults WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  return json({ error: "method" }, 405);
}

async function ping(request, env) {
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const { body } = await readJson(request);
  const dev = body && typeof body.d === "string" ? body.d : "";
  if (!/^[0-9a-f]{16,40}$/.test(dev)) return json({ error: "bad_request" }, 400);
  const day = new Date().toISOString().slice(0, 10);
  await env.DB
    .prepare("INSERT INTO pings (dev, day, s) VALUES (?, ?, ?) ON CONFLICT(dev, day) DO UPDATE SET s = max(s, excluded.s)")
    .bind(dev, day, body.s ? 1 : 0)
    .run();
  return json({ ok: true });
}

const FB_KINDS = ["bug", "request", "thanks", "other"];

async function sha(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Feedback form. Stored in D1 table `feedback`. A short hash of the IP is kept only to limit repeated posts.
async function feedback(request, env) {
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const { body, tooBig } = await readJson(request);
  if (tooBig) return json({ error: "too_large" }, 413);
  if (!body || typeof body !== "object") return json({ error: "bad_request" }, 400);
  if (typeof body.website === "string" && body.website !== "") return json({ ok: true }); // honeypot: pretend success
  const kind = FB_KINDS.includes(body.kind) ? body.kind : "";
  const msg = typeof body.msg === "string" ? body.msg.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim().slice(0, 200) : "";
  const lang = typeof body.lang === "string" ? body.lang.slice(0, 10) : "";
  if (!kind || msg.length < 2) return json({ error: "bad_request" }, 400);
  if (msg.length > 3000) return json({ error: "too_long" }, 413);
  const ip = request.headers.get("cf-connecting-ip") || "";
  const iph = await sha("fb|" + ip);
  const now = Date.now();
  const recent = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM feedback WHERE iph = ? AND created > ?")
    .bind(iph, now - 3600_000)
    .first();
  if (recent && recent.n >= 5) return json({ error: "rate_limited" }, 429);
  const ua = (request.headers.get("user-agent") || "").slice(0, 200);
  await env.DB
    .prepare("INSERT INTO feedback (created, kind, msg, contact, lang, ua, iph) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(now, kind, msg, contact, lang, ua, iph)
    .run();
  return json({ ok: true });
}

// Calendar reminders as a plain .ics response, so iOS/Android can offer "Add to Calendar" in one tap (no file saving).
function calIcs(url) {
  let arr;
  try { arr = JSON.parse(url.searchParams.get("x") || "[]"); } catch (e) { arr = null; }
  if (!Array.isArray(arr) || arr.length > 16) return new Response("bad request", { status: 400 });
  const BYD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  const st = d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + "T" + z(d.getUTCHours()) + z(d.getUTCMinutes()) + "00Z";
  const esc = (t) => String(t).replace(/[,;\\\r\n]/g, " ").slice(0, 40);
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//StampCalendar//JP//EN", "CALSCALE:GREGORIAN"];
  for (const r of arr) {
    if (!r || typeof r.n !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(String(r.id)) || !Array.isArray(r.d) || !r.d.length || r.d.length > 7 || !r.d.every((x) => Number.isInteger(x) && x >= 0 && x <= 6) || !/^\d{2}:\d{2}$/.test(String(r.t)) || !/^\d{8}$/.test(String(r.s))) continue;
    const days = Array.from(new Set(r.d)).sort();
    const ds = r.s + "T" + r.t.replace(":", "") + "00";
    L.push("BEGIN:VEVENT", "UID:" + r.id + "-" + days.join("") + "@stampcal", "DTSTAMP:" + st, "DTSTART:" + ds, "DURATION:PT10M",
      "RRULE:FREQ=WEEKLY;BYDAY=" + days.map((x) => BYD[x]).join(","), "SUMMARY:" + esc(r.n), "DESCRIPTION:StamPON",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc(r.n), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return new Response(L.join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="stamp-reminders.ics"', "Cache-Control": "no-store" } });
}

// English link-preview card for the app link: /?lang=en  (crawlers do not run JS, so swap the meta tags here)
const JA_DESC = "StamPON! は、毎日の小さな「できた!」にスタンプを押していく、スタンプカレンダーです。";
const EN_DESC = "StamPON! is a stamp calendar for collecting your small daily wins.";
async function enCard(request, env) {
  const res = await env.ASSETS.fetch(request);
  const ct = res.headers.get("Content-Type") || "";
  if (!res.ok || !ct.includes("text/html")) return res;
  let t = await res.text();
  t = t.split(JA_DESC).join(EN_DESC).split("/og/og_ja.png").join("/og/og_en.png").split('content="ja_JP"').join('content="en_US"');
  return new Response(t, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/cal/reminders.ics") return calIcs(url);
    if (url.pathname.startsWith("/api/")) {
      try {
        if (!env.DB) return json({ error: "no_db" }, 503);
        await init(env.DB);
        const m = url.pathname.match(/^\/api\/v\/([0-9a-f]{64})$/);
        if (m) return await vault(request, env, m[1]);
        if (url.pathname === "/api/ping") return await ping(request, env);
        if (url.pathname === "/api/feedback") return await feedback(request, env);
        if (url.pathname === "/api/health") return json({ ok: true });
        return json({ error: "not_found" }, 404);
      } catch (e) {
        return json({ error: "server" }, 500);
      }
    }
    if ((url.pathname === "/" || url.pathname === "/index.html") && url.searchParams.get("lang") === "en" && request.method === "GET") return enCard(request, env);
    return env.ASSETS.fetch(request);
  },
};
