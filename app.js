"use strict";

const WHATSAPP_MAIN = "51933685462";
const DELIVERY_CUSCO_FEE = 3;

const DEFAULT_REVIEWS = [
  { author: "piero c.", city: "San Jerónimo, Cusco", text: "me llegaron los edx pro al toque, los probé en warzone y los pasos se escuchan clarito gracias bro" },
  { author: "brayan m.", city: "Wanchaq, Cusco", text: "buenazo el castor con los switches para graves, pagué por plin y me lo entregaron en real plaza en media hora" },
  { author: "andrea s.", city: "UNSAAC, Cusco", text: "los edx lite para mis clases y música una maravilla por el precio, súper cómodos" },
  { author: "mateo r.", city: "Magisterio, Cusco", text: "el castor pro 2 suena brutal con el cable plateado, atención rápida de ulianov" }
];

const HERO_IDS = ["28_kz_castor_pro_2", "29_kz_axas", "10_kz_zsn_pro_2", "03_kz_edx_pro"];

let CATALOG = null;
let PRODUCTS = [];
let cart = {};
let activeTab = "all"; // "all" | "stock" | "preorder"
let activeCategory = "all";
let activeAudioTag = null;
let globalVisualMode = "cutout"; // "cutout" | "flyer"
let heroIndex = 0;
let heroInterval = null;
let clientName = localStorage.getItem("vt_client_name") || "";
let toastMuted = localStorage.getItem("vt_toast_muted") === "1";
let compareIds = [];
let chatHistory = [];
let chatDebounceTimer = null;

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

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const money = (n) => `S/ ${Number(n).toFixed(2)}`;

function hexToRgb(hex) {
  const h = (hex || "#00d4ff").replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 212;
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

function showActionToast(msg) {
  const el = $("#actionToast");
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = "1";
  clearTimeout(showActionToast._t);
  showActionToast._t = setTimeout(() => {
    el.style.opacity = "0";
  }, 2600);
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

/* ===========================
   CATALOG LOADING
   =========================== */
async function loadCatalog() {
  try {
    const res = await fetch("data/catalog.json?v=2026", { cache: "no-store" });
    if (res.ok) {
      CATALOG = await res.json();
    }
  } catch (_) {
    // Fallback to bundled window.VAYOTECH_CATALOG
  }
  if (!CATALOG && window.VAYOTECH_CATALOG) {
    CATALOG = window.VAYOTECH_CATALOG;
  }
  if (!CATALOG || !Array.isArray(CATALOG.products)) {
    throw new Error("No se pudo cargar data/catalog.json");
  }
  PRODUCTS = CATALOG.products;
}

/* ===========================
   CART PERSISTENCE & PROMO
   =========================== */
function readCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("vt_cyber_cart_v1") || "{}");
    const clean = {};
    for (const [id, qty] of Object.entries(raw)) {
      const p = PRODUCTS.find((x) => x.id === id);
      if (!p || !Number.isInteger(qty) || qty <= 0) continue;
      clean[id] = p.stock > 0 ? Math.min(qty, p.stock) : qty;
    }
    return clean;
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem("vt_cyber_cart_v1", JSON.stringify(cart));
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
  if (!p) return;
  const current = cart[id] || 0;
  if (p.stock > 0 && current + qtyToAdd > p.stock) {
    cart[id] = p.stock;
    showActionToast(`Stock máximo en Cusco (${p.stock} uds) alcanzado para ${p.name}`);
  } else {
    cart[id] = current + qtyToAdd;
    showActionToast(`✓ ${p.name} agregado al carrito`);
  }
  saveCart();
  renderCart();
}

function changeCartQty(id, delta) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  const next = (cart[id] || 0) + delta;
  if (next <= 0) {
    delete cart[id];
  } else if (p.stock > 0 && next > p.stock) {
    cart[id] = p.stock;
    showActionToast(`Máximo ${p.stock} unidades disponibles en Cusco.`);
  } else {
    cart[id] = next;
  }
  saveCart();
  renderCart();
}

function openCart() {
  $("#cartBackdrop")?.classList.remove("hidden");
  $("#cartDrawer")?.classList.add("drawer-open");
}

function closeCart() {
  $("#cartBackdrop")?.classList.add("hidden");
  $("#cartDrawer")?.classList.remove("drawer-open");
}

