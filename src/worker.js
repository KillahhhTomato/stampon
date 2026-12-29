// StamPON API (Cloudflare Worker)
// - /api/v/:id   GET / PUT / DELETE  … encrypted sync vault (the server never sees the contents)
// - /api/ping    POST                 … anonymous daily-active count (random device id only)
// Everything else is served from ./public (static assets).

import { handlePush, pushSchema, runPush } from "./push.js";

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
      db.prepare("CREATE TABLE IF NOT EXISTS rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, w INTEGER NOT NULL)"),
      ...pushSchema(db),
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

// Fixed-window rate limit per (action, source). Source is a short hash of the IP; entries are purged after a day.
// If the IP header is missing (local testing) no limit is applied.
async function limited(request, env, action, max, windowMs, peek = false) {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return false;
  const k = action + "|" + (await sha("rl|" + ip));
  const now = Date.now();
  if (peek) {
    const r = await env.DB.prepare("SELECT n, w FROM rl WHERE k = ?").bind(k).first();
    return !!r && r.w >= now - windowMs && r.n >= max;
  }
  await env.DB
    .prepare("INSERT INTO rl (k, n, w) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN w < ? THEN 1 ELSE n + 1 END, w = CASE WHEN w < ? THEN ? ELSE w END")
    .bind(k, now, now - windowMs, now - windowMs, now)
    .run();
  const row = await env.DB.prepare("SELECT n FROM rl WHERE k = ?").bind(k).first();
  if (Math.random() < 0.02) await env.DB.prepare("DELETE FROM rl WHERE w < ?").bind(now - 86400000).run();
  return !!row && row.n > max;
}

// Cheap in-memory limiter for sync traffic. It costs no database rows (so normal syncing does not use up the daily
// free write budget) and only lives as long as this Worker instance; it blunts bursts and id-guessing, not slow trickles.
// The raw IP is only held in memory and is never stored.
const memHits = new Map();
function memLimited(request, action, max, windowMs) {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return false;
  const now = Date.now();
  const k = action + "|" + ip;
  let e = memHits.get(k);
  if (!e || e.w < now - windowMs) {
    e = { n: 0, w: now };
    memHits.set(k, e);
    if (memHits.size > 5000) {
      for (const [kk, v] of memHits) if (v.w < now - windowMs) memHits.delete(kk);
      if (memHits.size > 5000) memHits.clear();
    }
  }
  e.n++;
  return e.n > max;
}

