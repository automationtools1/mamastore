#!/usr/bin/env node
// Builds the product pages from data/products.json. Run after any product change:
//   node build.js
// Writes: sofas/<slug>/index.html, beds/<slug>/index.html, data/products.js (for the home grid), sitemap.xml.
"use strict";
const fs = require("fs");
const path = require("path");

const SITE = "https://radheyinterior.com";
const PHONE = "89307 55515";
const TEL = "+918930755515";
const WA = "918930755515";
const CAT = { l: "L-shape sofa", leather: "Leatherette sofa", set: "Sofa set", bed: "Bed" };
// Sofas live at /sofas/<slug>/ with 4:3 photos (sofa-<id>); beds at /beds/<slug>/ with 3:4 photos (bed-<id>).
const isBed = (p) => p.kind === "bed";
const DIR = (p) => (isBed(p) ? "beds" : "sofas");
const IMG = (p, id, suf = "") => `/images/${isBed(p) ? "bed" : "sofa"}-${id}${suf}.webp`;
const SRCSET = (p, id) => isBed(p)
  ? `${IMG(p, id, "-card")} 540w, ${IMG(p, id, "-md")} 768w, ${IMG(p, id)} 1200w`
  : `${IMG(p, id, "-card")} 720w, ${IMG(p, id, "-md")} 1024w, ${IMG(p, id)} 1600w`;
const DIM = (p) => (isBed(p) ? 'width="1200" height="1600"' : 'width="1600" height="1200"');
const CARD_DIM = (p) => (isBed(p) ? 'width="540" height="720"' : 'width="720" height="540"');
const ROOT = __dirname;
const products = JSON.parse(fs.readFileSync(path.join(ROOT, "data/products.json"), "utf8"));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const wa = (msg) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const WA_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`;
const PHONE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1Z"/></svg>`;

const priceText = (p) => p.price ? "₹" + p.price.toLocaleString("en-IN") : "Price on request";

function related(p) {
  const pool = products.filter((q) => q.slug !== p.slug && isBed(q) === isBed(p));
  const same = pool.filter((q) => q.cat === p.cat);
  const other = pool.filter((q) => q.cat !== p.cat);
  return same.concat(other).slice(0, 4);
}

function page(p) {
  const url = `${SITE}/${DIR(p)}/${p.slug}/`;
  const kindLabel = isBed(p) ? "Beds" : "Sofas";
  const kindAnchor = isBed(p) ? "/#beds" : "/#sofas";
  const msg = `Hi Radhey Interior, I'm interested in the "${p.name}" (${url}).${p.price ? "" : " Please share the price."}`;
  const desc = `${p.text} Available at our showroom, or made to order in your size and colour. Enquire on WhatsApp.`;
  const slides = p.photos.map((id, i) =>
    `<li class="g-slide" style="background-image:url(${IMG(p, id, "-card")})"><img src="${IMG(p, id, "-md")}" srcset="${SRCSET(p, id)}" sizes="${isBed(p) ? "(max-width: 860px) 100vw, 40vw" : "(max-width: 860px) 100vw, 56vw"}" data-full="${IMG(p, id)}" data-small="${IMG(p, id, "-card")}" alt="${esc(p.name)} — photo ${i + 1}" ${DIM(p)} decoding="async"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></li>`).join("\n          ");
  const thumbs = p.photos.map((id, i) =>
    `<button class="g-thumb" type="button" aria-label="Photo ${i + 1}" aria-current="${i ? "false" : "true"}"><img src="${IMG(p, id, "-card")}" alt="" ${CARD_DIM(p)} loading="lazy"></button>`).join("\n          ");
  const rel = related(p).map((q) => `
        <article class="card">
          <a class="card-img" href="/${DIR(q)}/${q.slug}/" aria-label="${esc(q.name)}"><img src="${IMG(q, q.photos[0], "-card")}" alt="${esc(q.name)}" ${CARD_DIM(q)} loading="lazy">${q.photos.length > 1 ? `<span class="badge">${q.photos.length} photos</span>` : ""}</a>
          <div class="card-body">
            <span class="card-cat">${CAT[q.cat]}</span>
            <h3><a class="card-link" href="/${DIR(q)}/${q.slug}/">${esc(q.name)}</a></h3>
            <span class="price">${priceText(q)}</span>
          </div>
        </article>`).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)} — Radhey Interior</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product">
<meta property="og:title" content="${esc(p.name)} — Radhey Interior">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/images/og-${p.slug}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${url}">
<meta name="theme-color" content="#123f3d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,650&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="${IMG(p, p.photos[0], "-md")}" imagesrcset="${SRCSET(p, p.photos[0])}" imagesizes="${isBed(p) ? "(max-width: 860px) 100vw, 40vw" : "(max-width: 860px) 100vw, 56vw"}" fetchpriority="high">
<link rel="stylesheet" href="/style.css?v=${V}">
</head>
<body class="pdp-body${isBed(p) ? " pdp-bed" : ""}">

<header class="top">
  <div class="wrap top-in">
    <a href="/" class="brand" aria-label="Radhey Interior home">
      <img class="mark-img" src="/logo.svg" alt="" width="46" height="46">
      <span class="brand-text"><span class="brand-name">Radhey</span><span class="brand-sub">Interior</span></span>
    </a>
    <nav class="nav" aria-label="Main">
      <a href="/#make">What we make</a>
      <a href="/#sofas">Sofas</a>
      <a href="/#beds">Beds</a>
      <a href="/#contact">Contact</a>
    </nav>
    <a class="btn btn-wa btn-sm" data-product="${esc(p.name)}" target="_blank" rel="noopener" href="${wa(msg)}">${WA_ICON}<span>WhatsApp</span></a>
  </div>
</header>

