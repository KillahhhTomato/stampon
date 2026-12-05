# StamPON

A stamp-based habit calendar.

- `public/` — the app (served as static assets).
- `src/worker.js` — small API for cloud sync (`/api/v/:id`, end-to-end encrypted; the server only stores ciphertext) and an anonymous daily-active ping (`/api/ping`).
- `wrangler.jsonc` — Worker config, including the D1 database binding `DB` (`stampon-db`). Tables are created automatically on first use.

Deployed via Cloudflare Workers Builds on every push to `main`.

Usage counts (run in the D1 console):

```sql
-- devices active per day
SELECT day, COUNT(*) AS devices, SUM(s) AS syncing FROM pings GROUP BY day ORDER BY day DESC;
-- number of sync vaults
SELECT COUNT(*) FROM vaults;
```
