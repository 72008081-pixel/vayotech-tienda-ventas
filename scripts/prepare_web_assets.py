import json
import shutil
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(r"d:\ANTIGRAVITY CUBA V\07. Negocio Vayotech\CARPETA VAYOTECH\vayotech-tienda-ventas")
FLYERS_SRC = Path(r"d:\ANTIGRAVITY CUBA V\07. Negocio Vayotech\FLYERS_CYBERPUNK_PRO_29")
TIKTOK_FLYERS_SRC = Path(r"d:\ANTIGRAVITY CUBA V\07. Negocio Vayotech\FLYERS_CYBERPUNK_TIKTOK_PRO_29")
CUTOUTS_SRC = Path(r"d:\ANTIGRAVITY CUBA V\07. Negocio Vayotech\VAYOTECH_FLYERS_PRO_2026\02_photos_edited\cyber_clean")
BRAND_SRC = Path(r"d:\ANTIGRAVITY CUBA V\07. Negocio Vayotech\VAYOTECH_FLYERS_PRO_2026\03_brand_assets")

IMAGES_DIR = REPO_ROOT / "images"
FLYERS_DST = IMAGES_DIR / "flyers"
TIKTOK_DST = IMAGES_DIR / "flyers_tiktok"
CUTOUTS_DST = IMAGES_DIR / "cutouts"
BRAND_DST = IMAGES_DIR / "brand"
DIMS_OUT = REPO_ROOT / "data" / "dimensions.json"


def convert_flyers():
    FLYERS_DST.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in FLYERS_SRC.glob("*.png") if not p.name.startswith("00_"))
    if len(files) != 29:
        raise RuntimeError(f"Expected 29 flyer PNGs in {FLYERS_SRC}, found {len(files)}")
    for src in files:
        dst = FLYERS_DST / f"{src.stem}.webp"
        with Image.open(src) as im:
            im = im.convert("RGB").resize((900, 900), Image.Resampling.LANCZOS)
            im.save(dst, format="WEBP", quality=86, method=6)
    print(f"Converted {len(files)} square flyers to {FLYERS_DST}")


def convert_tiktok_flyers():
    TIKTOK_DST.mkdir(parents=True, exist_ok=True)
    files = sorted(TIKTOK_FLYERS_SRC.glob("*.png"))
    if len(files) != 29:
        raise RuntimeError(f"Expected 29 TikTok flyer PNGs in {TIKTOK_FLYERS_SRC}, found {len(files)}")
    for src in files:
        dst = TIKTOK_DST / f"{src.stem}.webp"
        with Image.open(src) as im:
            im = im.convert("RGB").resize((540, 960), Image.Resampling.LANCZOS)
            im.save(dst, format="WEBP", quality=82, method=6)
    print(f"Converted {len(files)} TikTok 9:16 flyers to {TIKTOK_DST}")


def convert_cutouts():
    CUTOUTS_DST.mkdir(parents=True, exist_ok=True)
    files = sorted(CUTOUTS_SRC.glob("*.png"))
    if len(files) != 34:
        raise RuntimeError(f"Expected 34 cutout PNGs in {CUTOUTS_SRC}, found {len(files)}")
    dims = {}
    for src in files:
        stem = src.stem
        if stem.endswith("_sec_cutout"):
            out_name = stem[:-len("_sec_cutout")] + "_sec.webp"
        elif stem.endswith("_cutout"):
            out_name = stem[:-len("_cutout")] + ".webp"
        else:
            out_name = stem + ".webp"
        dst = CUTOUTS_DST / out_name
        with Image.open(src) as im:
            im = im.convert("RGBA")
            w, h = im.size
            max_side = max(w, h)
            if max_side > 640:
                scale = 640.0 / max_side
                nw = max(1, int(round(w * scale)))
                nh = max(1, int(round(h * scale)))
                im = im.resize((nw, nh), Image.Resampling.LANCZOS)
            im.save(dst, format="WEBP", quality=88, method=6)
            dims[out_name] = [im.size[0], im.size[1]]
    DIMS_OUT.parent.mkdir(parents=True, exist_ok=True)
    DIMS_OUT.write_text(json.dumps(dims, indent=2) + "\n", encoding="utf-8")
    print(f"Converted {len(files)} cutouts and wrote {DIMS_OUT}")


def convert_brand():
    BRAND_DST.mkdir(parents=True, exist_ok=True)
    kz_svg = BRAND_SRC / "kz_logo.svg"
    koala_png = BRAND_SRC / "vayotech_koala_logo.png"
    shutil.copy2(kz_svg, BRAND_DST / "kz_logo.svg")
    with Image.open(koala_png) as im:
        im_rgba = im.convert("RGBA")
        im_rgba.resize((256, 256), Image.Resampling.LANCZOS).save(BRAND_DST / "vayotech_koala_logo.webp", format="WEBP", quality=90, method=6)
        im_rgba.resize((64, 64), Image.Resampling.LANCZOS).save(REPO_ROOT / "favicon.png", format="PNG", optimize=True)
    print("Prepared brand assets and favicon.png")


def main():
    convert_flyers()
    convert_tiktok_flyers()
    convert_cutouts()
    convert_brand()


if __name__ == "__main__":
    main()
