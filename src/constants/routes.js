// Single source of truth for the URL space.
//
// Every entry here MUST produce a real file in dist/, because production runs on
// Cloudflare Pages: it serves static assets and falls back to /404.html, and it does
// NOT read vercel.json. A client-only route with no file becomes a hard 404 in
// production while still working locally (Vite dev server has an SPA fallback).
//
// kind:
//   "prerender" - generate-seo-pages.js emits one HTML file per item (products, collections)
//   "shell"     - generate-seo-pages.js emits a single index.html app shell at `output`
//
// scripts/check-routes.js fails the build if any of these files are missing.
export const APP_ROUTES = [
  { path: '/', kind: 'prerender', output: 'index.html' },
  { path: '/products/:slug/:id', kind: 'prerender', distDir: 'products' },
  { path: '/collections/:categorySlug', kind: 'prerender', distDir: 'collections' },
  {
    path: '/admin',
    kind: 'shell',
    output: 'admin/index.html',
    title: 'Admin | Kerala Jersey',
    robots: 'noindex, nofollow',
  },
];

export const CLIENT_ONLY_ROUTES = APP_ROUTES.filter((route) => route.kind === 'shell');
