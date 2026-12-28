"use strict";

const WHATSAPP_MAIN = "51933685462";
const DELIVERY_CUSCO_FEE = 3;
const MAX_PREORDER_QTY = 5;
const VIP_DISCOUNT_AMOUNT = 15;
const HERO_IDS = ["28_kz_castor_pro_2", "29_kz_axas", "10_kz_zsn_pro_2", "03_kz_edx_pro"];

const DEV_PASS_HASH = "8927c346c1d74";
const VIP_CODE_HASHES = new Set([
  "162001c41bdb23",
  "44123a36e5dd7",
  "da331546034f",
  "155383ced41ea0",
  "1abc982bb25c6d",
  "144f4bf66dd592",
  "129acdb6f5636c",
  "19394e8042f681",
  "493d2be3f0f",
  "1494626b7aa564"
]);
const VIP_CODES_CIPHER =
  "DUMvLjUqWUUEGXsNDlNbQ04zNS1+GQEBeyxNP1tHWFZndWl7e1BMQj5dJUcTGBJiFzg2Ql1QWSADegYWekMvLjUqWUUEGWoBAVhbQ04zNS1+GQEBeyJOJ1hHWFZndWl7e1BMQi5WOEwTGBJiFzg2Ql1QWTAHYgEWekMvLjUqWUUEGXYNHFRbQ04zNS1+GQEBeyZNNl5HKQ==";

const READY_PACKS = [
  {
    id: "pack_misio_pro",
    title: "Pack Misio Pro",
    badge: "PRECIO REBAJADO · CALIDAD",
    accent: "#00FF88",
    extraDiscount: 6,
    cycleMin: 105,
    offsetMin: 17,
    ids: ["13_kz_edx_lite", "26_adaptador_usbc", "27_estuche_kz"],
    desc: "KZ EDX Lite + Adaptador USB-C + Estuche Rígido KZ (S/ 10) + S/ 6.00 OFF extra de combo. ¡Audio real al mejor precio!"
  },
  {
    id: "pack_calidad_precio",
    title: "Pack Calidad-Precio",
    badge: "EL MÁS PEDIDO EN CUSCO",
    accent: "#00E5FF",
    extraDiscount: 7,
    cycleMin: 150,
    offsetMin: 43,
    ids: ["03_kz_edx_pro", "26_adaptador_usbc", "27_estuche_kz"],
    desc: "KZ EDX Pro + Adaptador USB-C 3.5mm + Estuche Rígido KZ (S/ 10) + S/ 7.00 OFF extra de combo. Bajos potentes al toque."
  },
  {
    id: "pack_rankeadas_fps",
    title: "Pack Rankeadas FPS",
    badge: "MODO COMPETITIVO",
    accent: "#FF0099",
    extraDiscount: 10,
    cycleMin: 195,
    offsetMin: 68,
    ids: ["29_kz_axas", "26_adaptador_usbc", "27_estuche_kz"],
    desc: "KZ AXAS + Adaptador USB-C + Estuche Rígido KZ (S/ 10) + S/ 10.00 OFF extra de combo. Ventaja total en Warzone o Valorant."
  },
  {
    id: "pack_gente_fina",
    title: "Pack Para Gente Fina",
    badge: "AUDIÓFILO PREMIUM",
    accent: "#F5FF75",
    extraDiscount: 10,
    cycleMin: 240,
    offsetMin: 91,
    ids: ["28_kz_castor_pro_2", "23_cable_kz_cobre", "27_estuche_kz"],
    desc: "KZ Castor Pro 2 Planar + Cable de Cobre KZ + Estuche Rígido KZ (S/ 10) + S/ 10.00 OFF extra de combo. Nivel de estudio."
  }
];

let CATALOG = null;
let PRODUCTS = [];
let cart = {};
let activeTab = "stock";       // "all" | "stock" | "preorder"
let activeCategory = "all";  // "all" | "iem" | "tws" | "cables" | "accesorios" | "new2026"
let activeBudget = "all";    // "all" | "0-50" | "50-90" | "90-150" | "150+"
let activeConn = "all";      // "all" | "jack35" | "usbc" | "bluetooth"
let activeAudioTag = null;
let globalVisualMode = "cutout"; // "cutout" | "flyer" | "tiktok"
let heroIndex = 0;
let heroTimer = null;
let clientName = localStorage.getItem("vt_client_name") || "";
let activePromoCode = "";
let compareIds = [];
let chatHistory = [];
let chatDebounceTimer = null;
let lastFocusedEl = null;
let devUnlocked = sessionStorage.getItem("vt_dev_unlocked") === "1";
let devSessionKey = sessionStorage.getItem("vt_dev_k") || "";
let publicReviews = [];
let activeSessionsMap = {};
let presenceChannel = null;
const SESSION_ID = `vt_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;

function fastHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function normalizePromoCode(raw) {
  return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
}

function isValidVipCode(raw) {
  const code = normalizePromoCode(raw);
  return Boolean(code && VIP_CODE_HASHES.has(fastHash(code)));
}

function decodeVipCodes(passKey) {
  if (!passKey) return [];
  try {
    const bin = atob(VIP_CODES_CIPHER);
    let out = "";
    for (let i = 0; i < bin.length; i++) {
      out += String.fromCharCode(bin.charCodeAt(i) ^ passKey.charCodeAt(i % passKey.length));
    }
    const parsed = JSON.parse(out);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getCloudDbUrl() {
  const raw = (localStorage.getItem("vt_cloud_db_url") || window.VAYOTECH_CLOUD_DB_URL || "").trim();
  return raw.replace(/\/+$/, "");
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const money = (n) => `S/ ${Number(n).toFixed(2)}`;

function hexToRgb(hex) {
  const h = (hex || "#00e5ff").replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 229;
  const b = parseInt(h.slice(4, 6), 16) || 255;
  return `${r}, ${g}, ${b}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(msg) {
  const el = $("#actionToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function trackGA(eventName, params = {}) {
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }
  } catch {}
}

function sendN8nEvent(payload) {
  const url = window.VAYOTECH_N8N_WEBHOOK;
  if (!url) return;
  try {
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {}
}

/* ===========================
   CATALOG BOOT (ZERO DOUBLE FETCH)
   =========================== */
async function loadCatalog() {
  if (window.VAYOTECH_CATALOG && Array.isArray(window.VAYOTECH_CATALOG.products)) {
    CATALOG = window.VAYOTECH_CATALOG;
  } else {
    const res = await fetch("data/catalog.json");
    if (!res.ok) throw new Error("No se pudo cargar data/catalog.json");
    CATALOG = await res.json();
  }
  PRODUCTS = CATALOG.products;
}

/* ===========================
   OVERLAYS & FOCUS TRAP
   =========================== */
function getActiveOverlay() {
  const cartDrawer = $("#cartDrawer");
  if (cartDrawer?.classList.contains("is-open")) return cartDrawer;
  return $(".overlay-backdrop.is-open");
}

function openOverlay(el, focusSelector = null) {
  if (!el) return;
  lastFocusedEl = document.activeElement;
  if (el.id === "cartDrawer") {
    $("#cartBackdrop")?.classList.add("is-open");
    $("#cartBackdrop")?.setAttribute("aria-hidden", "false");
  }
  el.classList.add("is-open");
  el.setAttribute("aria-hidden", "false");
  document.body.classList.add("overlay-open");
  const target = (focusSelector && el.querySelector(focusSelector)) || el.querySelector("button, input, select, a[href]");
  if (target) setTimeout(() => target.focus(), 40);
}

function closeAllOverlays() {
  $$(".overlay-backdrop.is-open").forEach((el) => {
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
  });
  const drawer = $("#cartDrawer");
  if (drawer?.classList.contains("is-open")) {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
  }
  document.body.classList.remove("overlay-open");
  if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
    lastFocusedEl.focus();
  }
}

/* ===========================
   CART & ATOMIC PACK LOGIC
   =========================== */
function readCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("vt_cyber_cart_v2") || "{}");
    const clean = {};
    for (const [id, qty] of Object.entries(raw)) {
      const p = PRODUCTS.find((x) => x.id === id);
      if (!p || !Number.isInteger(qty) || qty <= 0) continue;
      clean[id] = p.stock > 0 ? Math.min(qty, p.stock) : Math.min(qty, MAX_PREORDER_QTY);
    }
    return clean;
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem("vt_cyber_cart_v2", JSON.stringify(cart));
}

function hasAudioDeviceInCart() {
  return Object.entries(cart).some(([id, qty]) => {
    if (qty <= 0) return false;
    const p = PRODUCTS.find((x) => x.id === id);
    return p && (p.storeCategory === "iem" || p.storeCategory === "tws");
  });
}

function getEffectiveUnitPrice(product) {
  if (product.id === "27_estuche_kz" && product.promoPriceWithIem && hasAudioDeviceInCart()) {
    return product.promoPriceWithIem;
  }
  return product.price;
}

function calculateComboDiscount(entries) {
  if (!entries.length) return 0;
  const counts = {};
  let audioQty = 0;
  let upgradeQty = 0;
  let caseQty = 0;

  for (const [id, qty] of entries) {
    counts[id] = qty;
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) continue;
    if (p.storeCategory === "iem" || p.storeCategory === "tws") audioQty += qty;
    else if (p.storeCategory === "cables" || p.id === "26_adaptador_usbc") upgradeQty += qty;
    else if (p.id === "27_estuche_kz") caseQty += qty;
  }

  if (audioQty <= 0) return 0;

  // Check if cart includes any Ready Pack (highest discount first)
  let bestReadyDiscount = 0;
  for (const pk of READY_PACKS) {
    if (pk.ids.every((id) => (counts[id] || 0) >= 1)) {
      bestReadyDiscount = Math.max(bestReadyDiscount, pk.extraDiscount);
    }
  }
  if (bestReadyDiscount > 0) return bestReadyDiscount;

  // Custom combo builder discount: 3-piece combo = -S/ 8, 2-piece combo = -S/ 5
  if (upgradeQty > 0 && caseQty > 0) return 8;
  if (upgradeQty > 0 || caseQty > 0) return 5;
  return 0;
}

function addToCart(id, qtyToAdd = 1) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return false;
  const current = cart[id] || 0;
  const maxAllowed = p.stock > 0 ? p.stock : MAX_PREORDER_QTY;

  if (current + qtyToAdd > maxAllowed) {
    showToast(
      p.stock > 0
        ? `Stock máximo en Cusco (${p.stock} uds) alcanzado para ${p.name}`
        : `Máximo ${MAX_PREORDER_QTY} unidades de reserva por pedido para ${p.name}`
    );
    return false;
  }
  cart[id] = current + qtyToAdd;
  saveCart();
  renderCart();
  trackGA("add_to_cart", {
    currency: "PEN",
    value: p.price * qtyToAdd,
    items: [{ item_id: p.id, item_name: p.name, item_category: p.storeCategory, price: p.price, quantity: qtyToAdd }]
  });
  showToast(`✓ ${p.name} agregado al carrito`);
  return true;
}

function addPackAtomic(ids) {
  const countsNeeded = {};
  for (const id of ids) countsNeeded[id] = (countsNeeded[id] || 0) + 1;

  for (const [id, need] of Object.entries(countsNeeded)) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) return false;
    const current = cart[id] || 0;
    const maxAllowed = p.stock > 0 ? p.stock : MAX_PREORDER_QTY;
    if (current + need > maxAllowed) {
      showToast(`No se puede añadir el pack completo: ${p.name} tiene stock máximo ${maxAllowed} en Cusco.`);
      return false;
    }
  }

  for (const [id, need] of Object.entries(countsNeeded)) {
    cart[id] = (cart[id] || 0) + need;
  }
  saveCart();
  renderCart();
  trackGA("add_to_cart", {
    currency: "PEN",
    item_list_name: "Pack Combo",
    items: ids.map((id) => ({ item_id: id }))
  });
  showToast("✓ Pack completo agregado al carrito");
  return true;
}

