import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(REPO_ROOT, "data");
const INVENTORY_PATH = path.join(DATA_DIR, "inventory.json");
const DIMS_PATH = path.join(DATA_DIR, "dimensions.json");
const CATALOG_OUT_PATH = path.join(DATA_DIR, "catalog.json");
const BUNDLE_OUT_PATH = path.join(DATA_DIR, "catalog-bundle.js");
const INDEX_PATH = path.join(REPO_ROOT, "index.html");
const SITE_URL = "https://72008081-pixel.github.io/vayotech-tienda-ventas/";
const MASTER_LOCAL_PATH = path.resolve(
  REPO_ROOT,
  "..",
  "..",
  "VAYOTECH_FLYERS_PRO_2026",
  "05_data",
  "catalog_products.json"
);

const USBC_IDS = new Set(["07_kz_pisces", "24_cable_kz_silver", "25_cable_kz_m2", "26_adaptador_usbc"]);
const BT_IDS = new Set(["19_kz_az10", "20_kz_an01", "21_kz_az09", "22_kz_az09_pro"]);

function mapStoreCategory(rawCat) {
  switch (rawCat) {
    case "audiophile":
    case "gaming":
    case "entry":
      return "iem";
    case "bluetooth":
      return "tws";
    case "cables":
      return "cables";
    case "accessories":
      return "accesorios";
    default:
      return "iem";
  }
}

function mapCategoryLabel(catKey) {
  switch (catKey) {
    case "iem":
      return "Audífonos In-Ear";
    case "tws":
      return "Bluetooth TWS";
    case "cables":
      return "Cables Upgrade";
    case "accesorios":
      return "Adaptadores & Estuches";
    default:
      return "Audio Hi-Fi";
  }
}

function resolveConnectorType(id, storeCat) {
  if (USBC_IDS.has(id)) return "usbc";
  if (BT_IDS.has(id) || storeCat === "tws") return "bluetooth";
  if (id === "27_estuche_kz") return "none";
  return "jack35";
}

function writeSeoFiles(products, updatedAt) {
  const urls = [
    `  <url>\n    <loc>${SITE_URL}</loc>\n    <lastmod>${updatedAt}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...products.map(
      (p) =>
        `  <url>\n    <loc>${SITE_URL}?modelo=${encodeURIComponent(p.id)}</loc>\n    <lastmod>${updatedAt}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${p.stock > 0 ? "0.9" : "0.7"}</priority>\n  </url>`
    )
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  fs.writeFileSync(path.join(REPO_ROOT, "sitemap.xml"), sitemap, "utf8");

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`;
  fs.writeFileSync(path.join(REPO_ROOT, "robots.txt"), robots, "utf8");
}

function updateIndexJsonLd(catalog) {
  if (!fs.existsSync(INDEX_PATH)) return;
  const html = fs.readFileSync(INDEX_PATH, "utf8");
  const startMark = "<!-- JSONLD:START -->";
  const endMark = "<!-- JSONLD:END -->";
  if (!html.includes(startMark) || !html.includes(endMark)) return;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ElectronicsStore",
        name: "VAYOTECH IMPORT CUSCO",
        url: SITE_URL,
        image: `${SITE_URL}images/flyers/28_kz_castor_pro_2.webp`,
        telephone: "+51933685462",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Cusco",
          addressRegion: "Cusco",
          addressCountry: "PE"
        },
        priceRange: "S/ 10 - S/ 279"
      },
      {
        "@type": "ItemList",
        name: "Catálogo Oficial Audífonos KZ Hi-Fi VAYOTECH Cusco",
        numberOfItems: catalog.products.length,
        itemListElement: catalog.products.map((p, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "Product",
            name: p.name,
            description: p.description,
            image: `${SITE_URL}${p.flyer}`,
            brand: { "@type": "Brand", name: "KZ Acoustics" },
            offers: {
              "@type": "Offer",
              priceCurrency: "PEN",
              price: p.price.toFixed(2),
              availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
              url: `${SITE_URL}?modelo=${p.id}`
            }
          }
        }))
      }
    ]
  };

  const block = `${startMark}\n  <script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n  </script>\n  ${endMark}`;
  const updated = html.replace(new RegExp(`${startMark}[\\s\\S]*?${endMark}`), block);
  fs.writeFileSync(INDEX_PATH, updated, "utf8");
}

