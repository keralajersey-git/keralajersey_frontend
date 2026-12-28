import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { CATEGORIES } from "../src/constants/categories.js";
import { CLIENT_ONLY_ROUTES } from "../src/constants/routes.js";
import { collectionPath, productPath, SITE_ORIGIN, slugify, RETRO_COLLECTION, isRetroProduct, isJacketProduct, retroProductTitle, retroProductDescription, jacketProductDescription, collectionHeading, collectionTitle, collectionDescription, collectionCategoryLabel, productImageType, imgpileVariantUrl, localProductImageUrl } from "../src/utils/seo.js";

const root = process.cwd();
const distDir = path.join(root, "dist");
const builtIndexPath = path.join(distDir, "index.html");
const envFile = path.join(root, ".env.production");
const collectionPageSize = 12;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function excerpt(value = "", max = 155) {
  const text = String(value).replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function setTagContent(html, tagPattern, content) {
  return html.replace(tagPattern, (tag) => {
    const escaped = escapeHtml(content);
    if (/\bcontent\s*=/.test(tag)) return tag.replace(/\bcontent\s*=\s*(["']).*?\1/i, `content="${escaped}"`);
    return tag.replace(/\s*\/?\s*>$/, ` content="${escaped}" />`);
  });
}

function makePage(baseHtml, { title, description, canonical, image, body, schema, productData, collectionData }) {
  let html = baseHtml;
  html = html.replace(/<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']image["'])[^>]*\/?\s*>/gi, "");
  html = html.replace(/<style id="initial-home-shell-styles">[\s\S]*?<\/style>/i, "");
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = setTagContent(html, /<meta\s+name="description"[^>]*>/i, description);
  html = setTagContent(html, /<meta\s+property="og:title"[^>]*>/i, title);
  html = setTagContent(html, /<meta\s+property="og:description"[^>]*>/i, description);
  html = setTagContent(html, /<meta\s+property="og:url"[^>]*>/i, canonical);
  html = setTagContent(html, /<meta\s+property="og:image"[^>]*>/i, image);
  html = setTagContent(html, /<meta\s+name="twitter:title"[^>]*>/i, title);
  html = setTagContent(html, /<meta\s+name="twitter:description"[^>]*>/i, description);
  html = setTagContent(html, /<meta\s+name="twitter:image"[^>]*>/i, image);
  html = html.replace(/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapeHtml(canonical)}" />`);
  const schemaScript = `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>`;
  const initialProductScript = productData ? `<script id="initial-product-data" type="application/json">${JSON.stringify(productData).replace(/</g, "\\u003c")}</script>` : "";
  const initialCollectionScript = collectionData ? `<script id="initial-collection-data" type="application/json">${JSON.stringify(collectionData).replace(/</g, "\\u003c")}</script>` : "";
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${body}</div>`);
  return html.replace("</head>", `${schemaScript}\n${initialProductScript}\n${initialCollectionScript}\n  </head>`);
}

async function getApiUrl() {
  if (process.env.VITE_API_URL) return process.env.VITE_API_URL.replace(/\/$/, "");
  const env = await readFile(envFile, "utf8");
  const entry = env.split(/\r?\n/).find((line) => line.startsWith("VITE_API_URL="));
  if (!entry) throw new Error("VITE_API_URL is missing; cannot build the live product sitemap.");
  return entry.slice("VITE_API_URL=".length).trim().replace(/^['"]|['"]$/g, "").replace(/\/$/, "");
}

async function getProducts(apiUrl) {
  const pageSize = 100;
  const firstResponse = await fetch(`${apiUrl}/products/?page=1&limit=${pageSize}`);
  if (!firstResponse.ok) throw new Error(`Product catalog returned HTTP ${firstResponse.status}.`);
  const firstPage = await firstResponse.json();
  if (!Array.isArray(firstPage.items) || !Number.isFinite(Number(firstPage.pages))) {
    throw new Error("Product catalog response is missing its expected items/pages fields.");
  }
  const products = [...firstPage.items];
  for (let page = 2; page <= Number(firstPage.pages); page += 1) {
    const response = await fetch(`${apiUrl}/products/?page=${page}&limit=${pageSize}`);
    if (!response.ok) throw new Error(`Product catalog page ${page} returned HTTP ${response.status}.`);
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error(`Product catalog page ${page} has no items list.`);
    products.push(...data.items);
  }
  return products.filter((product) => product && (product.$id || product.id) && product.title?.trim());
}

const baseHtml = await readFile(builtIndexPath, "utf8");
const stylesheetTag = baseHtml.match(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>/i)?.[0];
const stylesheetHref = stylesheetTag?.match(/\bhref=["']([^"']+)["']/i)?.[1];
if (!stylesheetTag || !stylesheetHref) throw new Error("Unable to optimize the homepage: built stylesheet link was not found.");
const entryScriptTag = baseHtml.match(/<script\b(?=[^>]*\btype=["']module["'])[^>]*><\/script>/i)?.[0];
const entryScriptHref = entryScriptTag?.match(/\bsrc=["']([^"']+\.js)["']/i)?.[1];
if (!entryScriptTag || !entryScriptHref) throw new Error("Unable to optimize the homepage: built entry script was not found.");
const assetDir = path.join(distDir, "assets");
const assetFiles = await readdir(assetDir);
const homeChunk = assetFiles.find((name) => /^Home-[\w-]+\.js$/.test(name));
if (!homeChunk) throw new Error("Unable to optimize the homepage: Home route chunk was not found.");
const homeSource = await readFile(path.join(assetDir, homeChunk), "utf8");
const homeDependencies = [...homeSource.matchAll(/\bfrom["']\.\/([^"']+\.js)["']/g)]
  .map((match) => match[1])
  .filter((name) => name !== path.posix.basename(entryScriptHref));
const homepageModulePreloads = [...new Set([homeChunk, ...homeDependencies])]
  .map((name) => `<link rel="modulepreload" href="/assets/${escapeHtml(name)}" crossorigin fetchpriority="low">`)
  .join("\n    ");
const homepageStylesheet = `<link rel="preload" as="style" href="${escapeHtml(stylesheetHref)}" fetchpriority="high" onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet" href="${escapeHtml(stylesheetHref)}"></noscript>`;
const homepageHtml = baseHtml
  .replace(stylesheetTag, homepageStylesheet)
  .replace(entryScriptTag, `${homepageModulePreloads}\n    ${entryScriptTag}`);
await writeFile(builtIndexPath, homepageHtml, "utf8");
const apiUrl = await getApiUrl();
const products = await getProducts(apiUrl);
const localProductImages = new Map();
const primaryImageUrls = [...new Set(products.map((product) => product.image1).filter(Boolean))];
let nextImageIndex = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (nextImageIndex < primaryImageUrls.length) {
    const imageUrl = primaryImageUrls[nextImageIndex++];
    const localUrl = localProductImageUrl(imageUrl);
    const variantUrl = imgpileVariantUrl(imageUrl, "md");
    if (!localUrl || !variantUrl) continue;
    try {
      const response = await fetch(variantUrl, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 5_000_000) throw new Error("Unexpected image size");
      const outputPath = path.join(distDir, localUrl.slice(1));
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, bytes);
      localProductImages.set(imageUrl, localUrl);
    } catch (error) {
      console.warn(`Using the original product image for ${imageUrl}: ${error.message}`);
    }
  }
}));
console.log(`Cached ${localProductImages.size} of ${primaryImageUrls.length} lead product images on the site.`);
const attachLocalLeadImages = (items) => items.map((product) => {
  const localPrimaryImage = localProductImages.get(product.image1);
  return localPrimaryImage
    ? { ...product, localPrimaryImage, localPrimaryImageSource: product.image1 }
    : product;
});
const sitemapUrls = new Set([`${SITE_ORIGIN}/`]);
let generatedProductPages = 0;

