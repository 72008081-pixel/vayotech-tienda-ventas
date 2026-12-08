"use strict";

const WHATSAPP_MAIN = "51933685462";
const DELIVERY_CUSCO_FEE = 3;
const MAX_PREORDER_QTY = 5;
const HERO_IDS = ["28_kz_castor_pro_2", "29_kz_axas", "10_kz_zsn_pro_2", "03_kz_edx_pro"];

let CATALOG = null;
let PRODUCTS = [];
let cart = {};
let activeTab = "all";       // "all" | "stock" | "preorder"
let activeCategory = "all";  // "all" | "iem" | "tws" | "cables" | "accesorios" | "new2026"
let activeBudget = "all";    // "all" | "0-50" | "50-90" | "90-150" | "150+"
let activeConn = "all";      // "all" | "jack35" | "usbc" | "bluetooth"
let activeAudioTag = null;
let globalVisualMode = "cutout"; // "cutout" | "flyer" | "tiktok"
let heroIndex = 0;
let heroTimer = null;
let clientName = localStorage.getItem("vt_client_name") || "";
let compareIds = [];
let chatHistory = [];
let chatDebounceTimer = null;
let lastFocusedEl = null;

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
  if ($("#drawerCount")) $("#drawerCount").textContent = totalCount;
  if ($("#mobileCartLabel")) $("#mobileCartLabel").textContent = `Carrito (${totalCount})`;

  const container = $("#cartItemsContainer");
  if (!container) return;

  if (entries.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:42px 12px; color:var(--text-muted);"><div style="font-size:34px;">🎧</div><strong style="display:block; color:#fff; margin-top:6px;">Tu carrito está vacío</strong><span style="font-size:12px;">Agrega audífonos o arma un pack para coordinar por WhatsApp.</span></div>`;
    if ($("#cartPromoAlert")) $("#cartPromoAlert").style.display = "none";
    $("#cartSubtotalText").textContent = money(0);
    $("#cartDeliveryText").textContent = money(0);
    $("#cartTotalText").textContent = money(0);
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

  if ($("#cartPromoAlert")) {
    $("#cartPromoAlert").style.display = estuchePromoApplied ? "block" : "none";
  }

  const deliveryVal = $("#checkoutDeliverySelect")?.value || "cusco:Real Plaza Cusco";
  const isCusco = deliveryVal.startsWith("cusco:") && stockItems.length > 0;
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = subtotal + deliveryFee;

  $("#cartSubtotalText").textContent = money(subtotal);
  $("#cartDeliveryText").textContent =
    stockItems.length === 0 ? "Sin envío hoy (Reserva)" : isCusco ? money(deliveryFee) : "Por coordinar";
  $("#cartTotalText").textContent = money(total);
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

  const deliveryRaw = $("#checkoutDeliverySelect")?.value || "cusco:Real Plaza Cusco";
  const isCusco = deliveryRaw.startsWith("cusco:") && hasStock;
  const deliveryLabel = deliveryRaw.split(":")[1] || deliveryRaw;
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = subtotal + deliveryFee;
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
    deliveryFee,
    deliveryPoint: deliveryLabel,
    paymentMethod: payment,
    total,
    timestamp: new Date().toISOString()
  });

  const msg = [
    "🎧 *¡HOLA VAYOTECH! QUIERO CONFIRMAR MI PEDIDO EN CUSCO:*",
    "",
    "*PRODUCTOS:*",
    ...lines,
    "",
    `📦 *Subtotal:* ${money(subtotal)}`,
    isCusco ? `🛵 *Delivery Cusco:* ${money(deliveryFee)}` : "🚚 *Envío / Entrega:* Por coordinar",
    `💰 *TOTAL ESTIMADO:* ${money(total)}`,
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

  const packs = [
    {
      title: "Pack Misio Pro",
      badge: "PRECIO JUSTO · CALIDAD",
      accent: "#00FF88",
      timed: true,
      ids: ["13_kz_edx_lite", "26_adaptador_usbc", "27_estuche_kz"],
      desc: "KZ EDX Lite + Adaptador USB-C + Estuche Rígido KZ (a S/ 10 promo). ¡Para empezar con audio real sin gastar de más!"
    },
    {
      title: "Pack Calidad-Precio",
      badge: "EL MÁS PEDIDO EN CUSCO",
      accent: "#00E5FF",
      timed: false,
      ids: ["03_kz_edx_pro", "26_adaptador_usbc", "27_estuche_kz"],
      desc: "KZ EDX Pro + Adaptador USB-C 3.5mm + Estuche Rígido KZ (a S/ 10 promo). Potencia y bajos definidos al toque."
    },
    {
      title: "Pack Rankeadas FPS",
      badge: "MODO COMPETITIVO",
      accent: "#FF0099",
      timed: true,
      ids: ["29_kz_axas", "26_adaptador_usbc", "27_estuche_kz"],
      desc: "KZ AXAS + Adaptador USB-C + Estuche Rígido KZ (a S/ 10 promo). Escucha cada paso con ventaja en Warzone o Valorant."
    },
    {
      title: "Pack Para Gente Fina",
      badge: "AUDIÓFILO PREMIUM",
      accent: "#F5FF75",
      timed: true,
      ids: ["28_kz_castor_pro_2", "24_cable_kz_silver", "27_estuche_kz"],
      desc: "KZ Castor Pro 2 Planar + Cable Plateado KZ + Estuche Rígido KZ (a S/ 10 promo). Calidad de estudio al máximo nivel."
    }
  ];

  grid.innerHTML = packs
    .map((pk, idx) => {
      const prods = pk.ids.map((id) => PRODUCTS.find((x) => x.id === id)).filter(Boolean);
      const regularSum = prods.reduce((s, p) => s + p.price, 0);
      const packTotal = prods.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
      return `
        <div class="pack-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <span style="font-size:10px; font-weight:800; color:${pk.accent}; letter-spacing:0.08em;">${pk.badge}</span>
              <span style="font-size:11px; font-weight:700; color:var(--emerald);">Ahorra ${money(regularSum - packTotal)}</span>
            </div>
            ${pk.timed ? `<div class="combo-countdown" style="margin-top:6px;">⏱ Cierra en <span class="pack-timer-val">03:59:59</span></div>` : ""}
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

  // Live 4-hour rolling combo window timer
  const startComboClock = () => {
    const windowMs = 4 * 3600 * 1000;
    const tick = () => {
      const rem = Math.max(1000, windowMs - (Date.now() % windowMs));
      const sec = Math.floor(rem / 1000);
      const h = String(Math.floor(sec / 3600)).padStart(2, "0");
      const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      $$(".pack-timer-val").forEach((el) => {
        el.textContent = `${h}:${m}:${s}`;
      });
    };
    tick();
    setInterval(tick, 1000);
  };
  startComboClock();

  $$("[data-add-pack]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pk = packs[Number(btn.dataset.addPack)];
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

  const recalc = () => {
    const items = getPackIds().map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    const total = items.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
    $("#builderTotalPrice").textContent = money(total);
    $("#builderSavingsTag").textContent = caseCheck.checked ? "Estuche promo S/ 10.00 (-S/ 2)" : "";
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
    const items = recalc();
    const total = items.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
    const cliente = clientName || "Cliente Web";
    sendN8nEvent({
      tipo: "nuevo_pedido",
      idEvento: `PACK-${Date.now()}`,
      cliente,
      telefono: "Por WhatsApp",
      items: items.map((p) => ({ name: p.name, price: p.id === "27_estuche_kz" ? 10 : p.price, qty: 1 })),
      subtotal: total,
      deliveryFee: DELIVERY_CUSCO_FEE,
      deliveryPoint: "Pack Personalizado Web",
      paymentMethod: "Por coordinar en WhatsApp",
      total: total + DELIVERY_CUSCO_FEE,
      timestamp: new Date().toISOString()
    });
    const listText = items.map((p) => `• 1x ${p.name} (${money(p.id === "27_estuche_kz" ? 10 : p.price)})`).join("\n");
    const msg = `🎛️ *¡Hola Vayotech! Armé este Pack Personalizado en la tienda web:*\n\n${listText}\n\n💰 *Total Pack:* ${money(total)}\n👤 *Cliente:* ${cliente}\n\n¿Me confirmas disponibilidad para coordinar hoy?`;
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
   BOOT & EVENT WIRING
   =========================== */
document.addEventListener("DOMContentLoaded", async () => {
  await loadCatalog();
  cart = readCart();

  if (CATALOG?.meta) {
    $("#tickerStockText").textContent = `${CATALOG.meta.totalUnits} UNIDADES EN STOCK CUSCO · ${CATALOG.meta.inStockModels} MODELOS ENTREGA HOY`;
    $("#heroStockUnitsText").textContent = `${CATALOG.meta.totalUnits} unidades físicas en Cusco`;
    $("#kpiTotalUnits").textContent = CATALOG.meta.totalUnits;
    $("#kpiStockModels").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabAll").textContent = CATALOG.meta.totalModels;
    $("#badgeTabStock").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabPreorder").textContent = CATALOG.meta.preorderModels;
  }

  if (clientName) $("#greetingChipLabel").textContent = `Hola, ${clientName}`;

  updateHeroStage(0);
  heroTimer = setInterval(() => updateHeroStage(heroIndex + 1), 5000);
  startDispatchCountdown();
  initCyberCanvas();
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

  $("#openNameChipBtn")?.addEventListener("click", () => openOverlay($("#nameModalBackdrop"), "#clientNameInput"));
  $("#nameForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    clientName = ($("#clientNameInput")?.value || "").trim().slice(0, 60);
    localStorage.setItem("vt_client_name", clientName);
    if (clientName) $("#greetingChipLabel").textContent = `Hola, ${clientName}`;
    closeAllOverlays();
    showToast(`¡Listo, ${clientName || "cliente"}!`);
  });

  $("#openReviewBtn")?.addEventListener("click", () => openOverlay($("#reviewModalBackdrop"), "#reviewAuthorInput"));
  $("#reviewForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const author = $("#reviewAuthorInput").value.trim().slice(0, 60);
    const city = $("#reviewCityInput").value.trim().slice(0, 60);
    const text = $("#reviewTextInput").value.trim().slice(0, 400);
    if (!author || !text) return;
    sendN8nEvent({
      tipo: "consulta_chatbot",
      idEvento: `OPINION-${Date.now()}`,
      cliente: author,
      preguntaCliente: `OPINIÓN PARA REVISIÓN\nZona: ${city || "Cusco"}\n${text}`,
      timestamp: new Date().toISOString()
    });
    e.target.reset();
    closeAllOverlays();
    showToast("¡Gracias! Tu opinión fue enviada para revisión.");
  });

  // Close buttons + backdrop click + Focus Trap + Escape
  ["#closeDetailModalBtn", "#closeCompareModalBtn", "#closeChatModalBtn", "#closeNameModalBtn", "#closeReviewModalBtn"].forEach((sel) => {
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
});