function main() {
  const inventory = JSON.parse(fs.readFileSync(INVENTORY_PATH, "utf8"));
  const dims = fs.existsSync(DIMS_PATH) ? JSON.parse(fs.readFileSync(DIMS_PATH, "utf8")) : {};
  let baseCatalog = null;

  if (fs.existsSync(MASTER_LOCAL_PATH)) {
    baseCatalog = JSON.parse(fs.readFileSync(MASTER_LOCAL_PATH, "utf8"));
  } else if (fs.existsSync(CATALOG_OUT_PATH)) {
    baseCatalog = JSON.parse(fs.readFileSync(CATALOG_OUT_PATH, "utf8"));
  } else {
    throw new Error("Neither local master catalog_products.json nor data/catalog.json found.");
  }

  const brand = {
    ...(baseCatalog.brand || {}),
    name: "VAYOTECH IMPORT",
    subtitle: "AUDIO HI-FI & ACCESORIOS",
    whatsapp_1: "933 685 462",
    whatsapp_2: "902 281 572",
    whatsapp_display: "933 685 462 · 902 281 572",
    delivery_cusco: "Delivery Cusco S/ 3",
    envios_peru: "Envíos a todo el Perú",
    guarantee: "Compra 100% segura · Soporte directo",
    tiktok: "@vayotechstore_peru",
    instagram: "@vayotech_import_peru",
    facebook: "VAYOTECH IMPORT CUSCO"
  };

  const rawProducts = baseCatalog.products || [];
  const mergedProducts = rawProducts.map((p) => {
    const inv = inventory.items[p.id];
    if (!inv) {
      throw new Error(`Missing inventory entry for product ID: ${p.id}`);
    }
    const secRel = `images/cutouts/${p.id}_sec.webp`;
    const hasSec = fs.existsSync(path.join(REPO_ROOT, secRel));
    const storeCat = p.storeCategory || mapStoreCategory(p.category);
    const priceNum = Number(inv.price);
    const dimPair = dims[`${p.id}.webp`] || [640, 640];
    const connectorType = resolveConnectorType(p.id, storeCat);

    return {
      id: p.id,
      index: p.index,
      name: p.name,
      editionTag: p.editionTag || p.edition_tag || "EDICIÓN OFICIAL KZ",
      rawCategory: p.rawCategory || p.category,
      storeCategory: storeCat,
      storeCategoryLabel: mapCategoryLabel(storeCat),
      categoryLabel: p.categoryLabel || p.category_label || mapCategoryLabel(storeCat),
      price: priceNum,
      priceDisplay: `S/ ${priceNum.toFixed(2)}`,
      promoPriceWithIem: inv.promoPriceWithIem ?? p.promoPriceWithIem ?? null,
      promoNote: inv.promoNote || p.price_note || "",
      stock: Number(inv.stock),
      isPreorder: Number(inv.stock) <= 0,
      availability: Number(inv.stock) > 0 ? "STOCK CUSCO · ENVÍOS PERÚ" : "BAJO PEDIDO · RESERVA",
      connectorType,
      supportsUsbcUpgrade: storeCat === "iem" && connectorType === "jack35",
      headline: p.headline || "",
      description: p.description || "",
      specs: p.specs || [],
      includes: p.includes || "",
      colors: p.colors || [],
      accent: inv.accent || p.accent || p.accent_color || "#00E5FF",
      audioTags: inv.audioTags || p.audioTags || [],
      isNew2026: Boolean(inv.isNew2026 ?? p.isNew2026),
      cutout: `images/cutouts/${p.id}.webp`,
      cutoutW: dimPair[0],
      cutoutH: dimPair[1],
      secCutout: hasSec ? secRel : null,
      flyer: `images/flyers/${p.id}.webp`,
      tiktokFlyer: `images/flyers_tiktok/${p.id}.webp`
    };
  });

  const inStockProducts = mergedProducts.filter((p) => p.stock > 0);
  const totalUnits = inStockProducts.reduce((sum, p) => sum + p.stock, 0);

  const output = {
    meta: {
      updatedAt: inventory.updatedAt,
      totalModels: mergedProducts.length,
      inStockModels: inStockProducts.length,
      preorderModels: mergedProducts.length - inStockProducts.length,
      totalUnits,
      deliveryCusco: inventory.deliveryCusco ?? 3
    },
    brand,
    products: mergedProducts
  };

  fs.writeFileSync(CATALOG_OUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  fs.writeFileSync(
    BUNDLE_OUT_PATH,
    `/* Auto-generated by scripts/sync-catalog.mjs */\nwindow.VAYOTECH_CATALOG = ${JSON.stringify(output)};\n`,
    "utf8"
  );
  writeSeoFiles(mergedProducts, inventory.updatedAt);
  updateIndexJsonLd(output);

  console.log(
    `Synced ${output.meta.totalModels} products (${output.meta.inStockModels} in stock, ${output.meta.totalUnits} units total) + SEO files.`
  );
}

main();
