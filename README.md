# VAYOTECH IMPORT CUSCO · Tienda Virtual & Catálogo Cyberpunk Pro 2026

Tienda online oficial de **VAYOTECH IMPORT CUSCO** publicada en GitHub Pages:
**https://72008081-pixel.github.io/vayotech-tienda-ventas/**

## Características Principales
- **29 Modelos Oficiales KZ** (`16` con stock inmediato en Cusco · `37` unidades físicas listas hoy + `13` bajo pedido).
- **Vista Dual en Tiempo Real**: cambia al instante entre **Vista 3D transparente** (`images/cutouts/*.webp`) y **Flyers Cyberpunk Pro** (`images/flyers/*.webp`).
- **Animaciones WebGL + GSAP**: fondo interactivo 3D con Three.js, tarjetas con inclinación 3D e iluminación dinámica, y transiciones fluidas.
- **Asesor Rápido KZ & Configurador de Packs**: filtra por uso (Gaming FPS, Bajos, Estudio, Diario, TWS/USB-C) y arma combos con descuento automático en el **Estuche Rígido KZ a S/ 10.00**.
- **Checkout Directo por WhatsApp**: envío estructurado a `+51 933 685 462` con cálculo de Delivery Cusco (`S/ 3.00`) o envío nacional (Shalom / Olva).

## Automatización con Node.js y GitHub Actions
Todo el catálogo y stock se gestiona desde `data/inventory.json`:
1. Edita precios o cantidades en `data/inventory.json` (directamente desde GitHub o usando el botón **Admin Stock** al pie de la web).
2. Ejecuta localmente:
   ```bash
   npm run sync      # Regenera data/catalog.json y data/catalog-bundle.js
   npm run validate  # Verifica los 29 productos y todas las imágenes WebP
   npm run serve     # Levanta servidor local en http://127.0.0.1:4173/
   ```
3. Al hacer push a `main`, **GitHub Actions** (`.github/workflows/validate-catalog.yml`) valida automáticamente todo el catálogo y **GitHub Pages** publica los cambios.
