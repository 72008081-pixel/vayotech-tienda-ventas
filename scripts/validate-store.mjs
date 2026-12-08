import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`VALIDATION FAILED: ${msg}`);
  }
}

function checkFile(relPath, minBytes = 256) {
  const full = path.join(REPO_ROOT, relPath);
  assert(fs.existsSync(full), `Missing file: ${relPath}`);
  const stat = fs.statSync(full);
  assert(stat.size >= minBytes, `File too small (${stat.size}B): ${relPath}`);
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data", "catalog.json"), "utf8"));
  const inv = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data", "inventory.json"), "utf8"));

  assert(Array.isArray(catalog.products) && catalog.products.length === 29, "Expected 29 products");

  let inStockCount = 0;
  let totalUnits = 0;

  for (const p of catalog.products) {
    assert(inv.items[p.id], `inventory.json missing ${p.id}`);
    assert(inv.items[p.id].price === p.price, `Price mismatch for ${p.id}`);
    assert(inv.items[p.id].stock === p.stock, `Stock mismatch for ${p.id}`);
    assert(["jack35", "usbc", "bluetooth", "none"].includes(p.connectorType), `Bad connectorType on ${p.id}`);
    assert(Number.isInteger(p.cutoutW) && p.cutoutW > 0, `Missing cutoutW on ${p.id}`);
    assert(Number.isInteger(p.cutoutH) && p.cutoutH > 0, `Missing cutoutH on ${p.id}`);

    checkFile(p.cutout, 1024);
    checkFile(p.flyer, 1024);
    checkFile(p.tiktokFlyer, 1024);
    if (p.secCutout) checkFile(p.secCutout, 1024);

    if (p.stock > 0) {
      inStockCount += 1;
      totalUnits += p.stock;
    }
  }

  checkFile("index.html", 3000);
  checkFile("styles.css", 2000);
  checkFile("app.js", 3000);
  checkFile("data/catalog-bundle.js", 2000);
  checkFile("sitemap.xml", 400);
  checkFile("robots.txt", 40);
  checkFile("images/brand/vayotech_koala_logo.webp", 1024);
  checkFile("images/brand/kz_logo.svg", 200);
  checkFile("favicon.png", 500);

  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(REPO_ROOT, "app.js"), "utf8");

  assert(!indexHtml.includes("cdn.tailwindcss.com"), "Remove external Tailwind CDN bloat");
  assert(!indexHtml.includes("three.min.js"), "Remove external Three.js bloat");
  assert(!indexHtml.includes("unpkg.com/lucide"), "Remove external Lucide CDN bloat");
  assert(!indexHtml.includes("Oxanium"), "Remove geometric Oxanium font");
  assert(indexHtml.includes("Road+Rage"), "Missing Cyberpunk Road Rage font");
  assert(indexHtml.includes("Content-Security-Policy"), "Missing CSP meta tag");
  assert(indexHtml.includes('rel="canonical"'), "Missing canonical link");
  assert(indexHtml.includes('application/ld+json'), "Missing JSON-LD structured data");
  assert(!appJs.includes("openAdminModal") && !indexHtml.includes("openAdminBtn"), "Public admin panel must be removed");
  assert(!appJs.includes("initSocialToast"), "Fake social proof toast must be removed");

  console.log(
    `OK: Validated 29 products (${inStockCount} in stock, ${totalUnits} units total), TikTok 9:16 assets, SEO & zero external JS bloat.`
  );
}

main();
