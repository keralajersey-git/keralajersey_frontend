# Deployment notes

Read this before changing routing, SEO, or hosting config.

## Topology

| Part | Host | Notes |
| --- | --- | --- |
| Frontend (`keralajersey_frontend`) | **Cloudflare Pages** | Builds from `main` on push. `npm run build` → `dist/`. Serves `keralajersey.in`. |
| Backend (`keralajersey_backend`) | **Vercel** | `keralajersey-backend.vercel.app`, deployed from its own repo. |

The frontend is **not** on Vercel. `vercel.json` in this repo does nothing — it was
deleted for that reason. SEO/routing config for the frontend belongs in real files
(`dist/`), `public/_headers`, or `public/_redirects` — never in `vercel.json`.

## The rule that broke `/admin`

Cloudflare Pages only serves files that exist in `dist/`. It behaves like this:

1. If a static asset matches the path → serve it.
2. Otherwise, if found, serve the closest `404.html` (root `dist/404.html` always exists).
3. **Only if there is no top-level `404.html`** does it fall back to `index.html` (SPA mode).

So adding `public/404.html` (correct: unknown URLs must return a real `404`, not a soft
`200`) **silently disabled the SPA fallback**, and `/admin` — a client-only route with no
prerendered file — started returning 404 in production while still working with `npm run dev`,
because Vite's dev server has its own SPA fallback.

Do **not** "fix" routing with a catch-all `_redirects` rule. Cloudflare applies
`_redirects` **before** static assets, so `/* /index.html 200` would shadow all ~393
prerendered product pages and destroy their SEO metadata; `/admin/* /index.html 200` is
also rejected as an infinite loop.

## How routing is guaranteed now

`src/constants/routes.js` is the single source of truth for the URL space:

- `src/App.jsx` renders `<Route>`s from `APP_ROUTES` (no hardcoded paths — the build fails if you add one).
- `scripts/generate-seo-pages.js` emits a real file for every route: prerendered
  products/collections, plus one app shell per client-only route (`kind: "shell"`, e.g. `admin/index.html`).
- `scripts/check-routes.js` runs as the last step of `npm run build` and fails the build when:
  - a manifest route has no output file in `dist/`
  - `src/App.jsx` hardcodes a `<Route path="...">` outside the manifest
  - a route has no mapped element in `App.jsx`
  - `dist/404.html` is missing
  - any HTML page references a `/assets/*` file that does not exist
  - a `_redirects` splat rule rewrites to `index.html` (it would shadow the prerendered pages)

### Adding a route

1. Add the entry to `APP_ROUTES` (`kind: "prerender"` or `"shell"`).
2. Map its element in `ROUTE_ELEMENTS` in `src/App.jsx`.
3. Run `npm run build` — it fails loudly if a file would be missing in production.

### Never commit

- A top-level `404.html` *removal* without restoring the SPA fallback some other way.
- Discipline split: SEO changes (canonicals, trailing slashes, status codes) and navigation
  changes are the same code. Any SEO PR should state which URLs change status code or redirect.

## Optional: cache + robots headers

`vercel.json` previously carried cache and `X-Robots-Tag` rules that never ran. To get them on
Cloudflare Pages, add `public/_headers` (it is copied to `dist/_headers`):

```text
/assets/*
  Cache-Control: public, max-age=31536000, immutable

/hero-customs.webp
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/hero-sports.webp
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/admin/*
  X-Robots-Tag: noindex, nofollow
```

## Local checks before pushing

```bash
npm run build                      # includes the route guard
npx wrangler pages dev dist        # reproduce Cloudflare routing locally
```

`wrangler pages dev` is the only local server that behaves like production: plain static
servers do not emulate the `404.html` / SPA-fallback rules.