<main class="pdp" data-product-page data-name="${esc(p.name)}">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="/">Home</a><span aria-hidden="true">›</span><a href="${kindAnchor}">${kindLabel}</a><span aria-hidden="true">›</span><span aria-current="page">${esc(p.name)}</span>
    </nav>

    <div class="pdp-grid">
      <section class="gallery" aria-label="Photos">
        <div class="g-stage">
          <ul class="g-track" id="g-track">
          ${slides}
          </ul>
          <button class="g-nav g-prev" type="button" aria-label="Previous photo">‹</button>
          <button class="g-nav g-next" type="button" aria-label="Next photo">›</button>
          ${p.photos.length > 1 ? `<span class="g-count" id="g-count">1 / ${p.photos.length}</span>` : ""}
        </div>
        ${p.photos.length > 1 ? `<div class="g-thumbs">
          ${thumbs}
        </div>` : ""}
      </section>

      <section class="pdp-info">
        <span class="card-cat">${CAT[p.cat]}</span>
        <h1>${esc(p.name)}</h1>
        <p class="pdp-price">${priceText(p)} <span>· ${p.price ? "ask on WhatsApp for offers" : "ask on WhatsApp"}</span></p>
        <p class="pdp-desc">${esc(p.text)}</p>
        ${p.specs ? `<h2 class="pdp-specs-title">Specifications</h2>
        <dl class="pdp-specs">
          ${p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("\n          ")}
        </dl>` : ""}

        <div class="pdp-cta">
          <a class="btn btn-wa btn-lg" data-product="${esc(p.name)}" target="_blank" rel="noopener" href="${wa(msg)}">${WA_ICON}<span>Enquire on WhatsApp</span></a>
          <a class="btn btn-outline btn-lg" data-product="${esc(p.name)}" href="tel:${TEL}">${PHONE_ICON}<span>Call ${PHONE}</span></a>
        </div>

        <ul class="pdp-points">
          <li><strong>In our showroom</strong><span>Come and see it before you buy.</span></li>
          <li><strong>Can be customised</strong><span>Change the size, fabric and colour to suit your home.</span></li>
        </ul>

        <div class="pdp-box">
          <h2>Want it your way?</h2>
          <p>Send us your room size, or a photo of the design you like — we make it for you.</p>
          <a class="pdp-box-link" data-product="${esc(p.name)} (custom)" target="_blank" rel="noopener" href="${wa(`Hi Radhey Interior, I want the "${p.name}" customised. My size / colour: `)}">Ask for a custom version →</a>
        </div>
      </section>
    </div>

    <section class="related" aria-labelledby="rel-title">
      <h2 id="rel-title">You may also like</h2>
      <div class="grid related-grid">${rel}
      </div>
      <a class="btn btn-outline btn-sm all-link" href="${kindAnchor}">See all ${kindLabel.toLowerCase()}</a>
    </section>
  </div>
</main>

<div class="buybar" role="region" aria-label="Enquire">
  <a class="btn btn-outline" data-product="${esc(p.name)}" href="tel:${TEL}">${PHONE_ICON}<span>Call</span></a>
  <a class="btn btn-wa" data-product="${esc(p.name)}" target="_blank" rel="noopener" href="${wa(msg)}">${WA_ICON}<span>Enquire on WhatsApp</span></a>
</div>

<footer class="foot">
  <div class="wrap foot-in">
    <span>© <span id="yr"></span> Radhey Interior</span>
    <span>Sofas · Beds · Dining tables · Mattresses — showroom &amp; custom</span>
  </div>
</footer>

<dialog id="viewer" class="viewer" aria-label="Photos">
  <button class="v-close" aria-label="Close">×</button>
  <div class="v-stage">
    <button class="v-nav v-prev" aria-label="Previous photo">‹</button>
    <img id="v-img" alt="">
    <button class="v-nav v-next" aria-label="Next photo">›</button>
  </div>
  <div class="v-info">
    <div><p class="v-count" id="v-count"></p><h3>${esc(p.name)}</h3></div>
    <a class="btn btn-wa" data-product="${esc(p.name)}" target="_blank" rel="noopener" href="${wa(msg)}">Enquire on WhatsApp</a>
  </div>
</dialog>

<script src="/track.js?v=${V}"></script>
<script src="/product.js?v=${V}"></script>
</body>
</html>
`;
}

// Asset version: changes whenever CSS/JS/data change, so browsers never use a stale cached copy.
const crypto = require("crypto");
fs.writeFileSync(path.join(ROOT, "data/products.js"), `// Generated by build.js from products.json — do not edit by hand.\nwindow.PRODUCTS = ${JSON.stringify(products)};\n`);
const V = crypto.createHash("sha1").update(["style.css", "track.js", "app.js", "product.js", "data/products.js"].map((f) => fs.readFileSync(path.join(ROOT, f))).join("")).digest("hex").slice(0, 10);

// 1) product pages
fs.rmSync(path.join(ROOT, "sofas"), { recursive: true, force: true });
fs.rmSync(path.join(ROOT, "beds"), { recursive: true, force: true });
for (const p of products) {
  const dir = path.join(ROOT, DIR(p), p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), page(p));
}
// 2) home page: stamp the asset version on its CSS/JS links
const idx = path.join(ROOT, "index.html");
fs.writeFileSync(idx, fs.readFileSync(idx, "utf8").replace(/(href|src)="(style\.css|track\.js|app\.js|data\/products\.js)(\?v=[a-z0-9]+)?"/g, `$1="$2?v=${V}"`));
// 3) sitemap + robots
const urls = [`${SITE}/`].concat(products.map((p) => `${SITE}/${DIR(p)}/${p.slug}/`));
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /server/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`built ${products.length} product pages, asset version ${V}`);