function changeCartQty(id, delta) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  const next = (cart[id] || 0) + delta;
  const maxAllowed = p.stock > 0 ? p.stock : MAX_PREORDER_QTY;

  if (next <= 0) {
    delete cart[id];
  } else if (next > maxAllowed) {
    cart[id] = maxAllowed;
    showToast(`Máximo ${maxAllowed} unidades disponibles para ${p.name}.`);
  } else {
    cart[id] = next;
  }
  saveCart();
  renderCart();
}

function renderCartRow(p, qty) {
  const unitPrice = getEffectiveUnitPrice(p);
  const lineTotal = unitPrice * qty;
  return `
    <div style="background:rgba(11,19,43,0.9); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:10px; display:flex; align-items:center; gap:10px;">
      <img src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" style="width:46px; height:46px; object-fit:contain; background:#060817; border-radius:8px; padding:4px; flex-shrink:0;" />
      <div style="flex:1; min-width:0;">
        <div style="font-size:12px; font-weight:700; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
        <div style="font-size:11px; color:var(--cyan); font-weight:700;">
          ${money(unitPrice)} c/u
          ${unitPrice < p.price ? `<span style="text-decoration:line-through; color:var(--text-muted); margin-left:4px;">${money(p.price)}</span>` : ""}
        </div>
        <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
          <button type="button" data-cqty="${p.id}" data-delta="-1" aria-label="Restar unidad de ${escapeHtml(p.name)}" style="width:24px; height:24px; border-radius:6px; background:rgba(255,255,255,0.1); font-weight:700;">-</button>
          <span style="font-size:12px; font-weight:700;">${qty}</span>
          <button type="button" data-cqty="${p.id}" data-delta="1" aria-label="Sumar unidad de ${escapeHtml(p.name)}" style="width:24px; height:24px; border-radius:6px; background:rgba(255,255,255,0.1); font-weight:700;">+</button>
          <button type="button" data-crem="${p.id}" style="font-size:10px; color:#fb7185; margin-left:4px;">Quitar</button>
        </div>
      </div>
      <strong style="font-size:13px; color:#fff;">${money(lineTotal)}</strong>
    </div>
  `;
}

function renderCart() {
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  const totalCount = entries.reduce((sum, [, q]) => sum + q, 0);
  if ($("#cartCountBadge")) $("#cartCountBadge").textContent = totalCount;
  if ($("#floatCartCountBadge")) $("#floatCartCountBadge").textContent = totalCount;
  if ($("#drawerCount")) $("#drawerCount").textContent = totalCount;
  if ($("#mobileCartLabel")) $("#mobileCartLabel").textContent = `Carrito (${totalCount})`;

  const container = $("#cartItemsContainer");
  if (!container) return;

  if (entries.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:42px 12px; color:var(--text-muted);"><div style="font-size:34px;">🎧</div><strong style="display:block; color:#fff; margin-top:6px;">Tu carrito está vacío</strong><span style="font-size:12px;">Agrega audífonos o arma un pack para coordinar por WhatsApp.</span></div>`;
    if ($("#cartUpsellBox")) { $("#cartUpsellBox").style.display = "none"; $("#cartUpsellBox").innerHTML = ""; }
    if ($("#cartPromoAlert")) $("#cartPromoAlert").style.display = "none";
    if ($("#cartComboDiscountRow")) $("#cartComboDiscountRow").style.display = "none";
    if ($("#cartVipDiscountRow")) $("#cartVipDiscountRow").style.display = "none";
    $("#cartSubtotalText").textContent = money(0);
    $("#cartDeliveryText").textContent = money(0);
    $("#cartTotalText").textContent = money(0);
    updateVipUiBadges();
    return;
  }

  const stockItems = [];
  const preorderItems = [];
  let subtotal = 0;
  let estuchePromoApplied = false;

  for (const [id, qty] of entries) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) continue;
    const unit = getEffectiveUnitPrice(p);
    if (p.id === "27_estuche_kz" && unit < p.price) estuchePromoApplied = true;
    subtotal += unit * qty;
    if (p.stock > 0) stockItems.push([p, qty]);
    else preorderItems.push([p, qty]);
  }

  let html = "";
  if (stockItems.length > 0) {
    html += `<div style="font-size:10px; font-weight:700; text-transform:uppercase; color:var(--emerald); letter-spacing:0.1em;">⚡ Entrega Inmediata en Cusco</div>`;
    html += stockItems.map(([p, q]) => renderCartRow(p, q)).join("");
  }
  if (preorderItems.length > 0) {
    html += `<div style="font-size:10px; font-weight:700; text-transform:uppercase; color:var(--yellow); letter-spacing:0.1em; margin-top:8px;">📦 Reserva Bajo Pedido (Coordinar llegada)</div>`;
    html += preorderItems.map(([p, q]) => renderCartRow(p, q)).join("");
  }
  container.innerHTML = html;

  const comboDiscount = calculateComboDiscount(entries);
  const vipDiscount = activePromoCode && isValidVipCode(activePromoCode) ? Math.min(VIP_DISCOUNT_AMOUNT, Math.max(0, subtotal - comboDiscount)) : 0;

  if ($("#cartPromoAlert")) {
    const promoMsgs = [];
    if (estuchePromoApplied) promoMsgs.push("Estuche Rígido KZ a S/ 10.00");
    if (comboDiscount > 0) promoMsgs.push(`Descuento Combo -${money(comboDiscount)}`);
    if (vipDiscount > 0) promoMsgs.push(`Código VIP -${money(vipDiscount)}`);
    $("#cartPromoAlert").style.display = promoMsgs.length ? "block" : "none";
    if (promoMsgs.length) $("#cartPromoAlert").textContent = `🎁 ¡Promos aplicadas! ${promoMsgs.join(" · ")}.`;
  }

  if ($("#cartComboDiscountRow")) {
    $("#cartComboDiscountRow").style.display = comboDiscount > 0 ? "flex" : "none";
    $("#cartComboDiscountText").textContent = `-${money(comboDiscount)}`;
  }

  if ($("#cartVipDiscountRow")) {
    $("#cartVipDiscountRow").style.display = vipDiscount > 0 ? "flex" : "none";
    $("#cartVipDiscountLabel").textContent = `🎟️ Código VIP (${activePromoCode}):`;
    $("#cartVipDiscountText").textContent = `-${money(vipDiscount)}`;
  }

  const deliveryVal = $("#checkoutDeliverySelect")?.value || "gratis:Control Cusco";
  const isFreePickup = deliveryVal.startsWith("gratis:") && stockItems.length > 0;
  const isCusco = deliveryVal.startsWith("cusco:") && stockItems.length > 0;
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = Math.max(0, subtotal - comboDiscount - vipDiscount) + deliveryFee;

  $("#cartSubtotalText").textContent = money(subtotal);
  $("#cartDeliveryText").textContent =
    stockItems.length === 0 ? "Sin envío hoy (Reserva)" : isFreePickup ? "GRATIS (S/ 0.00)" : isCusco ? money(deliveryFee) : "Por coordinar";
  $("#cartTotalText").textContent = money(total) + (stockItems.length > 0 && !isFreePickup && !isCusco ? " + envío por confirmar" : "");
  updateVipUiBadges();

  // 1-click Upsell inside Cart Drawer
  const upsellBox = $("#cartUpsellBox");
  if (upsellBox) {
    const hasIemInCart = entries.some(([id]) => {
      const p = PRODUCTS.find((x) => x.id === id);
      return p && p.storeCategory === "iem";
    });
    const suggestions = [];
    if (hasIemInCart && !cart["27_estuche_kz"]) {
      const caseProd = PRODUCTS.find((x) => x.id === "27_estuche_kz");
      if (caseProd && caseProd.stock > 0) {
        suggestions.push({ id: "27_estuche_kz", title: "Estuche Rígido KZ", sub: "Promo S/ 10.00 (antes S/ 12) · protege tus cables" });
      }
    }
    if (hasIemInCart && !cart["26_adaptador_usbc"]) {
      const dacProd = PRODUCTS.find((x) => x.id === "26_adaptador_usbc");
      if (dacProd && dacProd.stock > 0) {
        suggestions.push({ id: "26_adaptador_usbc", title: "Adaptador DAC USB-C", sub: "Solo S/ 10.00 · para celulares sin jack 3.5 mm" });
      }
    }
    if (suggestions.length > 0) {
      upsellBox.style.display = "flex";
      upsellBox.innerHTML =
        `<div class="cart-upsell-title">⚡ Completa tu pedido (1 clic)</div>` +
        suggestions
          .map(
            (s) =>
              `<div class="cart-upsell-row"><div><strong>${escapeHtml(s.title)}</strong><span>${escapeHtml(s.sub)}</span></div><button type="button" class="cart-upsell-btn" data-upsell-add="${s.id}">+ Agregar</button></div>`
          )
          .join("");
      upsellBox.querySelectorAll("[data-upsell-add]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-upsell-add");
          if (pid && addToCart(pid, 1)) showToast("Agregado a tu pedido.");
        });
      });
    } else {
      upsellBox.style.display = "none";
      upsellBox.innerHTML = "";
    }
  }
}

