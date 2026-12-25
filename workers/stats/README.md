# atcode-stats worker

cloudflare Worker that renders the coding-stats SVG card from PDS records

## deploy

deployed automatically by `.tangled/workflows/deploy-stats.yml` on push to main.

for manual deploys, generate the gitignored language colours first:

```bash
cd web && node scripts/gen-languages.ts
cd ../workers/stats
npx wrangler login
npx wrangler deploy
```

## use

for markdown, e.g. github profile README:

```md
[![atcode coding stats](https://stats.atcode.rishab.org/?handle=<alice.bsky.social>)](https://atcode.rishab.org/?handle=<alice.bsky.social>)
```

## query params

- `handle` — ATProto handle to fetch (required)

responses are cached for 5 minutes using Cloudflare's Cache API.
