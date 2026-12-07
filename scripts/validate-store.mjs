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
  const catalogPath = path.join(REPO_ROOT, "data", "catalog.json");
  const invPath = path.join(REPO_ROOT, "data", "inventory.json");
  assert(fs.existsSync(catalogPath), "data/catalog.json missing");
  assert(fs.existsSync(invPath), "data/inventory.json missing");

  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const inv = JSON.parse(fs.readFileSync(invPath, "utf8"));

  assert(Array.isArray(catalog.products), "catalog.products must be an array");
  assert(catalog.products.length === 29, `Expected 29 products, found ${catalog.products.length}`);

  let inStockCount = 0;
  let totalUnits = 0;

  for (const p of catalog.products) {
    assert(typeof p.id === "string" && p.id.length > 0, "Product missing id");
    assert(typeof p.name === "string" && p.name.length > 0, `Product ${p.id} missing name`);
    assert(typeof p.price === "number" && p.price > 0, `Product ${p.id} invalid price`);
    assert(typeof p.stock === "number" && p.stock >= 0, `Product ${p.id} invalid stock`);
    assert(inv.items[p.id], `inventory.json missing ${p.id}`);
    assert(inv.items[p.id].price === p.price, `Price mismatch for ${p.id}`);
    assert(inv.items[p.id].stock === p.stock, `Stock mismatch for ${p.id}`);

    checkFile(p.cutout, 1024);
    checkFile(p.flyer, 1024);
    if (p.secCutout) {
      checkFile(p.secCutout, 1024);
    }

    if (p.stock > 0) {
      inStockCount += 1;
      totalUnits += p.stock;
    }
  }

  checkFile("index.html", 2000);
  checkFile("styles.css", 1000);
  checkFile("app.js", 2000);
  checkFile("data/catalog-bundle.js", 2000);
  checkFile("images/brand/vayotech_koala_logo.webp", 1024);
  checkFile("images/brand/kz_logo.svg", 200);
  checkFile("favicon.png", 500);

  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, "index.html"), "utf8");
  assert(!indexHtml.includes("src=\"/images/"), "index.html must not use root-relative /images/ paths");
  assert(!indexHtml.includes("href=\"/styles.css"), "index.html must not use root-relative /styles.css path");

  console.log(
    `OK: Validated 29 products (${inStockCount} in stock, ${totalUnits} units total) and all WebP/brand assets.`
  );
}

main();