for (const category of CATEGORIES.filter((item) => item.id)) {
  const canonical = `${SITE_ORIGIN}${collectionPath(category.id)}`;
  const categoryProducts = products.filter((product) => product.category === category.id);
  const collectionData = {
    collectionId: category.id,
    items: attachLocalLeadImages(categoryProducts.slice(0, collectionPageSize)),
    pages: Math.max(1, Math.ceil(categoryProducts.length / collectionPageSize)),
    total: categoryProducts.length,
  };
  sitemapUrls.add(canonical);
  const heading = collectionHeading(category);
  const title = collectionTitle(category);
  const description = excerpt(collectionDescription(category));
  const cards = categoryProducts.slice(0, collectionPageSize).map((product, index) => {
    const itemUrl = productPath(product);
    const productUrl = `${SITE_ORIGIN}${itemUrl}`;
    const thumbnailImage = imgpileVariantUrl(product.image1, "sm") || product.image1;
    const localMobileImage = index < 4 ? localProductImages.get(product.image1) : null;
    const mobileSource = localMobileImage ? `<source media="(max-width: 767px)" srcset="${escapeHtml(localMobileImage)}" />` : "";
    const loading = index < 4 ? "eager" : "lazy";
    const fetchPriority = index === 0 ? "high" : "auto";
    const image = product.image1 ? `<picture>${mobileSource}<img src="${escapeHtml(thumbnailImage)}" alt="${escapeHtml(product.title.trim())} ${productImageType(product)}" width="320" height="320" loading="${loading}" fetchpriority="${fetchPriority}" decoding="async" /></picture>` : "";
    return `<li><a href="${escapeHtml(productUrl)}">${image}<h2>${escapeHtml(product.title.trim())}</h2><p>₹${escapeHtml(product.price)}</p></a></li>`;
  }).join("\n");
  const nav = [...CATEGORIES.filter((item) => item.id !== category.id).map((item) => `<a href="${SITE_ORIGIN}${collectionPath(item.id)}">Shop ${escapeHtml(item.label)}</a>`), `<a href="${SITE_ORIGIN}${collectionPath(RETRO_COLLECTION.id)}">Shop retro and vintage football jerseys</a>`].join(" | ");
  const intro = category.id === "jackets" ? description : `${category.description}. Shop football jerseys and fanwear online with delivery across India.`;
  const body = `<main><nav aria-label="Breadcrumb"><a href="${SITE_ORIGIN}/">Home</a> / ${escapeHtml(heading)}</nav><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(intro)}</p><ul>${cards}</ul><nav aria-label="Other collections">${nav}</nav></main>`;
  const schema = { "@context": "https://schema.org", "@type": "CollectionPage", name: heading, description, url: canonical, isPartOf: { "@type": "WebSite", name: "Kerala Jersey", url: `${SITE_ORIGIN}/` } };
  const file = path.join(distDir, "collections", slugify(category.id), "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, makePage(baseHtml, { title, description, canonical, image: `${SITE_ORIGIN}/kerala-jersey-og-optimized.jpg`, body, schema, collectionData }));
}

const retroProducts = products.filter(isRetroProduct);
const retroCanonical = `${SITE_ORIGIN}${collectionPath(RETRO_COLLECTION.id)}`;
const retroTitle = "Retro & Vintage Football Jerseys in India | Kerala Jersey";
const retroDescription = RETRO_COLLECTION.description;
const retroCollectionData = {
  collectionId: RETRO_COLLECTION.id,
  items: attachLocalLeadImages(retroProducts.slice(0, collectionPageSize)),
  pages: Math.max(1, Math.ceil(retroProducts.length / collectionPageSize)),
  total: retroProducts.length,
};
const retroCards = retroProducts.slice(0, collectionPageSize).map((product, index) => {
  const itemUrl = productPath(product);
  const productUrl = `${SITE_ORIGIN}${itemUrl}`;
  const thumbnailImage = imgpileVariantUrl(product.image1, "sm") || product.image1;
  const localMobileImage = index < 4 ? localProductImages.get(product.image1) : null;
  const mobileSource = localMobileImage ? `<source media="(max-width: 767px)" srcset="${escapeHtml(localMobileImage)}" />` : "";
  const loading = index < 4 ? "eager" : "lazy";
  const fetchPriority = index === 0 ? "high" : "auto";
  const image = product.image1 ? `<picture>${mobileSource}<img src="${escapeHtml(thumbnailImage)}" alt="${escapeHtml(product.title.trim())} retro football jersey" width="320" height="320" loading="${loading}" fetchpriority="${fetchPriority}" decoding="async" /></picture>` : "";
  return `<li><a href="${escapeHtml(productUrl)}">${image}<h2>${escapeHtml(product.title.trim())}</h2><p>₹${escapeHtml(product.price)}</p></a></li>`;
}).join("\n");
const retroBody = `<main><nav aria-label="Breadcrumb"><a href="${SITE_ORIGIN}/">Home</a> / Retro &amp; Vintage jerseys</nav><h1>Retro &amp; Vintage Football Jerseys in India</h1><p>${escapeHtml(retroDescription)}</p><ul>${retroCards}</ul><nav aria-label="Other collections">${CATEGORIES.map((item) => `<a href="${SITE_ORIGIN}${collectionPath(item.id)}">Shop ${escapeHtml(item.label)}</a>`).join(" | ")}</nav></main>`;
const retroSchema = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Retro & Vintage Football Jerseys in India", description: retroDescription, url: retroCanonical, isPartOf: { "@type": "WebSite", name: "Kerala Jersey", url: `${SITE_ORIGIN}/` }, mainEntity: { "@type": "ItemList", numberOfItems: retroProducts.length, itemListElement: retroProducts.map((product, index) => ({ "@type": "ListItem", position: index + 1, url: `${SITE_ORIGIN}${productPath(product)}`, name: product.title.trim() })) } };
const retroFile = path.join(distDir, "collections", slugify(RETRO_COLLECTION.id), "index.html");
await mkdir(path.dirname(retroFile), { recursive: true });
  await writeFile(retroFile, makePage(baseHtml, { title: retroTitle, description: retroDescription, canonical: retroCanonical, image: `${SITE_ORIGIN}/kerala-jersey-og-optimized.jpg`, body: retroBody, schema: retroSchema, collectionData: retroCollectionData }));
sitemapUrls.add(retroCanonical);

for (const product of products) {
  const id = product.$id || product.id;
  const productSlug = slugify(product.title);
  const productUrl = productPath(product);
  const canonical = `${SITE_ORIGIN}${productUrl}`;
  const category = CATEGORIES.find((item) => item.id === product.category);
  const categoryLabel = collectionCategoryLabel(category) || String(product.category || "Football jerseys").replaceAll("-", " ");
  const categoryName = collectionCategoryLabel(category) || String(product.category || "Jerseys").replaceAll("-", " ");
  const retroProduct = isRetroProduct(product);
  const isJacket = isJacketProduct(product);
  const productDescription = retroProduct ? retroProductDescription(product) : product.description;
  const seoDescription = retroProduct ? retroProductDescription(product) : isJacket ? jacketProductDescription(product) : product.description || `Shop ${product.title.trim()} at Kerala Jersey. Order online with delivery across India.`;
  const title = retroProduct ? retroProductTitle(product) : `${product.title.trim()} | Kerala Jersey`;
  const description = excerpt(seoDescription);
  const images = [product.image1, product.image2, product.image3].filter(Boolean);
  const localPrimaryImage = localProductImages.get(images[0]);
  const productCollectionHref = retroProduct ? collectionPath(RETRO_COLLECTION.id) : category ? collectionPath(category.id) : "/";
  const productTitle = escapeHtml(product.title.trim());
  const productImageAspect = retroProduct ? "aspect-square" : "aspect-[3/4]";
  const mobilePrimaryImage = localPrimaryImage || imgpileVariantUrl(images[0], "md");
  const primaryImageSource = mobilePrimaryImage ? `<source media="(max-width: 767px)" srcset="${escapeHtml(mobilePrimaryImage)}" />` : "";
  const primaryImageMarkup = images[0] ? `<div class="${productImageAspect} overflow-hidden rounded-lg bg-white"><picture class="block h-full w-full">${primaryImageSource}<img class="h-full w-full object-contain" src="${escapeHtml(images[0])}" alt="${productTitle} ${productImageType(product)}" fetchpriority="high" loading="eager" decoding="async" /></picture></div>` : "";
  const detailImageMarkup = images.slice(1).map((url) => {
    const mobileImage = imgpileVariantUrl(url, "md");
    const mobileSource = mobileImage ? `<source media="(max-width: 767px)" srcset="${escapeHtml(mobileImage)}" />` : "";
    return `<div class="${productImageAspect} overflow-hidden rounded-lg bg-white"><picture class="block h-full w-full">${mobileSource}<img class="h-full w-full object-contain" src="${escapeHtml(url)}" alt="${productTitle} ${isJacket ? "jacket" : "jersey"} detail" loading="lazy" fetchpriority="low" decoding="async" /></picture></div>`;
  }).join("");
  const productDescriptionMarkup = productDescription ? `<p class="mt-6 whitespace-pre-line leading-7 text-gray-700">${escapeHtml(productDescription)}</p>` : "";
  const sizesMarkup = product.available_sizes?.length > 0 ? `<p class="mt-5"><strong>Available sizes:</strong> ${escapeHtml(product.available_sizes.join(", "))}</p>` : "";
  const browseMarkup = retroProduct ? `<p class="mt-6"><a class="underline" href="${escapeHtml(productCollectionHref)}">Browse retro &amp; vintage football jerseys</a></p>` : category ? `<p class="mt-6"><a class="underline" href="${escapeHtml(productCollectionHref)}">Browse more ${escapeHtml(categoryName.toLowerCase())}</a></p>` : "";
  const message = encodeURIComponent(`Hi, I'm interested in the ${product.title.trim()}. Price: ₹${product.price}.`);
  const actionLabel = product.stock ? "Order through WhatsApp" : "Ask about availability on WhatsApp";
  const collectionBreadcrumb = retroProduct ? `<a href="${escapeHtml(productCollectionHref)}">${escapeHtml(RETRO_COLLECTION.label)}</a>` : category ? `<a href="${escapeHtml(productCollectionHref)}">${escapeHtml(categoryName)}</a>` : `<span>${escapeHtml(categoryName)}</span>`;
  const body = `<main class="min-h-screen bg-[#faf7f2] text-gray-900"><nav class="mx-auto flex max-w-6xl gap-2 px-5 py-6 text-sm" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span>${collectionBreadcrumb}<span aria-hidden="true">/</span><span>${productTitle}</span></nav><article class="mx-auto grid max-w-6xl gap-10 px-5 pb-16 md:grid-cols-2"><div class="space-y-4">${primaryImageMarkup}<div class="grid grid-cols-2 gap-4">${detailImageMarkup}</div></div><div class="self-start md:sticky md:top-8"><p class="text-sm font-bold uppercase tracking-widest">${escapeHtml(product.sub_category || categoryName)}</p><h1 class="mt-3 text-3xl font-black md:text-5xl">${productTitle}</h1><p class="mt-5 text-2xl font-semibold">₹${escapeHtml(product.price)}</p>${sizesMarkup}${productDescriptionMarkup}<p class="mt-4">${product.stock ? "Available to order" : "Currently out of stock"}</p><a class="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#111827] to-[#202b3c] px-6 py-4 text-center font-semibold text-white shadow-lg shadow-gray-900/15 transition duration-200 sm:w-auto" href="https://wa.me/918848027778?text=${message}"><img src="/whatsapp.svg" alt="" aria-hidden="true" class="h-5 w-5" />${actionLabel}</a>${browseMarkup}</div></article></main>`;
  const schema = { "@context": "https://schema.org", "@type": "Product", name: product.title.trim(), description, image: images, sku: id, ...(category ? { category: categoryLabel } : {}), brand: { "@type": "Brand", name: "Kerala Jersey" }, offers: { "@type": "Offer", url: canonical, priceCurrency: "INR", price: String(product.price), availability: product.stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } };
  const file = path.join(distDir, "products", productSlug, encodeURIComponent(id), "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  const productData = localPrimaryImage ? { ...product, localPrimaryImage, localPrimaryImageSource: images[0] } : product;
  const socialImage = localPrimaryImage ? `${SITE_ORIGIN}${localPrimaryImage}` : images[0] || `${SITE_ORIGIN}/kerala-jersey-og-optimized.jpg`;
  await writeFile(file, makePage(baseHtml, { title, description, canonical, image: socialImage, body, schema, productData }));
  sitemapUrls.add(canonical);
  generatedProductPages += 1;
}

const xmlEscape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const urlEntries = [...sitemapUrls].sort().map((url) => `  <url><loc>${xmlEscape(url)}</loc></url>`).join("\n");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`;
await writeFile(path.join(distDir, "sitemap.xml"), sitemap);

// Client-only route shell. Production is served by Cloudflare Pages, which ignores
// vercel.json (so its /admin rewrite never runs) and only falls back to 404.html when
// no asset matches. Emitting a real admin/index.html serves both /admin and /admin/.
// A _redirects rule is not an option: Cloudflare rejects "/admin/* /index.html 200"
// as an infinite loop, and a broad catch-all would shadow the prerendered pages above.
// One shell file per client-only route, driven by src/constants/routes.js so a new
// client route cannot silently 404 in production.
for (const route of CLIENT_ONLY_ROUTES) {
  let html = baseHtml;
  html = html.replace(/<style id="initial-home-shell-styles">[\s\S]*?<\/style>/i, "");
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, '<div id="root"></div>');
  if (route.title) html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(route.title)}</title>`);
  if (route.robots) {
    const robotsTag = `<meta name="robots" content="${escapeHtml(route.robots)}" />`;
    html = /<meta\s+name="robots"[^>]*>/i.test(html)
      ? html.replace(/<meta\s+name="robots"[^>]*>/i, robotsTag)
      : html.replace("</head>", `  ${robotsTag}\n  </head>`);
  }
  const file = path.join(distDir, route.output);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
  console.log(`Generated shell page for ${route.path} -> ${route.output}`);
}
console.log(`Generated ${generatedProductPages} product pages, ${CATEGORIES.filter((item) => item.id).length + 1} collection pages, and a ${sitemapUrls.size}-URL sitemap.`);