function renderCart() {
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  const totalCount = entries.reduce((sum, [, q]) => sum + q, 0);
  const badge = $("#cartCountBadge");
  const drawerCount = $("#drawerCount");
  if (badge) badge.textContent = totalCount;
  if (drawerCount) drawerCount.textContent = totalCount;

  const container = $("#cartItemsContainer");
  if (!container) return;

  if (entries.length === 0) {
    container.innerHTML = `
      <div class="text-center py-12 text-slate-400">
        <div class="text-4xl mb-2">🎧</div>
        <p class="text-sm font-semibold text-white">Tu carrito está vacío</p>
        <p class="text-xs text-slate-500 mt-1">Agrega tus audífonos KZ o arma un pack para coordinar por WhatsApp.</p>
      </div>
    `;
    $("#cartPromoAlert")?.classList.add("hidden");
    $("#cartSubtotalText").textContent = money(0);
    $("#cartDeliveryText").textContent = money(0);
    $("#cartTotalText").textContent = money(0);
    return;
  }

  let subtotal = 0;
  let estuchePromoApplied = false;

  container.innerHTML = entries
    .map(([id, qty]) => {
      const p = PRODUCTS.find((x) => x.id === id);
      if (!p) return "";
      const unitPrice = getEffectiveUnitPrice(p);
      if (p.id === "27_estuche_kz" && unitPrice < p.price) {
        estuchePromoApplied = true;
      }
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      const isPreorder = p.stock <= 0;

      return `
        <div class="bg-slate-900/90 border border-white/10 rounded-xl p-3 flex items-center gap-3">
          <img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="w-12 h-12 object-contain bg-slate-950 rounded-lg p-1 flex-shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5">
              <h4 class="text-xs font-bold text-white truncate">${escapeHtml(p.name)}</h4>
              ${isPreorder ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">Pedido</span>` : ""}
            </div>
            <div class="text-[11px] text-cyan-300 font-semibold">
              ${money(unitPrice)} c/u
              ${unitPrice < p.price ? `<span class="line-through text-slate-500 ml-1">${money(p.price)}</span>` : ""}
            </div>
            <div class="flex items-center gap-2 mt-1.5">
              <button type="button" data-cqty="${id}" data-delta="-1" class="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">-</button>
              <span class="text-xs font-bold text-white w-4 text-center">${qty}</span>
              <button type="button" data-cqty="${id}" data-delta="1" class="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">+</button>
              <button type="button" data-crem="${id}" class="text-[10px] text-rose-400 hover:text-rose-300 ml-2">Quitar</button>
            </div>
          </div>
          <div class="text-right font-cyber font-bold text-xs text-white">${money(lineTotal)}</div>
        </div>
      `;
    })
    .join("");

  const promoEl = $("#cartPromoAlert");
  if (promoEl) promoEl.classList.toggle("hidden", !estuchePromoApplied);

  const deliveryVal = $("#checkoutDeliverySelect")?.value || "cusco:Real Plaza Cusco";
  const isCusco = deliveryVal.startsWith("cusco:");
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = subtotal + deliveryFee;

  $("#cartSubtotalText").textContent = money(subtotal);
  $("#cartDeliveryText").textContent = isCusco ? money(deliveryFee) : "Por coordinar";
  $("#cartTotalText").textContent = money(total);
}

function submitCartWhatsApp() {
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  if (entries.length === 0) {
    showActionToast("Agrega al menos un producto al carrito primero.");
    return;
  }

  let subtotal = 0;
  const lines = entries.map(([id, qty]) => {
    const p = PRODUCTS.find((x) => x.id === id);
    const unit = getEffectiveUnitPrice(p);
    const line = unit * qty;
    subtotal += line;
    const tag = p.stock <= 0 ? " [Bajo Pedido]" : "";
    return `• ${qty}x ${p.name}${tag} (${money(unit)} c/u) = ${money(line)}`;
  });

  const deliveryRaw = $("#checkoutDeliverySelect")?.value || "cusco:Real Plaza Cusco";
  const isCusco = deliveryRaw.startsWith("cusco:");
  const deliveryLabel = deliveryRaw.split(":")[1] || deliveryRaw;
  const deliveryFee = isCusco ? DELIVERY_CUSCO_FEE : 0;
  const total = subtotal + deliveryFee;
  const payment = $("#checkoutPaymentSelect")?.value || "Yape (933 685 462)";
  const name = ($("#checkoutNameInput")?.value || clientName || "").trim() || "Cliente Web";
  const telefono = ($("#checkoutPhoneInput")?.value || "").trim() || "No indicado";
  const idEvento = `PED-${Date.now()}`;

  const orderItems = entries.map(([id, qty]) => {
    const p = PRODUCTS.find((x) => x.id === id);
    const unit = getEffectiveUnitPrice(p);
    return { name: p.name, price: unit, qty };
  });

  sendN8nEvent({
    tipo: "nuevo_pedido",
    idEvento,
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
    `🎧 *¡HOLA ULIANOV! QUIERO CONFIRMAR MI PEDIDO VAYOTECH CUSCO:*`,
    ``,
    `*PRODUCTOS:*`,
    ...lines,
    ``,
    `📦 *Subtotal:* ${money(subtotal)}`,
    isCusco ? `🛵 *Delivery Cusco:* ${money(deliveryFee)}` : `🚚 *Envío Nacional:* Por coordinar (Shalom/Olva)`,
    `💰 *TOTAL ESTIMADO:* ${money(total)}`,
    ``,
    `👤 *Cliente:* ${name}`,
    `📍 *Entrega:* ${deliveryLabel}`,
    `💳 *Pago:* ${payment}`,
    ``,
    `¿Me confirmas disponibilidad para coordinar la entrega? ¡Gracias!`
  ].join("\n");

  window.open(`https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
}

/* ===========================
   HERO SHOWCASE & COUNTDOWN
   =========================== */
function updateHeroStage(idx) {
  const heroList = HERO_IDS.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  if (heroList.length === 0) return;
  heroIndex = ((idx % heroList.length) + heroList.length) % heroList.length;
  const p = heroList[heroIndex];

  const shell = $("#heroStageCard");
  if (shell) shell.style.setProperty("--hero-accent-rgb", hexToRgb(p.accent));

  const img = $("#heroCutoutImg");
  if (img) {
    img.src = p.cutout;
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
          `<button type="button" data-hdot="${i}" aria-label="${escapeHtml(item.name)}" class="h-2 rounded-full transition-all ${
            i === heroIndex ? "w-6 bg-cyan-400" : "w-2 bg-white/25 hover:bg-white/50"
          }"></button>`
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
    const el = $("#dispatchCountdown");
    if (el) el.textContent = `${h}:${m}:${s}`;
  };
  tick();
  setInterval(tick, 1000);
}

/* ===========================
   CATALOG RENDERING & 3D TILT
   =========================== */
function getFilteredProducts() {
  const query = ($("#searchInput")?.value || "").trim().toLowerCase();
  const sortVal = $("#sortSelect")?.value || "featured";

  const list = PRODUCTS.filter((p) => {
    if (activeTab === "stock" && p.stock <= 0) return false;
    if (activeTab === "preorder" && p.stock > 0) return false;

    if (activeCategory === "new2026" && !p.isNew2026) return false;
    if (activeCategory !== "all" && activeCategory !== "new2026" && p.storeCategory !== activeCategory) {
      return false;
    }

    if (activeAudioTag && !(p.audioTags || []).includes(activeAudioTag)) {
      return false;
    }

    if (query) {
      const hay = `${p.name} ${p.editionTag} ${p.categoryLabel} ${p.description} ${(p.specs || []).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (sortVal === "low") {
    list.sort((a, b) => a.price - b.price);
  } else if (sortVal === "high") {
    list.sort((a, b) => b.price - a.price);
  } else if (sortVal === "stock") {
    list.sort((a, b) => b.stock - a.stock || a.index - b.index);
  } else {
    // Featured: stock > 0 first, New 2026 boosted, then index
    list.sort((a, b) => {
      const aStock = a.stock > 0 ? 1 : 0;
      const bStock = b.stock > 0 ? 1 : 0;
      if (aStock !== bStock) return bStock - aStock;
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

  const counter = $("#resultsCounter");
  if (counter) {
    counter.textContent = `Mostrando ${items.length} de ${PRODUCTS.length} modelos KZ`;
  }

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-14 bg-slate-900/60 border border-white/10 rounded-3xl">
        <div class="text-4xl mb-2">🔍</div>
        <h3 class="font-cyber font-bold text-xl text-white">No encontramos modelos con ese filtro</h3>
        <p class="text-xs text-slate-400 mt-1 mb-4">Prueba limpiando tu búsqueda o seleccionando "Todos".</p>
        <button id="resetCatalogFiltersBtn" type="button" class="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-hud font-bold text-xs uppercase tracking-wider">Restablecer Filtros</button>
      </div>
    `;
    $("#resetCatalogFiltersBtn")?.addEventListener("click", () => {
      $("#searchInput").value = "";
      activeTab = "all";
      activeCategory = "all";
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
      const isFlyer = globalVisualMode === "flyer";
      const mainImg = isFlyer ? p.flyer : p.cutout;

      let stockBadgeHtml = "";
      if (p.stock === 1) {
        stockBadgeHtml = `<span class="px-2.5 py-1 rounded-md bg-rose-600/90 text-white text-[10px] font-hud font-bold uppercase tracking-wider shadow">⚡ ¡Última ud!</span>`;
      } else if (p.stock > 1) {
        stockBadgeHtml = `<span class="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-[10px] font-hud font-bold uppercase tracking-wider">● ${p.stock} en Cusco</span>`;
      } else {
        stockBadgeHtml = `<span class="px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-hud font-bold uppercase tracking-wider">📦 Bajo Pedido</span>`;
      }

      const swatches = (p.colors || [])
        .slice(0, 3)
        .map(
          (c) =>
            `<span class="inline-flex items-center gap-1 text-[10px] text-slate-300 bg-slate-950/80 border border-white/10 px-2 py-0.5 rounded-full">
              <span class="w-2 h-2 rounded-full" style="background:${escapeHtml(c.hex)}"></span>
              ${escapeHtml(c.name)}
            </span>`
        )
        .join("");

      return `
        <article class="cyber-card flex flex-col justify-between" data-card-id="${p.id}" style="--card-accent-rgb:${accentRgb}">
          <div>
            <div class="card-visual-stage ${isFlyer ? "is-flyer-mode" : ""} flex items-center justify-center p-4 cursor-pointer" data-detail="${p.id}">
              <img src="${mainImg}" alt="${escapeHtml(p.name)}" loading="lazy" class="${isFlyer ? "flyer-img w-full h-full object-cover" : "cutout-img max-h-[84%] max-w-[86%] object-contain"}" />

              <div class="absolute top-3 left-3 z-10 flex flex-col gap-1">
                ${p.isNew2026 && !isFlyer ? `<span class="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-hud font-bold uppercase tracking-wider w-fit">✨ NUEVO 2026</span>` : ""}
                ${!isFlyer ? stockBadgeHtml : ""}
              </div>

              <button type="button" data-card-toggle="${p.id}" title="Cambiar entre Vista 3D y Flyer" class="absolute top-3 right-3 z-10 px-2 py-1 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-[10px] font-hud font-bold text-slate-200 transition">
                ${isFlyer ? "🎧 3D" : "🖼️ Flyer"}
              </button>

              ${p.secCutout && !isFlyer ? `
                <button type="button" data-sec-swap="${p.id}" title="Ver otra variante" class="absolute bottom-3 right-3 z-10 px-2 py-1 rounded-lg bg-slate-950/85 hover:bg-cyan-500/20 border border-cyan-400/35 text-[10px] font-hud font-bold text-cyan-300 transition">
                  ⇄ Variante
                </button>
              ` : ""}
            </div>

            <div class="p-4 space-y-2.5 relative z-10">
              <div class="text-[10px] font-hud font-bold uppercase tracking-widest" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</div>
              <h3 class="font-cyber font-bold text-lg text-white leading-tight cursor-pointer hover:text-cyan-300 transition" data-detail="${p.id}">${escapeHtml(p.name)}</h3>
              <p class="text-xs text-slate-400 line-clamp-2 leading-relaxed">${escapeHtml(p.description)}</p>
              ${swatches ? `<div class="flex flex-wrap gap-1.5 pt-0.5">${swatches}</div>` : ""}
              ${p.promoNote ? `<div class="text-[10px] font-semibold text-amber-300">🎁 ${escapeHtml(p.promoNote)}</div>` : ""}
            </div>
          </div>

          <div class="px-4 pb-4 pt-3 border-t border-white/10 relative z-10 flex items-center justify-between gap-2">
            <div>
              <span class="text-[10px] font-hud uppercase tracking-wider text-slate-500 block">Precio</span>
              <span class="font-cyber font-extrabold text-xl text-white">${p.priceDisplay}</span>
            </div>

            <div class="flex items-center gap-1.5">
              <button type="button" data-compare="${p.id}" title="Comparar hasta 3 modelos" class="h-9 px-2.5 rounded-xl border text-xs font-hud font-bold transition ${compareIds.includes(p.id) ? "bg-amber-400 text-slate-950 border-transparent" : "bg-slate-900 hover:bg-slate-800 border-white/15 text-slate-300"}">
                ⚖️
              </button>
              <button type="button" data-detail="${p.id}" class="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-hud font-bold text-slate-200 transition">
                Ficha
              </button>
              ${inStock
                ? `<button type="button" data-add="${p.id}" class="h-9 px-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-hud font-bold transition">+ Carrito</button>`
                : `<button type="button" data-add="${p.id}" class="h-9 px-3 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 text-xs font-hud font-bold transition">Reservar</button>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  attachCardTilt();
}

function attachCardTilt() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  $$(".cyber-card").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
      const rx = ((y / rect.height) - 0.5) * -5;
      const ry = ((x / rect.width) - 0.5) * 5;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  });
}

function syncFilterUI() {
  $$(".tab-pill").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
  $$("#categoryChips .chip-btn").forEach((b) => b.classList.toggle("active", b.dataset.cat === activeCategory));
  $$("#advisorGrid .advisor-pill").forEach((b) => b.classList.toggle("active", b.dataset.audio === activeAudioTag));
  $("#clearAudioFilterBtn")?.classList.toggle("hidden", !activeAudioTag);

  const cutBtn = $("#modeCutoutBtn");
  const flyBtn = $("#modeFlyerBtn");
  if (cutBtn && flyBtn) {
    if (globalVisualMode === "cutout") {
      cutBtn.className = "px-3.5 py-2 rounded-lg text-xs font-hud font-bold uppercase tracking-wider bg-cyan-400 text-slate-950 transition";
      flyBtn.className = "px-3.5 py-2 rounded-lg text-xs font-hud font-bold uppercase tracking-wider text-slate-300 hover:text-white transition";
    } else {
      flyBtn.className = "px-3.5 py-2 rounded-lg text-xs font-hud font-bold uppercase tracking-wider bg-cyan-400 text-slate-950 transition";
      cutBtn.className = "px-3.5 py-2 rounded-lg text-xs font-hud font-bold uppercase tracking-wider text-slate-300 hover:text-white transition";
    }
  }
}

/* ===========================
   DETAIL & FLYER LIGHTBOX MODAL
   =========================== */
function openDetailModal(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  const body = $("#detailModalBody");
  if (!body) return;

  const thumbs = [
    { label: "🎧 Vista 3D", src: p.cutout, isFlyer: false },
    ...(p.secCutout ? [{ label: "⇄ Variante 2", src: p.secCutout, isFlyer: false }] : []),
    { label: "🖼️ Flyer Cyberpunk", src: p.flyer, isFlyer: true }
  ];

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      <div class="md:col-span-6 space-y-3">
        <div class="aspect-square rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-center overflow-hidden p-4" style="background: radial-gradient(circle at 50% 50%, rgba(${hexToRgb(p.accent)}, 0.2), #05070b 75%)">
          <img id="modalMainImg" src="${p.cutout}" alt="${escapeHtml(p.name)}" class="max-h-full max-w-full object-contain" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-2">
            ${thumbs
              .map(
                (t, idx) =>
                  `<button type="button" data-mthumb="${t.src}" class="px-3 py-1.5 rounded-lg text-xs font-hud font-bold border ${
                    idx === 0 ? "bg-cyan-400 text-slate-950 border-transparent" : "bg-slate-900 text-slate-200 border-white/15 hover:border-cyan-400"
                  } transition">${t.label}</button>`
              )
              .join("")}
          </div>
          <a href="${p.flyer}" download="${p.id}_cyberpunk.webp" class="text-[11px] font-hud font-bold text-amber-300 hover:text-amber-200 underline">⬇ Descargar Flyer</a>
        </div>
      </div>

      <div class="md:col-span-6 space-y-4">
        <div>
          <span class="font-hud text-xs font-bold uppercase tracking-widest" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</span>
          <h2 class="font-cyber font-extrabold text-3xl text-white uppercase mt-1">${escapeHtml(p.name)}</h2>
          <p class="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">${escapeHtml(p.description)}</p>
        </div>

        <div class="flex items-baseline justify-between bg-slate-900/80 border border-white/10 rounded-xl p-3.5">
          <div>
            <span class="text-[10px] font-hud uppercase tracking-wider text-slate-400 block">Precio Oficial</span>
            <span class="font-cyber font-extrabold text-3xl text-amber-300">${p.priceDisplay}</span>
          </div>
          <span class="font-hud text-xs font-bold px-3 py-1 rounded-lg ${
            p.stock > 0 ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40" : "bg-amber-500/15 text-amber-300 border border-amber-400/40"
          }">
            ${p.stock > 0 ? `● ${p.stock} disponibles en Cusco` : "📦 Disponible bajo pedido"}
          </span>
        </div>

        <ul class="space-y-1.5">
          ${(p.specs || []).map((s) => `<li class="text-xs text-slate-200 flex items-center gap-2"><span class="text-cyan-400">▸</span> ${escapeHtml(s)}</li>`).join("")}
        </ul>

        ${p.includes ? `<div class="text-xs text-slate-400 bg-slate-900/60 border border-white/5 rounded-xl p-3">${escapeHtml(p.includes)}</div>` : ""}

        <div class="flex flex-wrap gap-2.5 pt-1">
          <button type="button" id="modalAddBtn" data-pid="${p.id}" class="flex-1 h-11 px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-hud font-bold text-xs sm:text-sm uppercase tracking-wider transition">
            ${p.stock > 0 ? "+ Añadir al Carrito" : "+ Añadir a Reserva"}
          </button>
          <a href="https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(`Hola Ulianov, me interesa el modelo ${p.name} (${p.priceDisplay}). ¿Me das más detalles?`)}" target="_blank" rel="noopener" class="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-hud font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center gap-1.5 transition">
            WhatsApp
          </a>
        </div>
      </div>
    </div>
  `;

  $$("[data-mthumb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("#modalMainImg").src = btn.dataset.mthumb;
      $$("[data-mthumb]").forEach((b) => {
        b.className = "px-3 py-1.5 rounded-lg text-xs font-hud font-bold border bg-slate-900 text-slate-200 border-white/15 hover:border-cyan-400 transition";
      });
      btn.className = "px-3 py-1.5 rounded-lg text-xs font-hud font-bold border bg-cyan-400 text-slate-950 border-transparent transition";
    });
  });

  $("#modalAddBtn")?.addEventListener("click", () => {
    addToCart(p.id, 1);
    closeDetailModal();
    openCart();
  });

  const bd = $("#detailModalBackdrop");
  bd?.classList.remove("hidden");
  bd?.classList.add("flex");
}

function closeDetailModal() {
  const bd = $("#detailModalBackdrop");
  bd?.classList.add("hidden");
  bd?.classList.remove("flex");
}

/* ===========================
   READY PACKS & CUSTOM BUILDER
   =========================== */
function renderReadyPacks() {
  const grid = $("#readyPacksGrid");
  if (!grid) return;

  const packs = [
    {
      title: "Pack Gaming FPS Pro",
      badge: "ESPORTS 2026",
      accent: "#00D4FF",
      ids: ["29_kz_axas", "26_adaptador_usbc", "27_estuche_kz"],
      desc: "KZ AXAS (1 ud) + Adaptador USB-C + Estuche Rígido KZ con promo de S/ 10.00."
    },
    {
      title: "Pack Audiófilo Planar 2026",
      badge: "TOP CALIDAD",
      accent: "#E5B85C",
      ids: ["28_kz_castor_pro_2", "24_cable_kz_silver", "27_estuche_kz"],
      desc: "KZ Castor Pro 2 + Cable Plateado KZ + Estuche Rígido KZ a S/ 10.00."
    },
    {
      title: "Pack Gamer Best-Seller",
      badge: "CALIDAD / PRECIO",
      accent: "#00F5A0",
      ids: ["03_kz_edx_pro", "26_adaptador_usbc", "27_estuche_kz"],
      desc: "KZ EDX Pro + Adaptador USB-C 3.5mm + Estuche Rígido KZ a S/ 10.00."
    }
  ];

  grid.innerHTML = packs
    .map((pk, idx) => {
      const prods = pk.ids.map((id) => PRODUCTS.find((x) => x.id === id)).filter(Boolean);
      const regularSum = prods.reduce((s, p) => s + p.price, 0);
      const packTotal = prods.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
      return `
        <div class="bg-slate-900/80 border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2 mb-3">
              <span class="text-[10px] font-hud font-bold uppercase tracking-widest px-2.5 py-1 rounded bg-white/10" style="color:${pk.accent}">${pk.badge}</span>
              <span class="text-[11px] font-bold text-emerald-400">Ahorra ${money(regularSum - packTotal)}</span>
            </div>
            <div class="flex items-center gap-2 mb-3">
              ${prods.map((p) => `<img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="w-14 h-14 object-contain bg-slate-950 rounded-xl p-1.5 border border-white/5" />`).join("")}
            </div>
            <h3 class="font-cyber font-bold text-xl text-white">${pk.title}</h3>
            <p class="text-xs text-slate-400 mt-1 mb-4">${pk.desc}</p>
          </div>
          <div class="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <div>
              <span class="text-[11px] text-slate-500 line-through block">${money(regularSum)}</span>
              <span class="font-cyber font-extrabold text-2xl text-amber-300">${money(packTotal)}</span>
            </div>
            <button type="button" data-add-pack="${idx}" class="h-10 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-hud font-bold text-xs uppercase tracking-wider transition">
              + Añadir Pack
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  $$("[data-add-pack]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pk = packs[Number(btn.dataset.addPack)];
      pk.ids.forEach((id) => addToCart(id, 1));
      openCart();
    });
  });
}

