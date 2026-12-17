"""Gera ícones da Lojuna (sacola branca + L roxo sobre verde-azulado)."""
import os
from PIL import Image, ImageDraw

os.makedirs("assets", exist_ok=True)


def icon(size, path, transparent=False):
    bg = (0, 0, 0, 0) if transparent else (15, 118, 110, 255)
    img = Image.new("RGBA", (size, size), bg)
    d = ImageDraw.Draw(img)
    s = size / 1024
    d.rounded_rectangle([272*s, 360*s, 752*s, 832*s], radius=60*s, fill=(255, 255, 255, 255))
    d.arc([372*s, 220*s, 652*s, 500*s], start=180, end=360,
          fill=(255, 255, 255, 255), width=max(1, int(56*s)))
    d.rectangle([432*s, 480*s, 512*s, 736*s], fill=(124, 58, 237, 255))
    d.rectangle([432*s, 656*s, 640*s, 736*s], fill=(124, 58, 237, 255))
    img.save(path)


icon(1024, "assets/icon.png")
icon(1024, "assets/adaptive-icon.png", transparent=True)
icon(1024, "assets/splash-icon.png", transparent=True)
icon(196, "assets/favicon.png")
print("icons ok")