function submitCartWhatsApp() {
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  if (entries.length === 0) {
    showToast("Agrega al menos un producto al carrito primero.");
    return;
  }

  let subtotal = 0;
  let hasStock = false;
  const orderItems = [];
  const lines = entries.map(([id, qty]) => {
    const p = PRODUCTS.find((x) => x.id === id);
    const unit = getEffectiveUnitPrice(p);
    const line = unit * qty;
    subtotal += line;
    if (p.stock > 0) hasStock = true;
    orderItems.push({ name: p.name, price: unit, qty });
    return `• ${qty}x ${p.name}${p.stock <= 0 ? " [Bajo Pedido]" : ""} (${money(unit)} c/u) = ${money(line)}`;
  });

  const comboDiscount = calculateComboDiscount(entries);
  const vipDiscount = activePromoCode && isValidVipCode(activePromoCode) ? Math.min(VIP_DISCOUNT_AMOUNT, Math.max(0, subtotal - comboDiscount)) : 0;
  const deliveryRaw = $("#checkoutDeliverySelect")?.value || "gratis:Control Cusco";
  const isCusco = deliveryRaw.startsWith("cusco:") && hasStock;
  const isFreePickup = deliveryRaw === "gratis:Control Cusco" && hasStock;
  const deliveryPending = hasStock && !isCusco && !isFreePickup;
  const deliveryLabel = deliveryRaw.split(":")[1] || deliveryRaw;
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = Math.max(0, subtotal - comboDiscount - vipDiscount) + deliveryFee;
  const payment = $("#checkoutPaymentSelect")?.value || "Yape (933 685 462)";
  const name = ($("#checkoutNameInput")?.value || clientName || "").trim().slice(0, 60) || "Cliente Web";
  const telefono = ($("#checkoutPhoneInput")?.value || "").trim().slice(0, 20) || "No indicado";

  sendN8nEvent({
    tipo: "nuevo_pedido",
    idEvento: `PED-${Date.now()}`,
    cliente: name,
    telefono,
    items: orderItems,
    subtotal,
    comboDiscount,
    vipCode: vipDiscount > 0 ? activePromoCode : null,
    vipDiscount,
    deliveryFee,
    deliveryPoint: deliveryLabel,
    paymentMethod: payment,
    total,
    timestamp: new Date().toISOString()
  });

  trackGA("begin_checkout", {
    currency: "PEN",
    value: total,
    coupon: vipDiscount > 0 ? activePromoCode : undefined,
    items: orderItems.map((i) => ({ item_name: i.name, price: i.price, quantity: i.qty }))
  });

  const discountLines = [];
  if (comboDiscount > 0) discountLines.push(`🔥 *Descuento Combo:* -${money(comboDiscount)}`);
  if (vipDiscount > 0) discountLines.push(`🎟️ *Código VIP (${activePromoCode}):* -${money(vipDiscount)}`);

  const msg = [
    "🎧 *¡HOLA VAYOTECH! QUIERO CONFIRMAR MI PEDIDO EN CUSCO:*",
    "",
    "*PRODUCTOS:*",
    ...lines,
    "",
    `📦 *Subtotal:* ${money(subtotal)}`,
    ...discountLines,
    isCusco ? `🛵 *Delivery Cusco:* ${money(deliveryFee)}` : isFreePickup ? "📍 *Recojo en Control Cusco:* GRATIS (S/ 0.00)" : "🚚 *Envío / Entrega:* Por coordinar",
    `💰 *TOTAL ESTIMADO${deliveryPending ? " (sin delivery por confirmar)" : ""}:* ${money(total)}`,
    "",
    `👤 *Cliente:* ${name}`,
    `📍 *Entrega:* ${deliveryLabel}`,
    `💳 *Pago:* ${payment}`,
    "",
    "¿Me confirmas disponibilidad para coordinar la entrega? ¡Muchas gracias!"
  ].join("\n");

  window.open(`https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
}

/* ===========================
   HERO SHOWCASE & CANVAS
   =========================== */
function updateHeroStage(idx) {
  const heroList = HERO_IDS.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  if (!heroList.length) return;
  heroIndex = ((idx % heroList.length) + heroList.length) % heroList.length;
  const p = heroList[heroIndex];

  $("#heroStageCard")?.style.setProperty("--hero-accent-rgb", hexToRgb(p.accent));
  const img = $("#heroCutoutImg");
  if (img) {
    img.src = p.cutout;
    img.width = p.cutoutW;
    img.height = p.cutoutH;
    img.alt = p.name;
    img.dataset.pid = p.id;
  }
  $("#heroBadge").textContent = p.editionTag;
  $("#heroStockPill").textContent = p.stock > 0 ? `● ${p.stock} en stock Cusco` : "● Bajo Pedido";
  $("#heroCategoryText").textContent = p.categoryLabel;
  $("#heroModelTitle").textContent = p.name;
  $("#heroPriceText").textContent = p.priceDisplay;
  $("#heroDetailBtn").dataset.pid = p.id;
  $("#heroAddBtn").dataset.pid = p.id;

  const dotsWrap = $("#heroDots");
  if (dotsWrap) {
    dotsWrap.innerHTML = heroList
      .map(
        (item, i) =>
          `<button type="button" data-hdot="${i}" aria-label="Ver ${escapeHtml(item.name)}" class="hero-dot ${i === heroIndex ? "active" : ""}"></button>`
      )
      .join("");
  }
}

function startDispatchCountdown() {
  const tick = () => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(21, 0, 0, 0);
    if (now > end) end.setDate(end.getDate() + 1);
    const diff = Math.max(0, Math.floor((end - now) / 1000));
    const h = String(Math.floor(diff / 3600)).padStart(2, "0");
    const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
    const s = String(diff % 60).padStart(2, "0");
    if ($("#dispatchCountdown")) $("#dispatchCountdown").textContent = `${h}:${m}:${s}`;
  };
  tick();
  setInterval(tick, 1000);
}

function initCyberCanvas() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = $("#bgParticlesCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const wNow = window.innerWidth;
  const count = wNow < 640 ? 24 : wNow < 1024 ? 40 : 58;
  const colors = ["rgba(0, 229, 255, 0.55)", "rgba(255, 0, 153, 0.45)", "rgba(245, 255, 117, 0.40)"];
  const particles = Array.from({ length: count }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.3 + Math.random() * 2.4,
    vx: 0.00018 + Math.random() * 0.00042,
    vy: -0.00025 - Math.random() * 0.00055,
    color: colors[i % colors.length]
  }));

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);

  let running = !document.hidden;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
  });

  const loop = () => {
    requestAnimationFrame(loop);
    if (!running) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      if (pt.x > 1.02) pt.x = -0.02;
      if (pt.y < -0.02) pt.y = 1.02;

      const px = pt.x * w;
      const py = pt.y * h;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(px, py, pt.r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle flowing stream tail
      ctx.strokeStyle = pt.color.replace(/[\d.]+\)$/, "0.18)");
      ctx.lineWidth = pt.r * 0.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - pt.vx * w * 18, py - pt.vy * h * 18);
      ctx.stroke();
    }
  };
  loop();
}

function initHolidaySnow() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = $("#snowCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isMobile = window.innerWidth < 768;
  const flakeCount = isMobile ? 36 : 64;
  const cols = isMobile ? 32 : 56;
  const maxPile = isMobile ? 10 : 14;
  const driftCols = new Float32Array(cols);
  const landedDots = []; // Tiny melting snow specks on top edges of buttons
  let btnTops = [];

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);

  const sampleButtons = () => {
    const els = $$(".btn-cyber-primary, .btn-cyber-gold, .btn-add-stock, .btn-cart-nav, .btn-wa-nav");
    const rects = [];
    const vh = window.innerHeight;
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (r.width > 24 && r.top > 48 && r.top < vh - 20 && r.bottom > 0) {
        rects.push({ x1: r.left + 6, x2: r.right - 6, y: r.top });
      }
    }
    btnTops = rects;
  };
  sampleButtons();
  setInterval(sampleButtons, 700);
  window.addEventListener("scroll", sampleButtons, { passive: true });

  const makeFlake = (randomY = false) => ({
    x: Math.random() * canvas.width,
    y: randomY ? Math.random() * canvas.height : -6 - Math.random() * 24,
    r: 0.9 + Math.random() * 1.6,
    vy: 0.35 + Math.random() * 0.65,
    vx: (Math.random() - 0.5) * 0.28,
    phase: Math.random() * Math.PI * 2,
    sway: 0.25 + Math.random() * 0.45,
    alpha: 0.45 + Math.random() * 0.45,
    star: Math.random() > 0.72
  });

  const flakes = Array.from({ length: flakeCount }, () => makeFlake(true));

  let running = !document.hidden;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
  });

  let frame = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (!running) return;
    frame++;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Falling tiny snowflakes
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(frame * 0.015 + f.phase) * f.sway * 0.35;

      if (f.x < -8) f.x = w + 8;
      if (f.x > w + 8) f.x = -8;

      // Occasional tiny landing on top edge of a visible button
      if (btnTops.length && landedDots.length < 36 && Math.random() < 0.08) {
        for (let b = 0; b < btnTops.length; b++) {
          const bt = btnTops[b];
          if (f.x >= bt.x1 && f.x <= bt.x2 && Math.abs(f.y - bt.y) < 1.5) {
            landedDots.push({ x: f.x, y: bt.y, r: f.r * 1.15, life: 1 });
            flakes[i] = makeFlake(false);
            break;
          }
        }
      }

      // Accumulate slightly on bottom edge and recycle
      if (f.y >= h - 2) {
        const ci = Math.min(cols - 1, Math.max(0, Math.floor((f.x / w) * cols)));
        driftCols[ci] = Math.min(maxPile, driftCols[ci] + 0.55);
        if (ci > 0) driftCols[ci - 1] = Math.min(maxPile, driftCols[ci - 1] + 0.25);
        if (ci < cols - 1) driftCols[ci + 1] = Math.min(maxPile, driftCols[ci + 1] + 0.25);
        flakes[i] = makeFlake(false);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = "#eef9ff";
      ctx.strokeStyle = "#dff6ff";
      if (f.star && f.r >= 1.6) {
        ctx.lineWidth = 0.7;
        const arm = f.r * 1.55;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const ang = (k * Math.PI) / 3 + frame * 0.004;
          const dx = Math.cos(ang) * arm;
          const dy = Math.sin(ang) * arm;
          ctx.moveTo(f.x - dx, f.y - dy);
          ctx.lineTo(f.x + dx, f.y + dy);
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Tiny melting specks on top edges of buttons
    for (let i = landedDots.length - 1; i >= 0; i--) {
      const d = landedDots[i];
      d.life -= 0.0065;
      if (d.life <= 0) {
        landedDots.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = d.life * 0.75;
      ctx.fillStyle = "#f2fbff";
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r * 1.6, Math.max(0.6, d.r * 0.75 * d.life), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Soft melting snow drift at the very bottom edge (never blocks UI)
    const meltWave = 0.011 + (Math.sin(frame * 0.008) + 1) * 0.007;
    let hasSnow = false;
    for (let c = 0; c < cols; c++) {
      if (driftCols[c] > 0) {
        driftCols[c] = Math.max(0, driftCols[c] - meltWave);
        if (driftCols[c] > 0.15) hasSnow = true;
      }
    }

    if (hasSnow) {
      const step = w / (cols - 1);
      const grad = ctx.createLinearGradient(0, h - maxPile - 2, 0, h);
      grad.addColorStop(0, "rgba(235, 249, 255, 0.52)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0.16)");

      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h - driftCols[0]);
      for (let c = 0; c < cols - 1; c++) {
        const x1 = c * step;
        const y1 = h - driftCols[c];
        const x2 = (c + 1) * step;
        const y2 = h - driftCols[c + 1];
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        ctx.quadraticCurveTo(x1, y1, mx, my);
      }
      ctx.lineTo(w, h - driftCols[cols - 1]);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  };
  loop();
}

/* ===========================
   CATALOG FILTERING & RENDER
   =========================== */
function matchBudget(price) {
  if (activeBudget === "0-50") return price <= 50;
  if (activeBudget === "50-90") return price > 50 && price <= 90;
  if (activeBudget === "90-150") return price > 90 && price <= 150;
  if (activeBudget === "150+") return price > 150;
  return true;
}

function matchConnector(p) {
  if (activeConn === "all") return true;
  if (activeConn === "usbc") return p.connectorType === "usbc" || p.supportsUsbcUpgrade;
  return p.connectorType === activeConn;
}

function getFilteredProducts() {
  const query = ($("#searchInput")?.value || "").trim().toLowerCase();
  const sortVal = $("#sortSelect")?.value || "featured";

  const list = PRODUCTS.filter((p) => {
    if (activeTab === "stock" && p.stock <= 0) return false;
    if (activeTab === "preorder" && p.stock > 0) return false;
    if (activeCategory === "new2026" && !p.isNew2026) return false;
    if (activeCategory !== "all" && activeCategory !== "new2026" && p.storeCategory !== activeCategory) return false;
    if (!matchBudget(p.price)) return false;
    if (!matchConnector(p)) return false;
    if (activeAudioTag && !(p.audioTags || []).includes(activeAudioTag)) return false;
    if (query) {
      const hay = `${p.name} ${p.editionTag} ${p.categoryLabel} ${p.description} ${(p.specs || []).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (sortVal === "low") list.sort((a, b) => a.price - b.price);
  else if (sortVal === "high") list.sort((a, b) => b.price - a.price);
  else if (sortVal === "stock") list.sort((a, b) => b.stock - a.stock || a.index - b.index);
  else {
    list.sort((a, b) => {
      const aS = a.stock > 0 ? 1 : 0;
      const bS = b.stock > 0 ? 1 : 0;
      if (aS !== bS) return bS - aS;
      if (a.isNew2026 !== b.isNew2026) return b.isNew2026 ? 1 : -1;
      return a.index - b.index;
    });
  }
  return list;
}

function renderCatalog() {
  const grid = $("#productGrid");
  if (!grid) return;
  const items = getFilteredProducts();
  if ($("#resultsCounter")) $("#resultsCounter").textContent = `Mostrando ${items.length} de ${PRODUCTS.length} modelos KZ`;

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="hud-panel" style="grid-column:1 / -1; text-align:center; padding:36px 16px;">
        <div style="font-size:34px;">🔍</div>
        <h3 class="sec-title" style="font-size:22px;">No encontramos modelos con esos filtros</h3>
        <p class="sec-sub" style="margin-bottom:14px;">Prueba restableciendo los filtros de presupuesto, conexión o búsqueda.</p>
        <button id="resetAllBtn" type="button" class="btn-cyber-primary">Restablecer Filtros</button>
      </div>
    `;
    $("#resetAllBtn")?.addEventListener("click", () => {
      $("#searchInput").value = "";
      activeTab = "all";
      activeCategory = "all";
      activeBudget = "all";
      activeConn = "all";
      activeAudioTag = null;
      syncFilterUI();
      renderCatalog();
    });
    return;
  }

  grid.innerHTML = items
    .map((p) => {
      const accentRgb = hexToRgb(p.accent);
      const inStock = p.stock > 0;
      const mode = globalVisualMode;
      const stageCls = mode === "flyer" ? "is-flyer" : mode === "tiktok" ? "is-tiktok" : "";
      const imgSrc = mode === "flyer" ? p.flyer : mode === "tiktok" ? p.tiktokFlyer : p.cutout;
      const imgW = mode === "flyer" ? 900 : mode === "tiktok" ? 540 : p.cutoutW;
      const imgH = mode === "flyer" ? 900 : mode === "tiktok" ? 960 : p.cutoutH;
      const imgCls = mode === "cutout" ? "card-cutout-img" : "card-full-img";

      const stockBadge =
        p.stock === 1
          ? `<span class="badge-last">⚡ ¡Última ud!</span>`
          : p.stock > 1
          ? `<span class="badge-stock">● ${p.stock} en Cusco</span>`
          : `<span class="badge-order">📦 Bajo Pedido</span>`;

      const swatches = (p.colors || [])
        .slice(0, 3)
        .map(
          (c) =>
            `<span class="swatch-chip"><span class="swatch-dot" style="background:${escapeHtml(c.hex)}"></span>${escapeHtml(c.name)}</span>`
        )
        .join("");

      return `
        <article class="cyber-card" style="--card-accent-rgb:${accentRgb}">
          <div>
            <div class="card-stage ${stageCls}" data-detail="${p.id}">
              ${mode === "cutout" ? '<div class="card-floor-shadow" aria-hidden="true"></div>' : ""}
              <img src="${imgSrc}" width="${imgW}" height="${imgH}" alt="${escapeHtml(p.name)}" loading="lazy" class="${imgCls}" />
              ${
                mode === "cutout"
                  ? `<div class="card-badges-tl">
                      ${p.isNew2026 ? `<span class="badge-new">✨ NUEVO 2026</span>` : ""}
                      ${stockBadge}
                    </div>`
                  : ""
              }
            </div>
            <div class="card-body">
              <div class="card-cat" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</div>
              <h3 class="card-title" data-detail="${p.id}">${escapeHtml(p.name)}</h3>
              <p class="card-desc">${escapeHtml(p.description)}</p>
              ${swatches ? `<div class="swatch-row">${swatches}</div>` : ""}
              ${p.promoNote ? `<div class="card-promo">🎁 ${escapeHtml(p.promoNote)}</div>` : ""}
            </div>
          </div>
          <div class="card-foot">
            <div>
              <span class="card-price-lbl">Precio</span>
              <span class="card-price">${p.priceDisplay}</span>
            </div>
            <div class="card-actions">
              <button type="button" data-compare="${p.id}" class="btn-mini ${compareIds.includes(p.id) ? "active" : ""}" aria-label="Comparar ${escapeHtml(p.name)}" title="Comparar">⚖️</button>
              <button type="button" data-add="${p.id}" class="${inStock ? "btn-add-stock" : "btn-add-order"}">${inStock ? "+ Carrito" : "Reservar"}</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function syncFilterUI() {
  $$(".tab-pill").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
  if ($("#categorySelect")) $("#categorySelect").value = activeCategory;
  if ($("#budgetSelect")) $("#budgetSelect").value = activeBudget;
  if ($("#connectorSelect")) $("#connectorSelect").value = activeConn;
  $$("#advisorGrid .advisor-btn").forEach((b) => b.classList.toggle("active", b.dataset.audio === activeAudioTag));
  if ($("#clearAudioFilterBtn")) $("#clearAudioFilterBtn").style.display = activeAudioTag ? "inline-block" : "none";

  $("#modeCutoutBtn")?.classList.toggle("active", globalVisualMode === "cutout");
  $("#modeFlyerBtn")?.classList.toggle("active", globalVisualMode === "flyer");
  $("#modeTiktokBtn")?.classList.toggle("active", globalVisualMode === "tiktok");
}

/* ===========================
   DETAIL MODAL & DEEP LINKING
   =========================== */
function openDetailModal(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  const body = $("#detailModalBody");
  if (!body) return;
  trackGA("view_item", {
    currency: "PEN",
    value: p.price,
    items: [{ item_id: p.id, item_name: p.name, item_category: p.storeCategory, price: p.price }]
  });

  const views = [
    { label: "🎧 Vista 3D", src: p.cutout, w: p.cutoutW, h: p.cutoutH },
    ...(p.secCutout ? [{ label: "⇄ Variante 2", src: p.secCutout, w: p.cutoutW, h: p.cutoutH }] : []),
    { label: "🖼️ Flyer 1:1", src: p.flyer, w: 900, h: 900 },
    { label: "📱 TikTok 9:16", src: p.tiktokFlyer, w: 540, h: 960 }
  ];

  body.innerHTML = `
    <div class="two-col" style="align-items:center;">
      <div>
        <div style="aspect-ratio:1/1; border-radius:16px; background:radial-gradient(circle, rgba(${hexToRgb(p.accent)},0.22), #050814 76%); border:1px solid var(--border-dim); display:flex; align-items:center; justify-content:center; padding:14px; overflow:hidden;">
          <img id="modalMainImg" src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" style="max-height:100%; max-width:100%; object-fit:contain;" />
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">
          ${views
            .map(
              (v, i) =>
                `<button type="button" data-mthumb="${v.src}" data-mw="${v.w}" data-mh="${v.h}" class="chip-btn ${i === 0 ? "active" : ""}">${v.label}</button>`
            )
            .join("")}
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:12px;">
        <div>
          <span class="sec-kicker" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</span>
          <h2 id="detailModalTitle" class="sec-title" style="font-size:32px; margin:2px 0 6px;">${escapeHtml(p.name)}</h2>
          <p class="sec-sub" style="color:var(--text-sub);">${escapeHtml(p.description)}</p>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-radius:12px; background:rgba(11,19,43,0.9); border:1px solid var(--border-dim);">
          <div>
            <span style="font-size:10px; text-transform:uppercase; color:var(--text-muted); display:block;">Precio Oficial</span>
            <strong class="card-price" style="font-size:34px;">${p.priceDisplay}</strong>
          </div>
          <span class="${p.stock > 0 ? "badge-stock" : "badge-order"}" style="font-size:12px; padding:6px 10px;">
            ${p.stock > 0 ? `● ${p.stock} en stock Cusco` : "📦 Bajo pedido"}
          </span>
        </div>

        <ul style="list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:6px; font-size:13px;">
          ${(p.specs || []).map((s) => `<li><span style="color:var(--cyan);">◢</span> ${escapeHtml(s)}</li>`).join("")}
        </ul>

        ${p.includes ? `<div style="font-size:12px; color:var(--text-muted); background:rgba(255,255,255,0.04); padding:10px; border-radius:10px;">${escapeHtml(p.includes)}</div>` : ""}

        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" id="modalAddBtn" class="btn-cyber-primary" style="flex:1; justify-content:center;">${p.stock > 0 ? "+ Añadir al Carrito" : "+ Añadir a Reserva"}</button>
          <a href="https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(`Hola Vayotech, me interesa el modelo ${p.name} (${p.priceDisplay}). ¿Me das más detalles?`)}" target="_blank" rel="noopener" class="btn-cyber-gold">💬 WhatsApp</a>
          <button type="button" id="modalCopyLinkBtn" class="btn-mini" style="height:46px; padding:0 14px;">🔗 Copiar enlace</button>
        </div>
      </div>
    </div>
  `;

  $$("[data-mthumb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mImg = $("#modalMainImg");
      if (mImg) {
        mImg.src = btn.dataset.mthumb;
        mImg.width = Number(btn.dataset.mw);
        mImg.height = Number(btn.dataset.mh);
      }
      $$("[data-mthumb]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  $("#modalAddBtn")?.addEventListener("click", () => {
    if (addToCart(p.id, 1)) {
      closeAllOverlays();
      openOverlay($("#cartDrawer"), "#closeCartBtn");
    }
  });

  $("#modalCopyLinkBtn")?.addEventListener("click", async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?modelo=${encodeURIComponent(p.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("🔗 Enlace directo copiado para WhatsApp");
    } catch {
      showToast(shareUrl);
    }
  });

  openOverlay($("#detailModalBackdrop"), "#closeDetailModalBtn");
}

/* ===========================
   PACKS & CUSTOM BUILDER
   =========================== */
function renderReadyPacks() {
  const grid = $("#readyPacksGrid");
  if (!grid) return;

  grid.innerHTML = READY_PACKS
    .map((pk, idx) => {
      const prods = pk.ids.map((id) => PRODUCTS.find((x) => x.id === id)).filter(Boolean);
      const regularSum = prods.reduce((s, p) => s + p.price, 0);
      const withCasePromo = prods.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
      const packTotal = Math.max(0, withCasePromo - pk.extraDiscount);
      const totalSavings = regularSum - packTotal;
      return `
        <div class="pack-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <span style="font-size:10px; font-weight:800; color:${pk.accent}; letter-spacing:0.08em;">${pk.badge}</span>
              <span style="font-size:11px; font-weight:700; color:var(--emerald);">Ahorra ${money(totalSavings)}</span>
            </div>
            <div class="combo-countdown" style="margin-top:6px;">⏱ Precio combo vence en <span class="pack-timer-val" data-cycle="${pk.cycleMin}" data-offset="${pk.offsetMin}">01:59:59</span></div>
            <div class="pack-thumbs">
              ${prods.map((p) => `<img src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" class="pack-thumb" />`).join("")}
            </div>
            <h3 style="margin:0 0 4px; font-family:var(--font-cond); font-style:italic; font-weight:900; font-size:23px;">${pk.title}</h3>
            <p class="sec-sub">${pk.desc}</p>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; padding-top:12px; border-top:1px solid var(--border-dim);">
            <div>
              <span style="font-size:11px; text-decoration:line-through; color:var(--text-muted); display:block;">${money(regularSum)}</span>
              <strong class="card-price" style="font-size:26px;">${money(packTotal)}</strong>
            </div>
            <button type="button" data-add-pack="${idx}" class="btn-add-stock">+ Añadir Pack</button>
          </div>
        </div>
      `;
    })
    .join("");

  // Individual rolling countdown clocks for each combo (resets cleanly when cycle expires)
  if (!renderReadyPacks._clockStarted) {
    renderReadyPacks._clockStarted = true;
    const tick = () => {
      const nowMs = Date.now();
      $$(".pack-timer-val").forEach((el) => {
        const cycleMs = Math.max(15, Number(el.dataset.cycle || 180)) * 60 * 1000;
        const offsetMs = Number(el.dataset.offset || 0) * 60 * 1000;
        const rem = Math.max(1000, cycleMs - ((nowMs + offsetMs) % cycleMs));
        const sec = Math.floor(rem / 1000);
        const h = String(Math.floor(sec / 3600)).padStart(2, "0");
        const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        el.textContent = `${h}:${m}:${s}`;
      });
    };
    tick();
    setInterval(tick, 1000);
  }

  $$("[data-add-pack]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pk = READY_PACKS[Number(btn.dataset.addPack)];
      if (addPackAtomic(pk.ids)) openOverlay($("#cartDrawer"), "#closeCartBtn");
    });
  });
}

function initPackBuilder() {
  const iemSel = $("#builderIemSelect");
  const upgSel = $("#builderUpgradeSelect");
  const caseCheck = $("#builderCaseCheck");
  if (!iemSel || !upgSel || !caseCheck) return;

  // Include ALL earphones & Bluetooth TWS from the full 29-product catalog
  const allAudio = PRODUCTS.filter((p) => p.storeCategory === "iem" || p.storeCategory === "tws");
  const inStockAudio = allAudio.filter((p) => p.stock > 0);
  const preorderAudio = allAudio.filter((p) => p.stock <= 0);

  // Include ALL cables & adapters from the catalog
  const allUpgrades = PRODUCTS.filter((p) => p.storeCategory === "cables" || p.id === "26_adaptador_usbc");

  iemSel.innerHTML =
    `<optgroup label="⚡ Stock Inmediato en Cusco (${inStockAudio.length})">` +
    inStockAudio.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.priceDisplay} (${p.stock} disp.)</option>`).join("") +
    `</optgroup>` +
    `<optgroup label="📦 Bajo Pedido / Reserva (${preorderAudio.length})">` +
    preorderAudio.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.priceDisplay} (Bajo pedido)</option>`).join("") +
    `</optgroup>`;

  upgSel.innerHTML =
    `<option value="">Ninguno (Solo audífono)</option>` +
    allUpgrades
      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.priceDisplay} (${p.stock > 0 ? `${p.stock} disp.` : "Bajo pedido"})</option>`)
      .join("");

  const getPackIds = () => {
    const ids = [iemSel.value];
    if (upgSel.value) ids.push(upgSel.value);
    if (caseCheck.checked) ids.push("27_estuche_kz");
    return ids;
  };

  const calcBuilderTotals = () => {
    const items = getPackIds().map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    const regularSum = items.reduce((s, p) => s + p.price, 0);
    const withCase = items.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
    const hasUpgrade = Boolean(upgSel.value);
    const hasCase = Boolean(caseCheck.checked);
    const comboExtra = hasUpgrade && hasCase ? 8 : hasUpgrade || hasCase ? 5 : 0;
    const total = Math.max(0, withCase - comboExtra);
    return { items, regularSum, comboExtra, total, totalSavings: regularSum - total };
  };

  const recalc = () => {
    const { items, total, totalSavings, comboExtra } = calcBuilderTotals();
    $("#builderTotalPrice").textContent = money(total);
    $("#builderSavingsTag").textContent =
      totalSavings > 0
        ? `🔥 Ahorras ${money(totalSavings)} (Combo -${money(comboExtra)}${caseCheck.checked ? " + Estuche S/ 10" : ""})`
        : "";
    $("#builderPreviewThumbs").innerHTML = items
      .map((p) => `<img src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" style="width:36px; height:36px; object-fit:contain; border-radius:8px; background:#060817; padding:3px;" />`)
      .join("");
    return items;
  };

  iemSel.addEventListener("change", recalc);
  upgSel.addEventListener("change", recalc);
  caseCheck.addEventListener("change", recalc);
  recalc();

  $("#builderAddCartBtn")?.addEventListener("click", () => {
    if (addPackAtomic(getPackIds())) openOverlay($("#cartDrawer"), "#closeCartBtn");
  });

  $("#builderWhatsappBtn")?.addEventListener("click", () => {
    const { items, comboExtra, total } = calcBuilderTotals();
    const vipDiscount = activePromoCode && isValidVipCode(activePromoCode) ? Math.min(VIP_DISCOUNT_AMOUNT, total) : 0;
    const finalTotal = Math.max(0, total - vipDiscount);
    const cliente = clientName || "Cliente Web";
    sendN8nEvent({
      tipo: "nuevo_pedido",
      idEvento: `PACK-${Date.now()}`,
      cliente,
      telefono: "Por WhatsApp",
      items: items.map((p) => ({ name: p.name, price: p.id === "27_estuche_kz" ? 10 : p.price, qty: 1 })),
      subtotal: total + comboExtra,
      comboDiscount: comboExtra,
      vipCode: vipDiscount > 0 ? activePromoCode : null,
      vipDiscount,
      deliveryFee: DELIVERY_CUSCO_FEE,
      deliveryPoint: "Pack Personalizado Web",
      paymentMethod: "Por coordinar en WhatsApp",
      total: finalTotal + DELIVERY_CUSCO_FEE,
      timestamp: new Date().toISOString()
    });
    trackGA("begin_checkout", {
      currency: "PEN",
      value: finalTotal,
      item_list_name: "Pack Personalizado"
    });
    const listText = items.map((p) => `• 1x ${p.name} (${money(p.id === "27_estuche_kz" ? 10 : p.price)})`).join("\n");
    const extraLines = [];
    if (comboExtra > 0) extraLines.push(`🔥 *Descuento Combo:* -${money(comboExtra)}`);
    if (vipDiscount > 0) extraLines.push(`🎟️ *Código VIP (${activePromoCode}):* -${money(vipDiscount)}`);
    const msg = `🎛️ *¡Hola Vayotech! Armé este Pack Personalizado en la tienda web:*\n\n${listText}\n\n${extraLines.length ? extraLines.join("\n") + "\n" : ""}💰 *Total Pack:* ${money(finalTotal)}\n👤 *Cliente:* ${cliente}\n\n¿Me confirmas disponibilidad para coordinar hoy?`;
    window.open(`https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  });
}

/* ===========================
   COMPARATOR & KOALA AI CHAT
   =========================== */
function toggleCompare(id) {
  if (compareIds.includes(id)) compareIds = compareIds.filter((x) => x !== id);
  else {
    if (compareIds.length >= 3) {
      showToast("Máximo 3 modelos para comparar a la vez.");
      return;
    }
    compareIds.push(id);
  }
  renderCompareBar();
  renderCatalog();
}

function renderCompareBar() {
  const bar = $("#compareBar");
  const thumbs = $("#compareThumbs");
  if (!bar || !thumbs) return;
  if (compareIds.length === 0) {
    bar.classList.remove("is-open");
    return;
  }
  bar.classList.add("is-open");
  $("#compareCountText").textContent = compareIds.length;
  thumbs.innerHTML = compareIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter(Boolean)
    .map((p) => `<img src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" style="width:28px; height:28px; object-fit:contain; background:#0b132b; border-radius:6px; padding:2px;" />`)
    .join("");
}

function openCompareModal() {
  const body = $("#compareTableBody");
  if (!body || !compareIds.length) return;
  const list = compareIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  body.innerHTML = list
    .map(
      (p) => `
      <div class="pack-card">
        <div>
          <div style="height:130px; display:flex; align-items:center; justify-content:center; background:#050814; border-radius:12px; padding:10px; margin-bottom:10px;">
            <img src="${p.cutout}" width="${p.cutoutW}" height="${p.cutoutH}" alt="${escapeHtml(p.name)}" style="max-height:100%; object-fit:contain;" />
          </div>
          <span class="card-cat" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</span>
          <h4 class="card-title">${escapeHtml(p.name)}</h4>
          <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:8px; border-bottom:1px solid var(--border-dim);">
            <strong class="card-price">${p.priceDisplay}</strong>
            <span class="${p.stock > 0 ? "badge-stock" : "badge-order"}">${p.stock > 0 ? `${p.stock} en Cusco` : "Bajo Pedido"}</span>
          </div>
          <ul style="list-style:none; padding:0; margin:10px 0; font-size:12px; display:flex; flex-direction:column; gap:4px;">
            ${(p.specs || []).map((s) => `<li>▸ ${escapeHtml(s)}</li>`).join("")}
          </ul>
        </div>
        <button type="button" data-cmp-add="${p.id}" class="btn-add-stock" style="width:100%; height:40px;">+ Añadir al Carrito</button>
      </div>
    `
    )
    .join("");

  $$("[data-cmp-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (addToCart(btn.dataset.cmpAdd, 1)) {
        closeAllOverlays();
        openOverlay($("#cartDrawer"), "#closeCartBtn");
      }
    });
  });
  openOverlay($("#compareModalBackdrop"), "#closeCompareModalBtn");
}

function appendChatBubble(text, isUser = false, recs = [], addonNote = "") {
  const area = $("#chatMessages");
  if (!area) return;
  const row = document.createElement("div");
  row.style.display = "flex";
  row.style.justifyContent = isUser ? "flex-end" : "flex-start";

  const bubble = document.createElement("div");
  bubble.style.cssText = isUser
    ? "max-width:85%; padding:10px 12px; border-radius:14px 14px 4px 14px; background:var(--cyan); color:#060817; font-weight:700;"
    : "max-width:92%; padding:10px 12px; border-radius:14px 14px 14px 4px; background:#0b132b; border:1px solid rgba(255,255,255,0.1); display:flex; flex-direction:column; gap:8px;";

  const p = document.createElement("p");
  p.style.margin = "0";
  p.textContent = text;
  bubble.appendChild(p);

  if (addonNote) {
    const note = document.createElement("div");
    note.style.cssText = "padding:6px 8px; border-radius:8px; background:rgba(245,255,117,0.12); border:1px solid rgba(245,255,117,0.35); color:#f5ff75; font-size:11px;";
    note.textContent = addonNote;
    bubble.appendChild(note);
  }

  for (const rec of recs) {
    const card = document.createElement("div");
    card.style.cssText = "display:flex; align-items:center; gap:8px; padding:8px; border-radius:10px; background:#060817; border:1px solid rgba(255,255,255,0.1);";
    card.innerHTML = `
      <img src="${rec.cutout}" width="${rec.cutoutW}" height="${rec.cutoutH}" alt="${escapeHtml(rec.name)}" style="width:40px; height:40px; object-fit:contain; flex-shrink:0;" />
      <div style="flex:1; min-width:0;">
        <strong style="display:block; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(rec.name)}</strong>
        <span style="font-size:11px; color:var(--yellow);">${rec.priceDisplay} · ${rec.stock > 0 ? `${rec.stock} en Cusco` : "Bajo pedido"}</span>
      </div>
      <button type="button" data-chat-add="${rec.id}" class="btn-add-stock" style="height:30px; padding:0 10px;">+ Carrito</button>
    `;
    bubble.appendChild(card);
  }

  row.appendChild(bubble);
  area.appendChild(row);
  area.scrollTop = area.scrollHeight;
}

function resetChat() {
  chatHistory = [];
  if ($("#chatMessages")) $("#chatMessages").innerHTML = "";
  appendChatBubble("¡Hola! Soy el Asesor IA de VAYOTECH Cusco. Escríbeme tu presupuesto en S/, para qué los usarás (FPS, bajos, estudio, diario) o si usas USB-C.", false);
}

function handleChatQuery(rawText) {
  const q = rawText.trim().slice(0, 400);
  if (!q) return;
  appendChatBubble(q, true);
  chatHistory.push({ user: true, text: q });

  const lower = q.toLowerCase();
  const budgetMatch = lower.match(/(?:s\/\.?\s*(\d{2,3}))|(\d{2,3})\s*(?:soles|lucas|pen)/i) || lower.match(/\b(\d{2,3})\b/);
  const budget = budgetMatch ? Number(budgetMatch[1] || budgetMatch[2]) : null;

  let tag = null;
  if (/(fps|gaming|warzone|dota|valorant|free\s*fire|pasos|juego)/.test(lower)) tag = "fps";
  else if (/(bajo|bass|grave|punch|urbano|edm)/.test(lower)) tag = "bass";
  else if (/(estudio|monitoreo|planar|audi[oó]filo|m[uú]sico|hifi|hi-fi)/.test(lower)) tag = "studio";
  else if (/(bluetooth|tws|inal[aá]mbrico|cable|adaptador)/.test(lower)) tag = "wireless_upgrade";
  else if (/(diario|clase|llamada|barato|econ[oó]mico|universidad)/.test(lower)) tag = "daily";

  const needsUsbC = /(usb-c|usbc|type-c|typec|sin jack|iphone 15|iphone 16)/.test(lower);

  let candidates = PRODUCTS.filter((p) => (!tag || (p.audioTags || []).includes(tag)) && (!budget || p.price <= budget));
  if (!candidates.length && budget) candidates = PRODUCTS.filter((p) => p.price <= budget);
  if (!candidates.length) candidates = PRODUCTS.filter((p) => p.stock > 0);

  candidates.sort((a, b) => {
    if ((a.stock > 0) !== (b.stock > 0)) return b.stock > 0 ? 1 : -1;
    if (a.isNew2026 !== b.isNew2026) return b.isNew2026 ? -1 : 1;
    return budget ? b.price - a.price : a.index - b.index;
  });

  const top = candidates.slice(0, 3);
  const addonNote = needsUsbC
    ? "💡 Si tu celular usa USB-C sin jack 3.5mm, puedes combinarlo con el Adaptador USB-C (+S/ 10.00) o Cable Silver USB-C (+S/ 30.00), ambos en stock en Cusco."
    : "";
  const replyText = `Encontré ${top.length} opciones recomendadas${budget ? ` dentro de S/ ${budget}` : ""} (priorizando stock en Cusco):`;

  appendChatBubble(replyText, false, top, addonNote);
  chatHistory.push({ user: false, text: `${replyText} (${top.map((x) => x.name).join(", ")})` });

  clearTimeout(chatDebounceTimer);
  chatDebounceTimer = setTimeout(() => {
    sendN8nEvent({
      tipo: "consulta_chatbot",
      idEvento: `ASESOR-${Date.now()}`,
      cliente: clientName || "Visitante Web",
      preguntaCliente: chatHistory.slice(-6).map((h) => `${h.user ? "Cliente" : "Asesor"}: ${h.text}`).join("\n"),
      timestamp: new Date().toISOString()
    });
  }, 6000);
}

/* ===========================
   VIP CODES, PUBLIC REVIEWS & DEVELOPER CONSOLE
   =========================== */
function updateVipUiBadges() {
  const isAdminMode = document.body?.dataset?.vayotechMode === "admin";
  const chip = $("#greetingChipLabel");
  if (chip) {
    if (clientName && activePromoCode) chip.textContent = `Hola, ${clientName} · 🎟️ -S/ 15`;
    else if (clientName) chip.textContent = `Hola, ${clientName}`;
    else if (activePromoCode) chip.textContent = `🎟️ Código VIP -S/ 15`;
    else chip.textContent = "Personalizar atención";
  }
  const promoWrap = $("#promoCodeFieldWrap");
  if (promoWrap) {
    promoWrap.style.display = isAdminMode || Boolean(activePromoCode) ? "block" : "none";
  }
}

function openUserProfileModal() {
  if ($("#clientNameInput")) $("#clientNameInput").value = clientName;
  if ($("#clientPromoCodeInput")) $("#clientPromoCodeInput").value = activePromoCode;
  const fb = $("#promoCodeFeedback");
  if (fb) {
    if (activePromoCode && isValidVipCode(activePromoCode)) {
      fb.className = "promo-feedback is-ok";
      fb.textContent = `✓ Código VIP activo: -${money(VIP_DISCOUNT_AMOUNT)} aplicado a tu carrito.`;
    } else {
      fb.className = "promo-feedback";
      fb.textContent = "";
    }
  }
  openOverlay($("#nameModalBackdrop"), "#clientNameInput");
}

function readLocalReviews() {
  try {
    const raw = JSON.parse(localStorage.getItem("vt_public_reviews_v1") || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveLocalReviews(list) {
  localStorage.setItem("vt_public_reviews_v1", JSON.stringify(list));
}

function formatReviewDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "Hoy";
  }
}

async function syncReviewsFromCloud() {
  const dbUrl = getCloudDbUrl();
  if (!dbUrl) return;
  try {
    const res = await fetch(`${dbUrl}/reviews.json`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || typeof data !== "object") return;
    const mergedMap = new Map();
    for (const r of publicReviews) mergedMap.set(r.id, r);
    for (const [id, r] of Object.entries(data)) {
      if (r && r.text) mergedMap.set(id, { ...r, id });
    }
    publicReviews = Array.from(mergedMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    saveLocalReviews(publicReviews);
    renderPublicReviews();
    if (devUnlocked) renderDevCommentsManager();
  } catch {}
}

async function pushReviewToCloud(reviewObj) {
  const dbUrl = getCloudDbUrl();
  if (!dbUrl || !reviewObj?.id) return;
  try {
    await fetch(`${dbUrl}/reviews/${encodeURIComponent(reviewObj.id)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reviewObj)
    });
  } catch {}
}

function renderPublicReviews() {
  const listEl = $("#publicReviewsList");
  const badgeEl = $("#publicReviewsCountBadge");
  if (badgeEl) {
    badgeEl.textContent = `${publicReviews.length} ${publicReviews.length === 1 ? "comentario" : "comentarios"}`;
  }
  if ($("#devTabCommentsCount")) $("#devTabCommentsCount").textContent = publicReviews.length;
  if ($("#devCommentsTotalKpi")) $("#devCommentsTotalKpi").textContent = publicReviews.length;
  if ($("#devPendingRepliesKpi")) {
    const pending = publicReviews.filter((r) => !r.reply || !r.reply.text).length;
    $("#devPendingRepliesKpi").textContent = `${pending} sin responder`;
  }
  if (!listEl) return;

  if (!publicReviews.length) {
    listEl.innerHTML = `<div class="reviews-empty">Aún no hay comentarios publicados. ¡Sé el primero en compartir tu opinión real sobre VAYOTECH!</div>`;
    return;
  }

  listEl.innerHTML = publicReviews
    .map((r) => {
      const starsCount = Math.min(5, Math.max(1, Number(r.rating) || 5));
      const stars = "⭐".repeat(starsCount);
      const replyHtml =
        r.reply && r.reply.text
          ? `
            <div class="review-reply-box">
              <div class="review-reply-head">
                <span>✓ Respuesta oficial · VAYOTECH IMPORT</span>
                <span>${formatReviewDate(r.reply.date)}</span>
              </div>
              <p class="review-reply-text">${escapeHtml(r.reply.text)}</p>
            </div>
          `
          : "";
      return `
        <article class="review-card">
          <div class="review-card-head">
            <div>
              <div class="review-author">${escapeHtml(r.author)}</div>
              <div class="review-meta">📍 ${escapeHtml(r.city || "Cusco")} · ${formatReviewDate(r.date)}</div>
            </div>
            <div class="review-stars" aria-label="${starsCount} de 5 estrellas">${stars}</div>
          </div>
          <p class="review-body">${escapeHtml(r.text)}</p>
          ${replyHtml}
        </article>
      `;
    })
    .join("");
}

function readPresenceLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem("vt_presence_tabs_v1") || "{}");
    const now = Date.now();
    const fresh = {};
    for (const [id, info] of Object.entries(raw)) {
      if (info && now - Number(info.ts || 0) < 35000) fresh[id] = info;
    }
    return fresh;
  } catch {
    return {};
  }
}

function updatePresenceUI() {
  const sessions = Object.values(activeSessionsMap);
  const count = Math.max(1, sessions.length);
  if ($("#devOnlineNumber")) $("#devOnlineNumber").textContent = count;
  if ($("#devTabOnlineCount")) $("#devTabOnlineCount").textContent = count;
  if ($("#devSyncModeLabel")) {
    const dbUrl = getCloudDbUrl();
    $("#devSyncModeLabel").textContent = dbUrl
      ? "Modo: ☁️ Nube Firebase en Tiempo Real (Multi-dispositivo)"
      : "Modo: 🟢 Local / Pestañas activas (conecta Firebase abajo para ver otros dispositivos)";
  }
  const listEl = $("#devActiveSessionsList");
  if (listEl) {
    const now = Date.now();
    listEl.innerHTML = sessions
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .map((s) => {
        const ago = Math.max(0, Math.round((now - (s.ts || now)) / 1000));
        const isSelf = s.id === SESSION_ID;
        return `
          <div class="dev-session-row">
            <span><strong>${isSelf ? "Tú (esta sesión)" : escapeHtml(s.name || "Visitante")}</strong> · <span style="color:var(--text-muted);">${escapeHtml(s.device || "Web")}</span></span>
            <span style="color:var(--emerald);">● ${ago <= 3 ? "ahora" : `hace ${ago}s`}</span>
          </div>
        `;
      })
      .join("");
  }
}

function initPresenceTracker() {
  const deviceLabel = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Móvil" : "Escritorio";

  const beatLocal = () => {
    const map = readPresenceLocal();
    map[SESSION_ID] = {
      id: SESSION_ID,
      name: clientName || "Visitante",
      device: deviceLabel,
      ts: Date.now()
    };
    localStorage.setItem("vt_presence_tabs_v1", JSON.stringify(map));
    if (!getCloudDbUrl()) {
      activeSessionsMap = map;
      updatePresenceUI();
    }
    if (presenceChannel) {
      try {
        presenceChannel.postMessage({ type: "ping", session: map[SESSION_ID] });
      } catch {}
    }
  };

  const beatCloud = async () => {
    const dbUrl = getCloudDbUrl();
    if (!dbUrl) return;
    const payload = {
      id: SESSION_ID,
      name: clientName || "Visitante",
      device: deviceLabel,
      ts: Date.now()
    };
    try {
      await fetch(`${dbUrl}/presence/${encodeURIComponent(SESSION_ID)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const res = await fetch(`${dbUrl}/presence.json`);
      if (res.ok) {
        const data = await res.json();
        const now = Date.now();
        const fresh = {};
        if (data && typeof data === "object") {
          for (const [k, v] of Object.entries(data)) {
            if (v && now - Number(v.ts || 0) < 45000) fresh[k] = v;
          }
        }
        fresh[SESSION_ID] = payload;
        activeSessionsMap = fresh;
        updatePresenceUI();
      }
    } catch {}
  };

  if ("BroadcastChannel" in window) {
    try {
      presenceChannel = new BroadcastChannel("vayotech_live_v1");
      presenceChannel.onmessage = (ev) => {
        if (ev.data?.type === "ping" && ev.data.session) {
          activeSessionsMap[ev.data.session.id] = ev.data.session;
          updatePresenceUI();
        } else if (ev.data?.type === "reviews_updated") {
          publicReviews = readLocalReviews();
          renderPublicReviews();
          if (devUnlocked) renderDevCommentsManager();
        }
      };
    } catch {}
  }

  window.addEventListener("storage", (e) => {
    if (e.key === "vt_presence_tabs_v1" && !getCloudDbUrl()) {
      activeSessionsMap = readPresenceLocal();
      updatePresenceUI();
    } else if (e.key === "vt_public_reviews_v1") {
      publicReviews = readLocalReviews();
      renderPublicReviews();
      if (devUnlocked) renderDevCommentsManager();
    }
  });

  window.addEventListener("beforeunload", () => {
    const map = readPresenceLocal();
    delete map[SESSION_ID];
    localStorage.setItem("vt_presence_tabs_v1", JSON.stringify(map));
    const dbUrl = getCloudDbUrl();
    if (dbUrl) {
      fetch(`${dbUrl}/presence/${encodeURIComponent(SESSION_ID)}.json`, {
        method: "DELETE",
        keepalive: true
      }).catch(() => {});
    }
  });

  beatLocal();
  beatCloud();
  setInterval(beatLocal, 5000);
  setInterval(() => {
    beatCloud();
    syncReviewsFromCloud();
  }, 12000);
}

function renderDevCommentsManager() {
  const container = $("#devCommentsManagerList");
  if (!container) return;

  if (!publicReviews.length) {
    container.innerHTML = `<div class="reviews-empty">Todavía no hay comentarios de clientes. Cuando alguien comente, aparecerá aquí para que puedas responderle.</div>`;
    return;
  }

  container.innerHTML = publicReviews
    .map((r) => {
      const stars = "⭐".repeat(Math.min(5, Math.max(1, Number(r.rating) || 5)));
      const existingReply = r.reply?.text || "";
      return `
        <div class="dev-comment-item">
          <div class="review-card-head">
            <div>
              <strong style="color:#fff;">${escapeHtml(r.author)}</strong>
              <span class="review-meta"> · 📍 ${escapeHtml(r.city || "Cusco")} · ${formatReviewDate(r.date)}</span>
            </div>
            <span class="review-stars">${stars}</span>
          </div>
          <p class="review-body">${escapeHtml(r.text)}</p>
          <form class="dev-reply-form" data-reply-id="${escapeHtml(r.id)}">
            <input type="text" maxlength="400" class="cyber-input" style="flex:1; min-width:200px; height:38px;" value="${escapeHtml(existingReply)}" placeholder="Escribe tu respuesta oficial como VAYOTECH..." />
            <button type="submit" class="btn-add-stock" style="height:38px; padding:0 14px;">${existingReply ? "Actualizar respuesta" : "Responder"}</button>
          </form>
        </div>
      `;
    })
    .join("");
}

function readCouponNotes() {
  try {
    return JSON.parse(localStorage.getItem("vt_coupon_notes_v1") || "{}");
  } catch {
    return {};
  }
}

function renderDevCoupons() {
  const grid = $("#devCouponsList");
  if (!grid) return;
  const codes = decodeVipCodes(devSessionKey);
  const notes = readCouponNotes();

  if (!codes.length) {
    grid.innerHTML = `<div class="reviews-empty">Vuelve a iniciar sesión para desencriptar tus 10 códigos VIP.</div>`;
    return;
  }

  grid.innerHTML = codes
    .map((code, i) => {
      const isSent = Boolean(notes[code]);
      const waText = encodeURIComponent(
        `🎟️ ¡Hola! Te regalo un código VIP exclusivo de VAYOTECH IMPORT CUSCO de S/ 15.00 de descuento: *${code}*\n\nIngresa con este enlace directo y se aplicará automáticamente en tu carrito:\nhttps://72008081-pixel.github.io/vayotech-tienda-ventas/?vip=${code}`
      );
      return `
        <div class="dev-coupon-card ${isSent ? "is-sent" : ""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span style="font-size:10px; font-weight:700; color:var(--cyan);">CUPÓN #${i + 1} · -S/ 15.00</span>
            <span style="font-size:10px; font-weight:700; color:${isSent ? "var(--emerald)" : "var(--yellow)"};">${isSent ? "✓ Entregado" : "● Disponible"}</span>
          </div>
          <div class="dev-coupon-code">${escapeHtml(code)}</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <button type="button" data-copy-code="${escapeHtml(code)}" class="btn-mini" style="height:30px;">📋 Copiar</button>
            <a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener" class="btn-mini" style="height:30px; border-color:rgba(0,255,136,0.45); color:var(--emerald);">💬 Enviar WA</a>
            <button type="button" data-toggle-code="${escapeHtml(code)}" class="btn-mini" style="height:30px;">${isSent ? "Marcar libre" : "Marcar enviado"}</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function openDevPortal() {
  if (devUnlocked && devSessionKey) {
    if ($("#devCloudUrlInput")) $("#devCloudUrlInput").value = getCloudDbUrl();
    updatePresenceUI();
    renderDevCommentsManager();
    renderDevCoupons();
    openOverlay($("#devPanelBackdrop"), "#closeDevPanelBtn");
  } else {
    if ($("#devPasswordInput")) $("#devPasswordInput").value = "";
    if ($("#devAuthError")) $("#devAuthError").style.display = "none";
    openOverlay($("#devAuthBackdrop"), "#devPasswordInput");
  }
}

/* ===========================
   BOOT & EVENT WIRING
   =========================== */
document.addEventListener("DOMContentLoaded", async () => {
  await loadCatalog();
  cart = readCart();

  const urlParams = new URLSearchParams(window.location.search);
  const urlVip = normalizePromoCode(urlParams.get("vip") || "");
  if (urlVip && isValidVipCode(urlVip)) {
    activePromoCode = urlVip;
    localStorage.setItem("vt_promo_code", urlVip);
    setTimeout(() => showToast(`🎟️ ¡Código VIP ${urlVip} (-S/ 15.00) activado en tu carrito!`), 500);
  } else {
    const savedPromo = normalizePromoCode(localStorage.getItem("vt_promo_code") || "");
    if (savedPromo && isValidVipCode(savedPromo)) {
      activePromoCode = savedPromo;
    } else if (savedPromo) {
      localStorage.removeItem("vt_promo_code");
    }
  }

  publicReviews = readLocalReviews();
  if (devUnlocked) $("#devPortalBtn")?.classList.add("is-unlocked");

  if (CATALOG?.meta) {
    $("#tickerStockText").textContent = `${CATALOG.meta.totalUnits} UNIDADES EN STOCK CUSCO · ${CATALOG.meta.inStockModels} MODELOS ENTREGA HOY`;
    $("#heroStockUnitsText").textContent = `${CATALOG.meta.totalUnits} unidades físicas en Cusco`;
    $("#kpiTotalUnits").textContent = CATALOG.meta.totalUnits;
    $("#kpiStockModels").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabAll").textContent = CATALOG.meta.totalModels;
    $("#badgeTabStock").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabPreorder").textContent = CATALOG.meta.preorderModels;
  }

  updateVipUiBadges();
  renderPublicReviews();
  initPresenceTracker();
  syncReviewsFromCloud();

  updateHeroStage(0);
  heroTimer = setInterval(() => updateHeroStage(heroIndex + 1), 5000);
  startDispatchCountdown();
  initCyberCanvas();
  initHolidaySnow();
  renderCatalog();
  renderReadyPacks();
  initPackBuilder();
  renderCart();
  resetChat();

  const deepModel = new URLSearchParams(window.location.search).get("modelo");
  if (deepModel && PRODUCTS.some((p) => p.id === deepModel)) {
    openDetailModal(deepModel);
  }

  $("#heroDots")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-hdot]");
    if (!btn) return;
    clearInterval(heroTimer);
    updateHeroStage(Number(btn.dataset.hdot));
  });
  $("#heroCutoutImg")?.addEventListener("click", (e) => {
    if (e.target.dataset.pid) openDetailModal(e.target.dataset.pid);
  });
  $("#heroDetailBtn")?.addEventListener("click", (e) => openDetailModal(e.currentTarget.dataset.pid));
  $("#heroAddBtn")?.addEventListener("click", (e) => {
    if (addToCart(e.currentTarget.dataset.pid, 1)) openOverlay($("#cartDrawer"), "#closeCartBtn");
  });

  $$("[data-nav-tab]").forEach((el) => {
    el.addEventListener("click", () => {
      activeTab = el.dataset.navTab;
      syncFilterUI();
      renderCatalog();
    });
  });

  $$(".tab-pill").forEach((btn) =>
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      syncFilterUI();
      renderCatalog();
    })
  );
  $("#categorySelect")?.addEventListener("change", (e) => {
    activeCategory = e.target.value;
    syncFilterUI();
    renderCatalog();
  });
  $("#budgetSelect")?.addEventListener("change", (e) => {
    activeBudget = e.target.value;
    syncFilterUI();
    renderCatalog();
  });
  $("#connectorSelect")?.addEventListener("change", (e) => {
    activeConn = e.target.value;
    syncFilterUI();
    renderCatalog();
  });
  $$("#advisorGrid .advisor-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      activeAudioTag = activeAudioTag === btn.dataset.audio ? null : btn.dataset.audio;
      syncFilterUI();
      renderCatalog();
      $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
    })
  );
  $("#clearAudioFilterBtn")?.addEventListener("click", () => {
    activeAudioTag = null;
    syncFilterUI();
    renderCatalog();
  });

  $("#modeCutoutBtn")?.addEventListener("click", () => {
    globalVisualMode = "cutout";
    syncFilterUI();
    renderCatalog();
  });
  $("#modeFlyerBtn")?.addEventListener("click", () => {
    globalVisualMode = "flyer";
    syncFilterUI();
    renderCatalog();
  });
  $("#modeTiktokBtn")?.addEventListener("click", () => {
    globalVisualMode = "tiktok";
    syncFilterUI();
    renderCatalog();
  });

  $("#searchInput")?.addEventListener("input", renderCatalog);
  $("#sortSelect")?.addEventListener("change", renderCatalog);
  $("#focusSearchBtn")?.addEventListener("click", () => {
    $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => $("#searchInput")?.focus(), 200);
  });

  $("#productGrid")?.addEventListener("click", (e) => {
    const modeBtn = e.target.closest("[data-card-mode]");
    if (modeBtn) {
      e.stopPropagation();
      const p = PRODUCTS.find((x) => x.id === modeBtn.dataset.cardMode);
      const stage = modeBtn.closest(".card-stage");
      const img = stage?.querySelector("img");
      if (!p || !stage || !img) return;
      if (!stage.classList.contains("is-flyer") && !stage.classList.contains("is-tiktok")) {
        stage.classList.add("is-flyer");
        img.src = p.flyer;
        img.width = 900;
        img.height = 900;
        img.className = "card-full-img";
        modeBtn.textContent = "📱 9:16";
      } else if (stage.classList.contains("is-flyer")) {
        stage.classList.remove("is-flyer");
        stage.classList.add("is-tiktok");
        img.src = p.tiktokFlyer;
        img.width = 540;
        img.height = 960;
        img.className = "card-full-img";
        modeBtn.textContent = "🎧 3D";
      } else {
        stage.classList.remove("is-tiktok");
        img.src = p.cutout;
        img.width = p.cutoutW;
        img.height = p.cutoutH;
        img.className = "card-cutout-img";
        modeBtn.textContent = "🖼️ Flyer";
      }
      return;
    }

    const swapBtn = e.target.closest("[data-sec-swap]");
    if (swapBtn) {
      e.stopPropagation();
      const p = PRODUCTS.find((x) => x.id === swapBtn.dataset.secSwap);
      const img = swapBtn.closest(".card-stage")?.querySelector("img");
      if (p?.secCutout && img) img.src = img.src.includes("_sec.webp") ? p.cutout : p.secCutout;
      return;
    }

    const cmpBtn = e.target.closest("[data-compare]");
    if (cmpBtn) {
      e.stopPropagation();
      toggleCompare(cmpBtn.dataset.compare);
      return;
    }

    const addBtn = e.target.closest("[data-add]");
    if (addBtn) {
      if (addToCart(addBtn.dataset.add, 1)) openOverlay($("#cartDrawer"), "#closeCartBtn");
      return;
    }

    const detailEl = e.target.closest("[data-detail]");
    if (detailEl) openDetailModal(detailEl.dataset.detail);
  });

  // Cart & Modals wiring
  $("#openCartBtn")?.addEventListener("click", () => openOverlay($("#cartDrawer"), "#closeCartBtn"));
  $("#desktopFloatCartBtn")?.addEventListener("click", () => openOverlay($("#cartDrawer"), "#closeCartBtn"));
  $("#mobileCartBtn")?.addEventListener("click", () => openOverlay($("#cartDrawer"), "#closeCartBtn"));
  $("#closeCartBtn")?.addEventListener("click", closeAllOverlays);
  $("#cartBackdrop")?.addEventListener("click", closeAllOverlays);
  $("#checkoutDeliverySelect")?.addEventListener("change", renderCart);
  $("#checkoutWhatsappBtn")?.addEventListener("click", submitCartWhatsApp);

  $("#cartItemsContainer")?.addEventListener("click", (e) => {
    const qtyBtn = e.target.closest("[data-cqty]");
    if (qtyBtn) {
      changeCartQty(qtyBtn.dataset.cqty, Number(qtyBtn.dataset.delta));
      return;
    }
    const remBtn = e.target.closest("[data-crem]");
    if (remBtn) {
      delete cart[remBtn.dataset.crem];
      saveCart();
      renderCart();
    }
  });

  $("#openCompareModalBtn")?.addEventListener("click", openCompareModal);
  $("#clearCompareBtn")?.addEventListener("click", () => {
    compareIds = [];
    renderCompareBar();
    renderCatalog();
  });

  $("#openChatBtn")?.addEventListener("click", () => openOverlay($("#chatModalBackdrop"), "#chatInput"));
  $("#mobileChatBtn")?.addEventListener("click", () => openOverlay($("#chatModalBackdrop"), "#chatInput"));
  $("#resetChatBtn")?.addEventListener("click", resetChat);
  $("#chatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = $("#chatInput");
    const val = inp?.value || "";
    if (inp) inp.value = "";
    handleChatQuery(val);
  });
  $("#chatQuickChips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-qchip]");
    if (chip) handleChatQuery(chip.dataset.qchip);
  });
  $("#chatMessages")?.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-chat-add]");
    if (addBtn && addToCart(addBtn.dataset.chatAdd, 1)) {
      closeAllOverlays();
      openOverlay($("#cartDrawer"), "#closeCartBtn");
    }
  });

  $("#openNameChipBtn")?.addEventListener("click", openUserProfileModal);
  $("#cartOpenVipBtn")?.addEventListener("click", () => {
    closeAllOverlays();
    openUserProfileModal();
  });

  $("#clientPromoCodeInput")?.addEventListener("input", (e) => {
    const raw = normalizePromoCode(e.target.value);
    const fb = $("#promoCodeFeedback");
    if (!fb) return;
    if (!raw) {
      fb.className = "promo-feedback";
      fb.textContent = "";
    } else if (isValidVipCode(raw)) {
      fb.className = "promo-feedback is-ok";
      fb.textContent = `✓ ¡Código VIP válido! Descuento de -${money(VIP_DISCOUNT_AMOUNT)} listo para aplicar.`;
    } else {
      fb.className = "promo-feedback is-error";
      fb.textContent = "✕ Código no reconocido. Verifica mayúsculas y guiones.";
    }
  });

  $("#nameForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    clientName = ($("#clientNameInput")?.value || "").trim().slice(0, 60);
    const rawCode = normalizePromoCode($("#clientPromoCodeInput")?.value || "");
    const fb = $("#promoCodeFeedback");

    if (rawCode && !isValidVipCode(rawCode)) {
      if (fb) {
        fb.className = "promo-feedback is-error";
        fb.textContent = "✕ Ese código de descuento no es válido. Déjalo vacío o ingresa uno válido.";
      }
      return;
    }

    localStorage.setItem("vt_client_name", clientName);
    if (rawCode && isValidVipCode(rawCode)) {
      activePromoCode = rawCode;
      localStorage.setItem("vt_promo_code", rawCode);
    } else if (!rawCode) {
      activePromoCode = "";
      localStorage.removeItem("vt_promo_code");
    }

    updateVipUiBadges();
    renderCart();
    closeAllOverlays();
    showToast(
      activePromoCode
        ? `¡Listo, ${clientName || "cliente"}! Código VIP -S/ 15 aplicado.`
        : `¡Listo, ${clientName || "cliente"}!`
    );
  });

  $("#openReviewBtn")?.addEventListener("click", () => {
    if ($("#reviewAuthorInput") && clientName && !$("#reviewAuthorInput").value) {
      $("#reviewAuthorInput").value = clientName;
    }
    openOverlay($("#reviewModalBackdrop"), "#reviewAuthorInput");
  });

  $("#reviewForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const author = $("#reviewAuthorInput").value.trim().slice(0, 60);
    const city = $("#reviewCityInput").value.trim().slice(0, 60);
    const rating = Math.min(5, Math.max(1, Number($("#reviewRatingSelect")?.value) || 5));
    const text = $("#reviewTextInput").value.trim().slice(0, 400);
    if (!author || !text) return;

    const newReview = {
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author,
      city: city || "Cusco",
      rating,
      text,
      date: new Date().toISOString(),
      createdAt: Date.now(),
      reply: null
    };

    publicReviews.unshift(newReview);
    saveLocalReviews(publicReviews);
    renderPublicReviews();
    if (devUnlocked) renderDevCommentsManager();
    if (presenceChannel) {
      try {
        presenceChannel.postMessage({ type: "reviews_updated" });
      } catch {}
    }
    pushReviewToCloud(newReview);

    sendN8nEvent({
      tipo: "consulta_chatbot",
      idEvento: `OPINION-${Date.now()}`,
      cliente: author,
      preguntaCliente: `COMENTARIO PÚBLICO (${rating}/5)\nZona: ${city || "Cusco"}\n${text}`,
      timestamp: newReview.date
    });

    e.target.reset();
    closeAllOverlays();
    showToast("✓ ¡Gracias! Tu comentario ya es visible para todos.");
  });

  // Developer Portal (Neon Person Icon -> Password -> Console)
  $("#devPortalBtn")?.addEventListener("click", openDevPortal);

  $("#devAuthForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const pwd = ($("#devPasswordInput")?.value || "").trim();
    const errEl = $("#devAuthError");
    if (fastHash(pwd) !== DEV_PASS_HASH) {
      if (errEl) {
        errEl.style.display = "block";
        errEl.textContent = "✕ Contraseña incorrecta. Acceso denegado.";
      }
      return;
    }
    devUnlocked = true;
    devSessionKey = pwd;
    sessionStorage.setItem("vt_dev_unlocked", "1");
    sessionStorage.setItem("vt_dev_k", pwd);
    $("#devPortalBtn")?.classList.add("is-unlocked");
    closeAllOverlays();
    openDevPortal();
    showToast("🔓 Panel de Desarrollador desbloqueado");
  });

  $("#devLogoutBtn")?.addEventListener("click", () => {
    devUnlocked = false;
    devSessionKey = "";
    sessionStorage.removeItem("vt_dev_unlocked");
    sessionStorage.removeItem("vt_dev_k");
    $("#devPortalBtn")?.classList.remove("is-unlocked");
    closeAllOverlays();
    showToast("🔒 Sesión de desarrollador cerrada");
  });

  $$(".dev-tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.dataset.devTab;
      $$(".dev-tab").forEach((b) => b.classList.toggle("active", b === tabBtn));
      $("#devTabOnline")?.classList.toggle("is-active", target === "online");
      $("#devTabComments")?.classList.toggle("is-active", target === "comments");
      $("#devTabCoupons")?.classList.toggle("is-active", target === "coupons");
      if (target === "comments") renderDevCommentsManager();
      if (target === "coupons") renderDevCoupons();
    });
  });

  $("#devCommentsManagerList")?.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-reply-id]");
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.replyId;
    const replyText = (form.querySelector("input")?.value || "").trim().slice(0, 400);
    const rev = publicReviews.find((r) => r.id === id);
    if (!rev) return;

    rev.reply = replyText ? { text: replyText, date: new Date().toISOString() } : null;
    saveLocalReviews(publicReviews);
    renderPublicReviews();
    renderDevCommentsManager();
    if (presenceChannel) {
      try {
        presenceChannel.postMessage({ type: "reviews_updated" });
      } catch {}
    }
    pushReviewToCloud(rev);
    showToast(replyText ? "✓ Respuesta publicada en la tienda" : "Respuesta eliminada");
  });

  $("#devCouponsList")?.addEventListener("click", async (e) => {
    const copyBtn = e.target.closest("[data-copy-code]");
    if (copyBtn) {
      const code = copyBtn.dataset.copyCode;
      try {
        await navigator.clipboard.writeText(code);
        showToast(`📋 Código copiado: ${code}`);
      } catch {
        showToast(code);
      }
      return;
    }
    const toggleBtn = e.target.closest("[data-toggle-code]");
    if (toggleBtn) {
      const code = toggleBtn.dataset.toggleCode;
      const notes = readCouponNotes();
      if (notes[code]) delete notes[code];
      else notes[code] = new Date().toISOString();
      localStorage.setItem("vt_coupon_notes_v1", JSON.stringify(notes));
      renderDevCoupons();
    }
  });

  $("#devSaveCloudBtn")?.addEventListener("click", async () => {
    const url = ($("#devCloudUrlInput")?.value || "").trim().replace(/\/+$/, "");
    const statusEl = $("#devCloudStatus");
    if (!url || !/^https:\/\/.+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(url)) {
      if (statusEl) {
        statusEl.className = "promo-feedback is-error";
        statusEl.textContent = "✕ Ingresa una URL válida de Firebase Realtime Database (https://...firebaseio.com o ...firebasedatabase.app).";
      }
      return;
    }
    localStorage.setItem("vt_cloud_db_url", url);
    if (statusEl) {
      statusEl.className = "promo-feedback is-ok";
      statusEl.textContent = "✓ Nube conectada. Sincronizando presencia y comentarios...";
    }
    await syncReviewsFromCloud();
    updatePresenceUI();
    showToast("☁️ Sincronización en la nube activada");
  });

  $("#devClearCloudBtn")?.addEventListener("click", () => {
    localStorage.removeItem("vt_cloud_db_url");
    if ($("#devCloudUrlInput")) $("#devCloudUrlInput").value = "";
    if ($("#devCloudStatus")) {
      $("#devCloudStatus").className = "promo-feedback";
      $("#devCloudStatus").textContent = "Modo local restablecido.";
    }
    updatePresenceUI();
  });

  // Close buttons + backdrop click + Focus Trap + Escape
  [
    "#closeDetailModalBtn",
    "#closeCompareModalBtn",
    "#closeChatModalBtn",
    "#closeNameModalBtn",
    "#closeReviewModalBtn",
    "#closeDevAuthBtn",
    "#closeDevPanelBtn"
  ].forEach((sel) => {
    $(sel)?.addEventListener("click", closeAllOverlays);
  });
  $$(".overlay-backdrop").forEach((bd) => {
    bd.addEventListener("click", (e) => {
      if (e.target === bd) closeAllOverlays();
    });
  });

  document.addEventListener("keydown", (e) => {
    const active = getActiveOverlay();
    if (e.key === "Escape" && active) {
      e.preventDefault();
      closeAllOverlays();
      return;
    }
    if (e.key === "Tab" && active) {
      const focusables = Array.from(active.querySelectorAll("button,input,select,textarea,a[href]")).filter(
        (el) => !el.disabled && el.offsetParent !== null
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    if ((e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
      $("#searchInput")?.focus();
    }
  });

  // Advisor quick connector selector (Jack 3.5mm vs USB-C only)
  const jackBtn = $("#advisorJackBtn");
  const usbcBtn = $("#advisorUsbcBtn");
  const usbcHint = $("#advisorUsbcHint");
  jackBtn?.addEventListener("click", () => {
    jackBtn.classList.add("active");
    usbcBtn?.classList.remove("active");
    if (usbcHint) usbcHint.style.display = "none";
  });
  usbcBtn?.addEventListener("click", () => {
    usbcBtn.classList.add("active");
    jackBtn?.classList.remove("active");
    if (usbcHint) usbcHint.style.display = "flex";
  });
  $("#quickAddUsbcFromHint")?.addEventListener("click", () => {
    if (addToCart("26_adaptador_usbc", 1)) openOverlay($("#cartDrawer"), "#closeCartBtn");
  });
});
