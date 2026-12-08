# A painted scene backdrop for the story: cropped to 16:9 and saved small enough to load at once.
#   python3 scripts/art/scene.py <id> <image> [focus_y 0..1]   (which band of a taller picture to keep; default .42)
import sys
from PIL import Image
sid, src = sys.argv[1], sys.argv[2]
fy = float(sys.argv[3]) if len(sys.argv) > 3 else 0.42
im = Image.open(src).convert('RGB')
W, H = im.size
if W / H > 16 / 9:  # wider than 16:9: trim the sides
    w = H * 16 / 9; box = ((W - w) / 2, 0, (W + w) / 2, H)
else:  # taller: keep the band around focus_y
    h = W * 9 / 16; y0 = max(0, min(H - h, fy * H - h / 2)); box = (0, y0, W, y0 + h)
im = im.crop(tuple(int(v) for v in box)).resize((1600, 900), Image.LANCZOS)
im.save(f'src/assets/scenes/{sid}.webp', 'WEBP', quality=74, method=6)
print(sid, 'ok')