function initPackBuilder() {
  const iemSel = $("#builderIemSelect");
  const upgSel = $("#builderUpgradeSelect");
  const caseCheck = $("#builderCaseCheck");
  if (!iemSel || !upgSel || !caseCheck) return;

  const inStockIems = PRODUCTS.filter((p) => p.stock > 0 && p.storeCategory === "iem");
  const upgrades = PRODUCTS.filter((p) => p.stock > 0 && (p.storeCategory === "cables" || p.id === "26_adaptador_usbc"));

  iemSel.innerHTML = inStockIems
    .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.priceDisplay} (${p.stock} disp.)</option>`)
    .join("");

  upgSel.innerHTML =
    `<option value="">Ninguno (Solo audífono)</option>` +
    upgrades.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.priceDisplay}</option>`).join("");

  const recalc = () => {
    const selectedIds = [iemSel.value];
    if (upgSel.value) selectedIds.push(upgSel.value);
    if (caseCheck.checked) selectedIds.push("27_estuche_kz");

    const items = selectedIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    const total = items.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
    $("#builderTotalPrice").textContent = money(total);
    $("#builderSavingsTag").textContent = caseCheck.checked ? "Incluye Estuche Promo S/ 10.00 (-S/ 2)" : "";
    $("#builderPreviewThumbs").innerHTML = items
      .map((p) => `<img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="w-10 h-10 object-contain rounded-full bg-slate-900 border border-white/20 p-1" />`)
      .join("");
    return items;
  };

  iemSel.addEventListener("change", recalc);
  upgSel.addEventListener("change", recalc);
  caseCheck.addEventListener("change", recalc);
  recalc();

  $("#builderAddCartBtn")?.addEventListener("click", () => {
    const items = recalc();
    items.forEach((p) => addToCart(p.id, 1));
    openCart();
  });

  $("#builderWhatsappBtn")?.addEventListener("click", () => {
    const items = recalc();
    const total = items.reduce((s, p) => s + (p.id === "27_estuche_kz" ? 10 : p.price), 0);
    const listText = items.map((p) => `• 1x ${p.name} (${money(p.id === "27_estuche_kz" ? 10 : p.price)})`).join("\n");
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
    const msg = `🎛️ *¡Hola Ulianov! Armé este Pack Personalizado en la tienda web Vayotech:*\n\n${listText}\n\n💰 *Total Pack:* ${money(total)}\n👤 *Cliente:* ${cliente}\n\n¿Me confirmas stock para coordinar hoy?`;
    window.open(`https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  });
}

/* ===========================
   REVIEWS & ADMIN EXPORTER
   =========================== */
function renderReviews() {
  const grid = $("#reviewsGrid");
  if (!grid) return;
  let extra = [];
  try {
    extra = JSON.parse(localStorage.getItem("vt_user_reviews") || "[]");
  } catch {}
  const all = [...extra, ...DEFAULT_REVIEWS].slice(0, 4);
  grid.innerHTML = all
    .map(
      (r) => `
      <div class="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
        <div class="flex items-center justify-between mb-2">
          <strong class="text-xs sm:text-sm text-white">${escapeHtml(r.author)}</strong>
          <span class="text-xs text-amber-400">★★★★★</span>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">"${escapeHtml(r.text)}"</p>
        <span class="text-[10px] text-cyan-300 mt-2 block">${escapeHtml(r.city)}</span>
      </div>
    `
    )
    .join("");
}

function openAdminModal() {
  const wrap = $("#adminTableWrap");
  if (!wrap) return;
  wrap.innerHTML = PRODUCTS.map(
    (p) => `
    <div class="grid grid-cols-12 gap-2 items-center bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-xs">
      <div class="col-span-6 truncate font-semibold text-white">${escapeHtml(p.name)}</div>
      <div class="col-span-3 flex items-center gap-1">
        <span class="text-slate-400">S/</span>
        <input type="number" step="1" min="1" data-adm-price="${p.id}" value="${p.price}" class="w-full h-8 px-2 rounded bg-slate-950 border border-white/15 text-white" />
      </div>
      <div class="col-span-3 flex items-center gap-1">
        <span class="text-slate-400">Stk:</span>
        <input type="number" step="1" min="0" data-adm-stock="${p.id}" value="${p.stock}" class="w-full h-8 px-2 rounded bg-slate-950 border border-white/15 text-white" />
      </div>
    </div>
  `
  ).join("");

  const bd = $("#adminModalBackdrop");
  bd?.classList.remove("hidden");
  bd?.classList.add("flex");
}

function buildInventoryExportJson() {
  const items = {};
  for (const p of PRODUCTS) {
    const priceInput = document.querySelector(`[data-adm-price="${p.id}"]`);
    const stockInput = document.querySelector(`[data-adm-stock="${p.id}"]`);
    items[p.id] = {
      price: Number(priceInput ? priceInput.value : p.price),
      stock: Number(stockInput ? stockInput.value : p.stock),
      accent: p.accent,
      audioTags: p.audioTags || [],
      isNew2026: Boolean(p.isNew2026),
      ...(p.promoPriceWithIem ? { promoPriceWithIem: p.promoPriceWithIem } : {}),
      ...(p.promoNote ? { promoNote: p.promoNote } : {})
    };
  }
  return JSON.stringify(
    {
      updatedAt: new Date().toISOString().slice(0, 10),
      currency: "PEN",
      deliveryCusco: DELIVERY_CUSCO_FEE,
      items
    },
    null,
    2
  );
}

/* ===========================
   THREE.JS & GSAP MOTION
   =========================== */
function initThreeHero() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = $("#heroCanvas");
  if (!canvas || !window.THREE) return;

  try {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / (canvas.clientHeight || 1), 1, 1000);
    camera.position.set(0, 35, 130);

    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = ((i % 28) - 14) * 14;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = (Math.floor(i / 28) - 7) * 14;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0x00d4ff, size: 2.1, transparent: true, opacity: 0.55 });
    const points = new THREE.Points(geom, mat);
    scene.add(points);

    const resize = () => {
      const w = canvas.parentElement?.clientWidth || window.innerWidth;
      const h = canvas.parentElement?.clientHeight || 560;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    let active = true;
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((entries) => {
        active = entries[0]?.isIntersecting ?? true;
      });
      obs.observe(canvas);
    }

    let t = 0;
    const animate = () => {
      requestAnimationFrame(animate);
      if (!active) return;
      t += 0.025;
      const arr = geom.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const x = arr[i * 3];
        const z = arr[i * 3 + 2];
        arr[i * 3 + 1] = Math.sin(x * 0.05 + t) * 6 + Math.cos(z * 0.06 + t) * 6;
      }
      geom.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
    };
    animate();
  } catch {
    // Graceful no-WebGL fallback
  }
}

function initGsapAnimations() {
  if (!window.gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    gsap.from(".hero-stagger", {
      y: 22,
      opacity: 0,
      duration: 0.65,
      stagger: 0.12,
      ease: "power2.out",
      clearProps: "transform,opacity"
    });
  } catch {}
}

/* ===========================
   3-MODEL COMPARATOR
   =========================== */
function toggleCompare(id) {
  if (compareIds.includes(id)) {
    compareIds = compareIds.filter((x) => x !== id);
  } else {
    if (compareIds.length >= 3) {
      showActionToast("Máximo 3 modelos para comparar a la vez.");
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
  const countEl = $("#compareCountText");
  if (!bar || !thumbs || !countEl) return;
  if (compareIds.length === 0) {
    bar.classList.add("hidden");
    bar.classList.remove("flex");
    return;
  }
  bar.classList.remove("hidden");
  bar.classList.add("flex");
  countEl.textContent = compareIds.length;
  thumbs.innerHTML = compareIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter(Boolean)
    .map(
      (p) =>
        `<div class="flex items-center gap-1.5 bg-slate-900 border border-white/15 rounded-lg px-2 py-1">
          <img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="w-6 h-6 object-contain" />
          <span class="text-[11px] font-bold text-white hidden sm:inline">${escapeHtml(p.name)}</span>
        </div>`
    )
    .join("");
}

function openCompareModal() {
  const body = $("#compareTableBody");
  if (!body) return;
  const list = compareIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  if (list.length === 0) return;

  body.innerHTML = list
    .map(
      (p) => `
      <div class="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="h-36 flex items-center justify-center bg-slate-950 rounded-xl p-3 mb-3">
            <img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="max-h-full max-w-full object-contain" />
          </div>
          <div class="text-[10px] font-hud uppercase tracking-widest" style="color:${escapeHtml(p.accent)}">${escapeHtml(p.categoryLabel)}</div>
          <h4 class="font-cyber font-bold text-lg text-white">${escapeHtml(p.name)}</h4>
          <div class="flex items-center justify-between mt-1.5 pb-2 border-b border-white/10">
            <span class="font-cyber font-extrabold text-2xl text-amber-300">${p.priceDisplay}</span>
            <span class="text-[11px] font-bold ${p.stock > 0 ? "text-emerald-300" : "text-amber-300"}">${p.stock > 0 ? `${p.stock} en Cusco` : "Bajo Pedido"}</span>
          </div>
          <ul class="space-y-1 mt-2.5 text-xs text-slate-300">
            ${(p.specs || []).map((s) => `<li>▸ ${escapeHtml(s)}</li>`).join("")}
          </ul>
          <p class="text-[11px] text-slate-400 mt-2">${escapeHtml(p.includes)}</p>
        </div>
        <button type="button" data-cmp-add="${p.id}" class="w-full h-10 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-hud font-bold text-xs uppercase tracking-wider">
          + Añadir al Carrito
        </button>
      </div>
    `
    )
    .join("");

  $$("[data-cmp-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      addToCart(btn.dataset.cmpAdd, 1);
      $("#compareModalBackdrop")?.classList.add("hidden");
      $("#compareModalBackdrop")?.classList.remove("flex");
      openCart();
    });
  });

  $("#compareModalBackdrop")?.classList.remove("hidden");
  $("#compareModalBackdrop")?.classList.add("flex");
}

/* ===========================
   KOALA AI CONVERSATIONAL ADVISOR
   =========================== */
function appendChatBubble(text, isUser = false, recs = [], addonNote = "") {
  const area = $("#chatMessages");
  if (!area) return;
  const row = document.createElement("div");
  row.className = isUser ? "flex justify-end" : "flex justify-start";

  const bubble = document.createElement("div");
  bubble.className = isUser
    ? "max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 bg-cyan-400 text-slate-950 font-semibold"
    : "max-w-[92%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-slate-900 border border-white/10 text-slate-200 space-y-2.5";

  const pText = document.createElement("p");
  pText.textContent = text;
  bubble.appendChild(pText);

  if (addonNote) {
    const note = document.createElement("div");
    note.className = "text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-200";
    note.textContent = addonNote;
    bubble.appendChild(note);
  }

  if (recs.length > 0) {
    const cardsWrap = document.createElement("div");
    cardsWrap.className = "space-y-2 pt-1";
    recs.forEach((p) => {
      const card = document.createElement("div");
      card.className = "flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/90 border border-white/10";
      card.innerHTML = `
        <img src="${p.cutout}" alt="${escapeHtml(p.name)}" class="w-11 h-11 object-contain flex-shrink-0" />
        <div class="flex-1 min-w-0">
          <div class="font-bold text-white truncate">${escapeHtml(p.name)}</div>
          <div class="text-[11px] text-amber-300 font-bold">${p.priceDisplay} · <span class="${p.stock > 0 ? "text-emerald-300" : "text-slate-400"}">${p.stock > 0 ? `${p.stock} en Cusco` : "Bajo pedido"}</span></div>
        </div>
        <button type="button" data-chat-add="${p.id}" class="px-2.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-hud font-bold text-[10px] uppercase">+ Carrito</button>
      `;
      cardsWrap.appendChild(card);
    });
    bubble.appendChild(cardsWrap);
  }

  row.appendChild(bubble);
  area.appendChild(row);
  area.scrollTop = area.scrollHeight;
}

function resetChat() {
  chatHistory = [];
  const area = $("#chatMessages");
  if (area) area.innerHTML = "";
  appendChatBubble(
    "¡Hola! Soy el Asesor IA de VAYOTECH Cusco. Cuéntame para qué buscas tus audífonos (gaming FPS, bajos, estudio, diario), tu presupuesto en S/ o si tu celular usa USB-C y te recomiendo al instante.",
    false
  );
}

function handleChatQuery(rawText) {
  const q = rawText.trim();
  if (!q) return;
  appendChatBubble(q, true);
  chatHistory.push({ user: true, text: q });

  const lower = q.toLowerCase();
  const budgetMatch = lower.match(/(?:s\/\.?\s*(\d{2,3}))|(\d{2,3})\s*(?:soles|lucas|pen)/i) || lower.match(/\b(\d{2,3})\b/);
  const budget = budgetMatch ? Number(budgetMatch[1] || budgetMatch[2]) : null;

  let tag = null;
  if (/(fps|gaming|warzone|dota|valorant|free\s*fire|pasos|juego)/.test(lower)) tag = "fps";
  else if (/(bajo|bass|grave|punch|urbano|edm|reggaeton)/.test(lower)) tag = "bass";
  else if (/(estudio|monitoreo|planar|audi[oó]filo|m[uú]sico|hifi|hi-fi)/.test(lower)) tag = "studio";
  else if (/(bluetooth|tws|inal[aá]mbrico|cable|adaptador)/.test(lower)) tag = "wireless_upgrade";
  else if (/(diario|clase|llamada|barato|econ[oó]mico|universidad)/.test(lower)) tag = "daily";

  const needsUsbC = /(usb-c|usbc|type-c|typec|sin jack|iphone 15|iphone 16)/.test(lower);

  let candidates = PRODUCTS.filter((p) => {
    if (tag && !(p.audioTags || []).includes(tag)) return false;
    if (budget && p.price > budget) return false;
    return true;
  });

  if (candidates.length === 0 && budget) {
    candidates = PRODUCTS.filter((p) => p.price <= budget);
  }
  if (candidates.length === 0) {
    candidates = PRODUCTS.filter((p) => p.stock > 0);
  }

  candidates.sort((a, b) => {
    if ((a.stock > 0) !== (b.stock > 0)) return b.stock > 0 ? 1 : -1;
    if (a.isNew2026 !== b.isNew2026) return b.isNew2026 ? -1 : 1;
    return budget ? b.price - a.price : a.index - b.index;
  });

  const top = candidates.slice(0, 3);
  const addonNote = needsUsbC
    ? "💡 Como usas USB-C sin jack 3.5mm, puedes combinarlo con el Adaptador USB-C a 3.5mm (+S/ 10.00) o el Cable KZ Plateado USB-C (+S/ 30.00), ambos en stock en Cusco."
    : "";

  const replyText =
    top.length > 0
      ? `Encontré ${top.length} opciones ideales${budget ? ` dentro de S/ ${budget}` : ""} (priorizando stock inmediato en Cusco):`
      : "Aquí tienes nuestras opciones más recomendadas en stock:";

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
   LIVE SOCIAL PROOF TOAST
   =========================== */
function initSocialToast() {
  if (toastMuted) return;
  const events = [
    ["Entrega confirmada en Cusco", "1x KZ Castor Pro 2 · Real Plaza Cusco"],
    ["Pedido enviado", "1x KZ EDX Pro + Estuche · UNSAAC"],
    ["Stock actualizado", "1x KZ AXAS Gaming · Última unidad en Cusco"]
  ];
  let idx = 0;
  const toast = $("#liveToast");
  if (!toast) return;

  const fire = () => {
    if (toastMuted) return;
    const [title, body] = events[idx % events.length];
    $("#liveToastTitle").textContent = title;
    $("#liveToastBody").textContent = body;
    toast.classList.remove("-translate-y-6", "opacity-0");
    setTimeout(() => {
      toast.classList.add("-translate-y-6", "opacity-0");
    }, 4200);
    idx += 1;
  };

  setTimeout(() => {
    fire();
    setInterval(fire, 18000);
  }, 5500);
}

/* ===========================
   BOOT & EVENT WIRING
   =========================== */
document.addEventListener("DOMContentLoaded", async () => {
  await loadCatalog();
  cart = readCart();

  // Dynamic meta stats
  if (CATALOG?.meta) {
    $("#tickerStockText").textContent = `${CATALOG.meta.totalUnits} UNIDADES EN STOCK CUSCO · ${CATALOG.meta.inStockModels} MODELOS ENTREGA INMEDIATA`;
    $("#heroStockUnitsText").textContent = `${CATALOG.meta.totalUnits} unidades físicas en Cusco`;
    $("#kpiTotalUnits").textContent = CATALOG.meta.totalUnits;
    $("#kpiStockModels").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabAll").textContent = CATALOG.meta.totalModels;
    $("#badgeTabStock").textContent = CATALOG.meta.inStockModels;
    $("#badgeTabPreorder").textContent = CATALOG.meta.preorderModels;
  }

  if (clientName) {
    $("#greetingChipLabel").textContent = `Hola, ${clientName}`;
  }

  updateHeroStage(0);
  heroInterval = setInterval(() => updateHeroStage(heroIndex + 1), 5000);
  startDispatchCountdown();
  renderCatalog();
  renderReadyPacks();
  initPackBuilder();
  renderCart();
  renderReviews();
  refreshIcons();
  initThreeHero();
  initGsapAnimations();
  initSocialToast();
  resetChat();

  if (new URLSearchParams(window.location.search).get("admin") === "1") {
    openAdminModal();
  }

  // Hero events
  $("#heroDots")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-hdot]");
    if (!btn) return;
    clearInterval(heroInterval);
    updateHeroStage(Number(btn.dataset.hdot));
  });
  $("#heroCutoutImg")?.addEventListener("click", (e) => {
    if (e.target.dataset.pid) openDetailModal(e.target.dataset.pid);
  });
  $("#heroDetailBtn")?.addEventListener("click", (e) => openDetailModal(e.currentTarget.dataset.pid));
  $("#heroAddBtn")?.addEventListener("click", (e) => {
    addToCart(e.currentTarget.dataset.pid, 1);
    openCart();
  });

  // Navbar quick tabs
  $$("[data-nav-tab]").forEach((link) => {
    link.addEventListener("click", () => {
      activeTab = link.dataset.navTab;
      syncFilterUI();
      renderCatalog();
    });
  });

  // Tabs, categories, advisor, visual mode
  $$(".tab-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      syncFilterUI();
      renderCatalog();
    });
  });

  $$("#categoryChips .chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      syncFilterUI();
      renderCatalog();
    });
  });

  $$("#advisorGrid .advisor-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAudioTag = activeAudioTag === btn.dataset.audio ? null : btn.dataset.audio;
      syncFilterUI();
      renderCatalog();
      $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
    });
  });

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

  $("#searchInput")?.addEventListener("input", renderCatalog);
  $("#sortSelect")?.addEventListener("change", renderCatalog);

  $("#focusSearchBtn")?.addEventListener("click", () => {
    $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => $("#searchInput")?.focus(), 250);
  });

  // Product Grid delegation
  $("#productGrid")?.addEventListener("click", (e) => {
    const toggleBtn = e.target.closest("[data-card-toggle]");
    if (toggleBtn) {
      e.stopPropagation();
      const id = toggleBtn.dataset.cardToggle;
      const p = PRODUCTS.find((x) => x.id === id);
      const card = toggleBtn.closest(".cyber-card");
      const stage = card?.querySelector(".card-visual-stage");
      const img = stage?.querySelector("img");
      if (!p || !img || !stage) return;
      const showingFlyer = stage.classList.toggle("is-flyer-mode");
      img.src = showingFlyer ? p.flyer : p.cutout;
      img.className = showingFlyer ? "flyer-img w-full h-full object-cover" : "cutout-img max-h-[84%] max-w-[86%] object-contain";
      toggleBtn.textContent = showingFlyer ? "🎧 3D" : "🖼️ Flyer";
      return;
    }

    const swapBtn = e.target.closest("[data-sec-swap]");
    if (swapBtn) {
      e.stopPropagation();
      const id = swapBtn.dataset.secSwap;
      const p = PRODUCTS.find((x) => x.id === id);
      const img = swapBtn.closest(".card-visual-stage")?.querySelector("img");
      if (!p || !p.secCutout || !img) return;
      img.src = img.src.includes("_sec.webp") ? p.cutout : p.secCutout;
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
      addToCart(addBtn.dataset.add, 1);
      openCart();
      return;
    }

    const detailEl = e.target.closest("[data-detail]");
    if (detailEl) {
      openDetailModal(detailEl.dataset.detail);
    }
  });

  // Cart events
  $("#openCartBtn")?.addEventListener("click", openCart);
  $("#closeCartBtn")?.addEventListener("click", closeCart);
  $("#cartBackdrop")?.addEventListener("click", closeCart);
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

  // Modals & Keyboard
  $("#closeDetailModalBtn")?.addEventListener("click", closeDetailModal);
  $("#detailModalBackdrop")?.addEventListener("click", (e) => {
    if (e.target === $("#detailModalBackdrop")) closeDetailModal();
  });

  $("#openNameChipBtn")?.addEventListener("click", () => {
    $("#nameModalBackdrop")?.classList.remove("hidden");
    $("#nameModalBackdrop")?.classList.add("flex");
  });
  $("#closeNameModalBtn")?.addEventListener("click", () => {
    $("#nameModalBackdrop")?.classList.add("hidden");
    $("#nameModalBackdrop")?.classList.remove("flex");
  });
  $("#nameForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    clientName = ($("#clientNameInput")?.value || "").trim();
    localStorage.setItem("vt_client_name", clientName);
    if (clientName) $("#greetingChipLabel").textContent = `Hola, ${clientName}`;
    $("#nameModalBackdrop")?.classList.add("hidden");
    $("#nameModalBackdrop")?.classList.remove("flex");
    showActionToast(`¡Listo, ${clientName}! Tu nombre se incluirá en tus pedidos.`);
  });

  $("#openReviewBtn")?.addEventListener("click", () => {
    $("#reviewModalBackdrop")?.classList.remove("hidden");
    $("#reviewModalBackdrop")?.classList.add("flex");
  });
  $("#closeReviewModalBtn")?.addEventListener("click", () => {
    $("#reviewModalBackdrop")?.classList.add("hidden");
    $("#reviewModalBackdrop")?.classList.remove("flex");
  });
  $("#reviewForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const author = $("#reviewAuthorInput").value.trim();
    const city = $("#reviewCityInput").value.trim();
    const text = $("#reviewTextInput").value.trim();
    if (!author || !text) return;
    let extra = [];
    try {
      extra = JSON.parse(localStorage.getItem("vt_user_reviews") || "[]");
    } catch {}
    extra.unshift({ author, city, text });
    localStorage.setItem("vt_user_reviews", JSON.stringify(extra));
    renderReviews();
    sendN8nEvent({
      tipo: "consulta_chatbot",
      idEvento: `OPINION-${Date.now()}`,
      cliente: author,
      preguntaCliente: `OPINIÓN PARA REVISIÓN\nZona: ${city || "Cusco"}\n${text}`,
      timestamp: new Date().toISOString()
    });
    $("#reviewModalBackdrop")?.classList.add("hidden");
    $("#reviewModalBackdrop")?.classList.remove("flex");
    e.target.reset();
    showActionToast("¡Gracias por compartir tu experiencia!");
  });

  $("#openAdminBtn")?.addEventListener("click", openAdminModal);
  $("#closeAdminModalBtn")?.addEventListener("click", () => {
    $("#adminModalBackdrop")?.classList.add("hidden");
    $("#adminModalBackdrop")?.classList.remove("flex");
  });
  $("#copyInventoryJsonBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(buildInventoryExportJson());
      showActionToast("inventory.json copiado al portapapeles");
    } catch {
      showActionToast("Usa Descargar inventory.json");
    }
  });
  $("#downloadInventoryJsonBtn")?.addEventListener("click", () => {
    const blob = new Blob([buildInventoryExportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventory.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("#muteToastBtn")?.addEventListener("click", () => {
    toastMuted = true;
    localStorage.setItem("vt_toast_muted", "1");
    $("#liveToast")?.classList.add("-translate-y-6", "opacity-0");
  });

  // Comparator events
  $("#openCompareModalBtn")?.addEventListener("click", openCompareModal);
  $("#clearCompareBtn")?.addEventListener("click", () => {
    compareIds = [];
    renderCompareBar();
    renderCatalog();
  });
  $("#closeCompareModalBtn")?.addEventListener("click", () => {
    $("#compareModalBackdrop")?.classList.add("hidden");
    $("#compareModalBackdrop")?.classList.remove("flex");
  });
  $("#compareModalBackdrop")?.addEventListener("click", (e) => {
    if (e.target === $("#compareModalBackdrop")) {
      $("#compareModalBackdrop")?.classList.add("hidden");
      $("#compareModalBackdrop")?.classList.remove("flex");
    }
  });

  // Koala AI Chat events
  $("#openChatBtn")?.addEventListener("click", () => {
    $("#chatModalBackdrop")?.classList.remove("hidden");
    $("#chatModalBackdrop")?.classList.add("flex");
    setTimeout(() => $("#chatInput")?.focus(), 100);
  });
  $("#closeChatModalBtn")?.addEventListener("click", () => {
    $("#chatModalBackdrop")?.classList.add("hidden");
    $("#chatModalBackdrop")?.classList.remove("flex");
  });
  $("#chatModalBackdrop")?.addEventListener("click", (e) => {
    if (e.target === $("#chatModalBackdrop")) {
      $("#chatModalBackdrop")?.classList.add("hidden");
      $("#chatModalBackdrop")?.classList.remove("flex");
    }
  });
  $("#resetChatBtn")?.addEventListener("click", resetChat);
  $("#chatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = $("#chatInput");
    if (!inp) return;
    const val = inp.value;
    inp.value = "";
    handleChatQuery(val);
  });
  $("#chatQuickChips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-qchip]");
    if (chip) handleChatQuery(chip.dataset.qchip);
  });
  $("#chatMessages")?.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-chat-add]");
    if (addBtn) {
      addToCart(addBtn.dataset.chatAdd, 1);
      openCart();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDetailModal();
      closeCart();
    }
    if ((e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) && document.activeElement?.tagName !== "INPUT") {
      e.preventDefault();
      $("#catalogo")?.scrollIntoView({ behavior: "smooth" });
      $("#searchInput")?.focus();
    }
  });
});
