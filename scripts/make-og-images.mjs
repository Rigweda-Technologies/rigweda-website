// Generates the 1200×630 social share cards (Open Graph / Twitter) into public/images/og/:
//   one per product (<slug>.jpg) from its logo, tagline, and screenshot, plus rigweda.jpg for every other page.
// Run after changing a product's name, tagline, logo, or screenshot: node scripts/make-og-images.mjs
// Needs Google Chrome installed (same as scripts/verify-render.mjs) and network access for the Inter font.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const publicDir = path.resolve('public');
const outDir = path.join(publicDir, 'images/og');

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { products } = await vite.ssrLoadModule('/src/entry-server.tsx');
await vite.close();

const mime = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const dataUri = async (publicPath) => `data:${mime[path.extname(publicPath)]};base64,${(await fs.readFile(path.join(publicDir, publicPath))).toString('base64')}`;
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const rigwedaLogo = await dataUri('/assets/rigweda-logo.png');

const base = `
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800;900&display=block">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; }
    .card { position: relative; width: 1200px; height: 630px; overflow: hidden; font-family: Inter, sans-serif; color: #081827;
      background: radial-gradient(circle at 88% 30%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 520px),
                  radial-gradient(circle at 8% 0%, rgba(72, 216, 255, 0.22), transparent 420px),
                  linear-gradient(135deg, #f9fdff 0%, #eef8ff 55%, #ffffff 100%); }
    .grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(21,118,156,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(21,118,156,.06) 1px, transparent 1px); background-size: 48px 48px; }
    .copy { position: absolute; left: 64px; top: 56px; bottom: 56px; width: 520px; display: flex; flex-direction: column; }
    .company { height: 34px; width: auto; align-self: flex-start; }
    .brand { margin-top: auto; display: flex; align-items: center; gap: 18px; }
    .wordmark { height: 66px; width: auto; max-width: 440px; object-fit: contain; object-position: left center; }
    .tile { width: 76px; height: 76px; border-radius: 20px; display: grid; place-items: center; color: var(--ink); font-weight: 900; font-size: 26px;
      background: linear-gradient(140deg, color-mix(in srgb, var(--accent) 78%, white), var(--accent)); box-shadow: 0 12px 28px rgba(16,78,117,.18); }
    .name { font-size: 54px; font-weight: 900; letter-spacing: -1.5px; }
    .kicker { margin-top: 26px; align-self: flex-start; padding: 7px 14px; border-radius: 999px; font-size: 16px; font-weight: 800; letter-spacing: 1.6px; text-transform: uppercase;
      color: #0a2438; background: color-mix(in srgb, var(--accent) 22%, white); }
    .tagline { margin: 18px 0 0; font-size: 40px; line-height: 1.14; font-weight: 800; letter-spacing: -1px; }
    .url { margin-top: auto; font-size: 19px; font-weight: 700; color: #496173; }
    .frame { position: absolute; left: 640px; top: 92px; width: 700px; border-radius: 16px; overflow: hidden; background: #fff;
      box-shadow: 0 40px 90px rgba(8,40,70,.28), 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent); transform: perspective(1600px) rotateY(-9deg) rotateX(3deg); transform-origin: left center; }
    .bar { display: flex; align-items: center; gap: 7px; padding: 11px 14px; background: #f1f5f9; border-bottom: 1px solid #dde5ec; }
    .bar i { width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; } .bar i:nth-child(2) { background: #febc2e; } .bar i:nth-child(3) { background: #28c840; }
    .shot { display: block; width: 100%; height: 440px; object-fit: cover; object-position: top center; }
  </style>`;

function productCard(product, logo, shot) {
  const ink = luminance(product.accent) > 0.36 ? '#061826' : '#ffffff';
  const brand = logo
    ? `<img class="wordmark" src="${logo}" alt="">`
    : `<span class="tile">${esc(product.monogram)}</span><span class="name">${esc(product.name)}</span>`;
  return `<div class="card" style="--accent:${product.accent};--ink:${ink}"><div class="grid"></div>
    <div class="frame"><div class="bar"><i></i><i></i><i></i></div><img class="shot" src="${shot}" alt=""></div>
    <div class="copy"><img class="company" src="${rigwedaLogo}" alt="">
      <div class="brand">${brand}</div>
      <span class="kicker">${esc(product.category)}</span>
      <p class="tagline">${esc(product.tagline)}</p>
      <span class="url">rigweda.com/products/${esc(product.slug)}</span></div></div>`;
}

async function companyCard() {
  const tiles = await Promise.all(products.map(async (product) => {
    const ink = luminance(product.accent) > 0.36 ? '#061826' : '#ffffff';
    const mark = product.icon
      ? `<img src="${await dataUri(product.icon)}" alt="" style="width:46px;height:46px;object-fit:contain">`
      : `<b style="color:${ink};font-size:17px">${esc(product.monogram)}</b>`;
    const bg = product.icon ? '#ffffff' : `linear-gradient(140deg, color-mix(in srgb, ${product.accent} 78%, white), ${product.accent})`;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:118px">
      <span style="width:84px;height:84px;border-radius:22px;display:grid;place-items:center;background:${bg};border:1px solid rgba(10,36,56,.08);box-shadow:0 12px 26px rgba(16,78,117,.14)">${mark}</span>
      <span style="font-size:15px;font-weight:800;color:#0a2438;text-align:center;white-space:nowrap">${esc(product.name)}</span></div>`;
  }));
  return `<div class="card" style="--accent:#48d8ff"><div class="grid"></div>
    <div class="copy" style="width:540px"><img src="${rigwedaLogo}" alt="" style="width:360px;height:auto">
      <p class="tagline" style="margin-top:auto;font-size:52px">Software that runs your business.</p>
      <p style="margin:18px 0 0;font-size:22px;line-height:1.45;color:#496173;font-weight:600">${products.length} products built, hosted, and supported in-house, plus web, app, and AI services.</p>
      <span class="url">www.rigweda.com</span></div>
    <div style="position:absolute;right:56px;top:50%;transform:translateY(-50%);display:grid;grid-template-columns:repeat(4,118px);gap:30px 14px">${tiles.join('')}</div></div>`;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

async function shoot(body, file) {
  await page.setContent(`<!doctype html><html><head>${base}</head><body>${body}</body></html>`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(outDir, file));
  console.log(`wrote public/images/og/${file}`);
}

for (const product of products) {
  await shoot(productCard(product, product.logo && (await dataUri(product.logo)), await dataUri(product.image)), `${product.slug}.jpg`);
}
await shoot(await companyCard(), 'rigweda.jpg');
await browser.close();
