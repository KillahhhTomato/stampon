# StamPON

A stamp-based habit calendar. Files in `public/` are served as-is (Cloudflare Workers static assets, see `wrangler.jsonc`).

To update the live site, replace `public/index.html` (and any other changed file) and commit to `main`; Cloudflare redeploys automatically.
