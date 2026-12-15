#!/usr/bin/env node
// Build-time route guard.
//
// Production is Cloudflare Pages: it serves files from dist/ and falls back to
// 404.html, and it ignores vercel.json. Anything that is not a real file is a hard
// 404 in production, even though it works locally (Vite serves an SPA fallback).
//
// This script fails the build when a route in src/constants/routes.js has no output
// file, when a route is hardcoded in App.jsx outside that manifest, when a page
// references an asset that is missing, or when a _redirects catch-all would shadow
// the prerendered SEO pages.
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { APP_ROUTES, CLIENT_ONLY_ROUTES } from "../src/constants/routes.js";

const root = process.cwd();
const distDir = path.join(root, "dist");
const appSource = path.join(root, "src", "App.jsx");
const problems = [];

const exists = async (file) => {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
};

const rel = (file) => path.relative(root, file).replaceAll("\\", "/");

// 1. App.jsx must take its routes from the manifest, not hardcode them.
const app = await readFile(appSource, "utf8");
if (!app.includes("APP_ROUTES")) {
  problems.push("src/App.jsx does not import APP_ROUTES from src/constants/routes.js");
}
for (const match of app.matchAll(/<Route\b[^>]*\bpath=["']([^"']+)["']/g)) {
  if (match[1] !== "*") {
    problems.push(
      `src/App.jsx hardcodes <Route path="${match[1]}">; declare it in src/constants/routes.js instead`,
    );
  }
}
for (const route of APP_ROUTES) {
  if (!app.includes(`'${route.path}':`)) {
    problems.push(`src/App.jsx has no element mapped for route "${route.path}"`);
  }
}

// 2. Every manifest route needs a real file in dist/.
for (const route of APP_ROUTES) {
  if (route.output) {
    if (!(await exists(path.join(distDir, route.output)))) {
      problems.push(`route ${route.path} is missing dist/${route.output}`);
    }
  }
  if (route.distDir) {
    const dir = path.join(distDir, route.distDir);
    let entries = [];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      entries = [];
    }
    if (entries.length === 0) {
      problems.push(`route ${route.path} is missing output directory dist/${route.distDir}/`);
    }
  }
}

// 3. The custom 404 page must survive, so unknown URLs keep returning a real 404.
if (!(await exists(path.join(distDir, "404.html")))) {
  problems.push("dist/404.html is missing; unknown URLs would fall back to index.html (soft 404)");
}

// 4. Every referenced /assets/* file must exist, in every generated HTML page.
const htmlFiles = [];
const walk = async (dir) => {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
};
await walk(distDir);

for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  for (const match of html.matchAll(/["'](\/assets\/[^"']+)["']/g)) {
    const asset = path.join(distDir, ...match[1].split("/").filter(Boolean));
    if (!(await exists(asset))) {
      problems.push(`${rel(file)} references missing asset ${match[1]}`);
    }
  }
}

// 5. Cloudflare applies _redirects before static assets, so a splat rule pointing at
//    index.html would shadow every prerendered page.
const redirectsFile = path.join(distDir, "_redirects");
if (await exists(redirectsFile)) {
  const rules = (await readFile(redirectsFile, "utf8"))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  for (const rule of rules) {
    const [source = "", destination = ""] = rule.split(/\s+/);
    if (source.includes("*") && /index\.html$/.test(destination)) {
      problems.push(
        `dist/_redirects rule "${rule}" shadows prerendered pages; Cloudflare runs redirects before assets`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error("\nRoute check failed:\n");
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error(
    `\n${problems.length} problem(s). Production runs on Cloudflare Pages and only serves real files from dist/.\n`,
  );
  process.exit(1);
}

console.log(
  `Route check passed: ${APP_ROUTES.length} routes (${CLIENT_ONLY_ROUTES.length} client-only shells), ${htmlFiles.length} HTML pages, 404.html present.`,
);
