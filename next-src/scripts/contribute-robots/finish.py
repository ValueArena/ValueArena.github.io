"""Ink the outlines of the robot round table and save the site image.

Usage: python3 finish.py <folder with color.png and ids.png>
Needs pillow, numpy and scipy. Every border between two shapes in ids.png gets a
line of constant width, a little heavier where a shape meets the background.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

INK, OUTER, INNER, WIDTH = (35, 42, 44), 9.0, 6.2, 1200
src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / 'public/assets/art/contribute-review.webp'

rgb = np.asarray(Image.open(src / 'ids.png').convert('RGBA')).astype(int)
ids = np.where(rgb[..., 3] > 0, rgb[..., 0] // 16 + (rgb[..., 1] // 16) * 16 + 1, 0)
outer, inner = np.zeros(ids.shape, bool), np.zeros(ids.shape, bool)
for axis in (0, 1):
    a = ids[:-1] if axis == 0 else ids[:, :-1]
    b = ids[1:] if axis == 0 else ids[:, 1:]
    here = (slice(None, -1), slice(None)) if axis == 0 else (slice(None), slice(None, -1))
    edge, ground = a != b, (a == 0) | (b == 0)
    outer[here] |= edge & ground
    inner[here] |= edge & ~ground
line = np.maximum(np.clip(OUTER + .5 - distance_transform_edt(~outer), 0, 1),
                  np.clip(INNER + .5 - distance_transform_edt(~inner), 0, 1))
ink = Image.fromarray(np.dstack([np.full(ids.shape, c, np.uint8) for c in INK] + [(line * 255).astype(np.uint8)]), 'RGBA')
art = Image.alpha_composite(Image.open(src / 'color.png').convert('RGBA'), ink)

x0, y0, x1, y1 = art.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
art = art.crop((x0 - 12, y0 - 12, x1 + 12, y1 + 12))
# Resize with premultiplied alpha so the edges pick up no dark or light fringe.
art = art.convert('RGBa').resize((WIDTH, round(art.height * WIDTH / art.width)), Image.LANCZOS).convert('RGBA')
art.save(out, 'WEBP', quality=94, method=6)
print(out.name, art.size)
