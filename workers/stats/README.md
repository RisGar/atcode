# atcode-stats worker

Cloudflare Worker that renders the coding-stats SVG card from your PDS records.

## Deploy (free plan)

```bash
cd workers/stats
npx wrangler@latest login
npx wrangler@latest deploy
```

After deploy, Cloudflare prints a `https://atcode-stats.<subdomain>.workers.dev` URL, plus `https://stats.atcode.rishab.org` once the custom domain is configured.

Use it in your GitHub profile README:

```md
[![atcode coding stats](https://stats.atcode.rishab.org/?handle=rishab-garg.de)](https://atcode.rishab.org/?handle=rishab-garg.de)
```

Query params:

- `handle` — ATProto handle to fetch (defaults to `rishab-garg.de`)

Responses are cached for 5 minutes using Cloudflare's Cache API.
