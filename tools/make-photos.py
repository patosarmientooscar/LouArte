# Makes the light copies the site loads, from photos/full (run again after adding or changing a photo): python tools/make-photos.py
#   photos/card/ID.webp        every photo cropped to its 4:5 card (focus x/y in config.js), 640 x 800, without the gallery stamp
import json, os, re, shutil
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
cfg = open('config.js', encoding='utf8').read(); stamp = int(re.search(r'stamp:\s*(\d+)', cfg)[1])
NO = set(re.findall(r"'(\w+)'", re.search(r'NO_STAMP = new Set\(\[(.*?)\]', cfg)[1]))   # sent without the gallery stamp
os.makedirs('photos/card', exist_ok=True)
for id, x, y in re.findall(r"P\('(\w+)',\s*'(?:[^'\\]|\\.)*'(?:,\s*(\d+))?(?:,\s*(\d+))?\)", cfg):
    im = Image.open(f'photos/full/{id}.jpg').convert('RGB'); w, h = im.size; h -= 0 if id in NO else round(stamp * w / 1600)
    k = min(w / 4, h / 5); cw, ch = k * 4, k * 5; sx = (w - cw) * int(x or 50) / 100; sy = (h - ch) * int(y or 50) / 100
    im.resize((640, 800), Image.LANCZOS, (sx, sy, sx + cw, sy + ch)).save(f'photos/card/{id}.webp', quality=78, method=6)
