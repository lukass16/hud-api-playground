# HUD API Playground

A minimal Next.js request explorer for the HUD public REST API (`https://api.beta.hud.ai/v2`).

Select any OpenAPI endpoint, fill path/query/body fields, send the request through a local proxy, and inspect the JSON response. Use it to dogfood a custom frontend against the same surface as the CLI, SDK, and platform UI.

## Setup

```bash
pnpm install
cp .env.example .env.local
# put your project API key in .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The key in `.env.local` is used server-side by `/api/proxy`. You can also paste a key in the UI; that value stays in `localStorage` and is sent only to the local proxy.

## Sync endpoints from OpenAPI

```bash
curl -sS https://api.beta.hud.ai/openapi.json -o openapi.json
pnpm sync:openapi openapi.json
```

## Notes

- Only `/v2` paths are proxied.
- `.env*` files are gitignored. Do not commit API keys.
- Interactive schema reference: [api.beta.hud.ai/docs](https://api.beta.hud.ai/docs)