async function readJson(request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return { tooBig: true };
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
  // Generous limits: normal use is a handful of calls per minute. Bursts and id-guessing get a 429.
  const vmax = request.method === "GET" ? 120 : request.method === "DELETE" ? 10 : 60;
  if (memLimited(request, "v" + request.method, vmax, 60_000)) return json({ error: "rate_limited" }, 429);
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
      if (await limited(request, env, "vc", 10, 3600_000)) return json({ error: "rate_limited" }, 429);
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
  if (await limited(request, env, "pg", 60, 3600_000)) return json({ error: "rate_limited" }, 429);
  const day = new Date().toISOString().slice(0, 10);
  // Housekeeping: drop usage counts older than ~13 months (about 1 call in 200).
  if (Math.random() < 0.005) await env.DB.prepare("DELETE FROM pings WHERE day < date('now','-400 day')").run();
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
  await env.DB.prepare("UPDATE feedback SET iph = '' WHERE iph != '' AND created < ?").bind(now - 86400000).run();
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

// ---- /admin : private usage dashboard (aggregate numbers only; password = Worker secret ADMIN_KEY) ----
// Password check: the server keeps only a salted SHA-256 of the password (ADMIN_HASH), never the password itself.
// A Worker secret ADMIN_KEY, if present, is also accepted.
const ADMIN_SALT = "stampon-admin-v1:";
const ADMIN_HASH = ""; // legacy (fast hash). Accepted only while ADMIN_HASH2 is empty.
// v2: the browser first stretches the password (PBKDF2, 600k iterations) and sends the result; the server keeps only
// sha256(ADMIN_SALT2 + stretched). Even though this hash is in a public repo, every guess costs PBKDF2 work.
const ADMIN_SALT2 = "stampon-admin-v2:";
const ADMIN_HASH2 = "b88834ed84a5458f88abb5643ac389959c10e05160bb06ae8fbfb313cf93f9c7";
async function sha256hex(t) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sameStr(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function keyOk(given, env, v) {
  if (!given || given.length > 300) return false;
  if (v === "2") return !!ADMIN_HASH2 && sameStr(await sha256hex(ADMIN_SALT2 + given), ADMIN_HASH2);
  if (ADMIN_HASH2) return false; // legacy login is switched off once v2 is set
  let ok = false;
  if (ADMIN_HASH) ok = sameStr(await sha256hex(ADMIN_SALT + given), ADMIN_HASH);
  if (!ok && env.ADMIN_KEY) ok = sameStr(await sha256hex("k:" + given), await sha256hex("k:" + env.ADMIN_KEY));
  return ok;
}

async function adminStats(request, env) {
  if (!ADMIN_HASH2 && !ADMIN_HASH && !env.ADMIN_KEY) return json({ error: "not_configured" }, 503);
  await init(env.DB);
  if (request.headers.get("x-admin-v") === "2" && !ADMIN_HASH2) return json({ error: "v2_off" }, 400);
  if (await limited(request, env, "adf", 10, 600_000, true)) return json({ error: "rate_limited" }, 429);
  if (!(await keyOk(request.headers.get("x-admin-key"), env, request.headers.get("x-admin-v")))) {
    await limited(request, env, "adf", 10, 600_000);
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "denied" }, 401);
  }
  const q = (sql) => env.DB.prepare(sql).all().then((r) => r.results || []);
  const [daily, news, total, wau, ret, fb] = await Promise.all([
    q("SELECT day, COUNT(*) AS u, SUM(CASE WHEN s>0 THEN 1 ELSE 0 END) AS s FROM pings WHERE day >= date('now','-29 day') GROUP BY day ORDER BY day"),
    q("SELECT first_day AS day, COUNT(*) AS n FROM (SELECT dev, MIN(day) AS first_day FROM pings GROUP BY dev) WHERE first_day >= date('now','-29 day') GROUP BY first_day"),
    q("SELECT COUNT(DISTINCT dev) AS n FROM pings"),
    q("SELECT COUNT(DISTINCT dev) AS n FROM pings WHERE day >= date('now','-6 day')"),
    q("SELECT COUNT(*) AS base, SUM(CASE WHEN last_day >= date(first_day,'+7 day') THEN 1 ELSE 0 END) AS kept, SUM(CASE WHEN last_day > first_day THEN 1 ELSE 0 END) AS back FROM (SELECT dev, MIN(day) AS first_day, MAX(day) AS last_day FROM pings GROUP BY dev) WHERE first_day <= date('now','-7 day')"),
    q("SELECT created, kind, msg, contact, lang FROM feedback ORDER BY id DESC LIMIT 20"),
  ]);
  return json({ daily, news, total: total[0]?.n || 0, wau: wau[0]?.n || 0, ret: ret[0] || { base: 0, kept: 0, back: 0 }, fb });
}

