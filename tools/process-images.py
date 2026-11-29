"""Codex가 만든 img/src/*.png → 앱용 img/*.webp
- 물건 그림: 테두리에 이어진 흰 배경을 투명하게, 여백 정리, 256px
- 방 그림: 720x1080
실행: python tools/process-images.py
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "img", "src")
OUT = os.path.join(ROOT, "img")
KEY = (255, 0, 255)


def cutout(im: Image.Image) -> Image.Image:
    rgb = im.convert("RGB")
    w, h = rgb.size
    seeds = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]
    for s in seeds:
        r, g, b = rgb.getpixel(s)
        if r > 225 and g > 225 and b > 225:
            ImageDraw.floodfill(rgb, s, KEY, thresh=40)
    # 배경(KEY) → 투명, 경계는 살짝 부드럽게
    mask = Image.new("L", (w, h), 255)
    px, mp = rgb.load(), mask.load()
    for y in range(h):
        for x in range(w):
            if px[x, y] == KEY:
                mp[x, y] = 0
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    out = im.convert("RGBA")
    out.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 20 else 0).getbbox()
    if bbox:
        out = out.crop(bbox)
    # 정사각 캔버스에 여백 6%
    side = int(max(out.size) * 1.12)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(out, ((side - out.width) // 2, (side - out.height) // 2), out)
    return canvas.resize((256, 256), Image.LANCZOS)


def main():
    only = set(sys.argv[1:])
    for name in sorted(os.listdir(SRC)):
        if not name.endswith(".png"):
            continue
        stem = name[:-4]
        if only and stem not in only:
            continue
        dst = os.path.join(OUT, stem + ".webp")
        im = Image.open(os.path.join(SRC, name))
        if stem.startswith("room-"):
            im.convert("RGB").resize((720, 1080), Image.LANCZOS).save(dst, "WEBP", quality=80, method=6)
        else:
            cutout(im).save(dst, "WEBP", quality=88, method=6)
        print("wrote", os.path.relpath(dst, ROOT), os.path.getsize(dst) // 1024, "KB")


if __name__ == "__main__":
    main()
