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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        if (!env.DB) return json({ error: "no_db" }, 503);
        await init(env.DB);
        const m = url.pathname.match(/^\/api\/v\/([0-9a-f]{64})$/);
        if (m) return await vault(request, env, m[1]);
        if (url.pathname === "/api/ping") return await ping(request, env);
        if (url.pathname === "/api/health") return json({ ok: true });
        return json({ error: "not_found" }, 404);
      } catch (e) {
        return json({ error: "server" }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