const ADMIN_HTML = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>StamPON! admin</title>
<style>
body{margin:0;font:15px/1.5 -apple-system,"Hiragino Sans",sans-serif;background:#f1f2f8;color:#222a44;padding:18px 14px 60px;max-width:760px;margin-inline:auto}
h1{font-size:20px;margin:6px 0 14px}h2{font-size:15px;margin:22px 0 8px}
.card{background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 2px 10px #0001}
.kpi{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.kpi div{background:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 2px 10px #0001}
.kpi b{display:block;font-size:26px}.kpi span{font-size:12px;color:#6b7390}
input,button{font:inherit;padding:10px 12px;border-radius:12px;border:1px solid #c9cde0}button{background:#222a44;color:#fff;border:0;cursor:pointer}
.bar{display:flex;align-items:center;gap:8px;font-size:12px;margin:3px 0}.bar .t{position:relative;display:block;height:14px;border-radius:7px;background:#8a6fd1;flex:none}.bar .t i{position:absolute;left:0;top:0;height:100%;background:#e7b84a;border-radius:7px}
.bar em{font-style:normal;width:44px;color:#6b7390;flex:none}.bar u{text-decoration:none;color:#6b7390;width:60px;flex:none}
.fb{border-top:1px solid #e3e5f0;padding:8px 0;font-size:13px;white-space:pre-wrap;word-break:break-word}.fb small{color:#6b7390;display:block}
.err{color:#c0392b;margin-top:8px}.note{font-size:12px;color:#6b7390;margin-top:6px}
</style></head><body><h1>StamPON! 利用状況</h1>
<div id="gate" class="card"><input id="k" type="password" placeholder="パスワード" autocomplete="current-password" style="width:60%"> <button id="go">開く</button><div id="err" class="err"></div></div>
<div id="out" hidden></div>
<details id="gen" class="card" style="margin-top:14px"><summary style="cursor:pointer">はじめての設定: パスワードを変換する</summary>
<p class="note">新しいパスワードを入れて「変換」を押すと、英数字の文字列が出ます。この文字列は、元のパスワードに戻せません。文字列だけを、Claudeに伝えてください。入力したパスワードは、このページの外に出ません。</p>
<input id="pw" type="text" placeholder="新しいパスワード(16文字以上・長いほど安全)" style="width:100%;box-sizing:border-box"> <p><button id="hb">変換</button></p>
<input id="hx" readonly placeholder="ここに文字列が出ます" style="width:100%;box-sizing:border-box;font-size:12px" onclick="this.select()"></details>
<script>
var K="";function $(i){return document.getElementById(i)}
function stretch(pw){var e=new TextEncoder();return crypto.subtle.importKey("raw",e.encode(pw),"PBKDF2",false,["deriveBits"]).then(function(k){return crypto.subtle.deriveBits({name:"PBKDF2",salt:e.encode("stampon-admin-v2"),iterations:600000,hash:"SHA-256"},k,256)}).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return("0"+x.toString(16)).slice(-2)}).join("")})}
function post(key,v){var h={"x-admin-key":key};if(v)h["x-admin-v"]=v;return fetch("/api/admin/stats",{method:"POST",headers:h,cache:"no-store"})}
function go(){K=$("k").value||sessionStorage.getItem("adm")||"";if(!K)return;$("err").textContent="確認中…";
 stretch(K).then(function(sk){return post(sk,"2")}).then(function(r){return r.status==400?post(K,""):r}).then(function(r){
  if(r.status==429){$("err").textContent="失敗が続いたため、10分ほど待ってください";return null}
  if(r.status==401){sessionStorage.removeItem("adm");$("err").textContent="パスワードが違います";return null}
  if(r.status==503){$("err").textContent="まだパスワードが設定されていません(下の「はじめての設定」を使います)";return null}
  return r.json()}).then(function(d){if(!d)return;sessionStorage.setItem("adm",K);$("gate").hidden=true;draw(d)}).catch(function(){$("err").textContent="読み込めませんでした"})}
function esc(t){return String(t).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function mkdays(){var a=[],t=new Date();for(var i=29;i>=0;i--){var d=new Date(t.getTime()-i*864e5);a.push(d.toISOString().slice(0,10))}return a}
function draw(d){var m={},n={};d.daily.forEach(function(x){m[x.day]=x});d.news.forEach(function(x){n[x.day]=x.n});
 var days=mkdays(),max=1;days.forEach(function(k){if(m[k]&&m[k].u>max)max=m[k].u});
 var r=d.ret,pct=r.base?Math.round(100*r.kept/r.base):null,back=r.base?Math.round(100*r.back/r.base):null,td=m[days[29]]||{u:0,s:0};
 var h='<div class="kpi"><div><b>'+d.total+'</b><span>これまでの端末数</span></div><div><b>'+d.wau+'</b><span>直近7日に使った端末</span></div><div><b>'+td.u+'</b><span>今日(UTC)の端末数</span></div><div><b>'+(pct===null?"–":pct+"%")+'</b><span>7日後にも使っている割合(対象 '+r.base+' 台)</span></div></div>';
 if(back!==null)h+='<div class="note">初めて開いた日から数日後に、もう一度開いた端末の割合: '+back+'%</div>';
 h+='<h2>日ごとの端末数(紫)。そのうち、クラウド同期オンの分(黄)。新=その日に初めて来た端末</h2><div class="card">';
 days.forEach(function(k){var x=m[k]||{u:0,s:0};h+='<div class="bar"><em>'+k.slice(5)+'</em><span class="t" style="width:'+Math.round(x.u/max*52)+'%"><i style="width:'+(x.u?Math.round(x.s/x.u*100):0)+'%"></i></span><u>'+x.u+' / 同期'+x.s+(n[k]?' / 新'+n[k]:'')+'</u></div>'});
 h+='</div><div class="note">日付は UTC です(アメリカ西海岸では、夕方に日付が変わります)。</div><h2>最近のフィードバック</h2><div class="card">';
 if(!d.fb.length)h+='<div class="note">まだありません</div>';
 d.fb.forEach(function(f,i){h+='<div class="fb"><small>'+new Date(f.created).toLocaleString("ja-JP")+' · '+esc(f.kind)+' · '+esc(f.lang)+(f.contact?' · '+esc(f.contact):'')+'</small><span id="f'+i+'"></span></div>'});
 h+='</div><p><button id="out2">閉じる</button></p>';$("out").innerHTML=h;$("out").hidden=false;
 d.fb.forEach(function(f,i){$("f"+i).textContent=f.msg});
 $("out2").onclick=function(){sessionStorage.removeItem("adm");location.reload()}}
$("hb").onclick=function(){var v=$("pw").value;if(v.length<16){$("hx").value="16文字以上にしてください";return}
 $("hx").value="変換中…";stretch(v).then(function(sk){return crypto.subtle.digest("SHA-256",new TextEncoder().encode("stampon-admin-v2:"+sk))}).then(function(b){$("hx").value=Array.from(new Uint8Array(b)).map(function(x){return("0"+x.toString(16)).slice(-2)}).join("");$("hx").select()})};
$("go").onclick=go;$("k").onkeydown=function(e){if(e.key=="Enter")go()};if(sessionStorage.getItem("adm")){$("k").value=sessionStorage.getItem("adm");go()}
</script></body></html>`;

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/cal/reminders.ics") return calIcs(url);
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
    }
    if (url.pathname === "/api/admin/stats" && request.method === "POST") {
      try { if (!env.DB) return json({ error: "no_db" }, 503); return await adminStats(request, env); } catch (e) { return json({ error: "server" }, 500); }
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        if (!env.DB) return json({ error: "no_db" }, 503);
        await init(env.DB);
        const m = url.pathname.match(/^\/api\/v\/([0-9a-f]{64})$/);
        if (m) return await vault(request, env, m[1]);
        if (url.pathname === "/api/ping") return await ping(request, env);
        if (url.pathname === "/api/feedback") return await feedback(request, env);
        if (url.pathname.startsWith("/api/push/")) return await handlePush(request, env, url, { json, readJson, limited, memLimited });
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

// Security headers on every response (static assets included).
function secure(res, url) {
  const r = new Response(res.body, res);
  const h = r.headers;
  const set = (k, v) => { if (!h.has(k)) h.set(k, v); };
  set("X-Content-Type-Options", "nosniff");
  set("Referrer-Policy", "strict-origin-when-cross-origin");
  set("X-Frame-Options", url.pathname.startsWith("/admin") ? "DENY" : "SAMEORIGIN");
  set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  set("Strict-Transport-Security", "max-age=15552000");
  return r;
}

export default {
  async fetch(request, env) {
    const res = await worker.fetch(request, env);
    return secure(res, new URL(request.url));
  },
  // Runs every 5 minutes on the live site (cron triggers do not run on preview builds): sends the optional daily nudge.
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      if (!env.DB) return;
      // No schema setup here: the tables are created by the first normal request, and re-checking them every 5 minutes only costs CPU time.
      try {
        await runPush(env);
      } catch (e) {
        if (!/no such table/i.test(String(e && e.message))) throw e; // brand-new database nobody has visited yet: nothing to send
      }
    })());
  },
};
