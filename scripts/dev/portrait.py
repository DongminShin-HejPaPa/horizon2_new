# Crop a painted portrait to head and shoulders and save it for the game.
#   python3 scripts/dev/portrait.py <id> <image> [cx cy size]   (centre and side of the square, in source pixels)
import sys
from PIL import Image
pid, src = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
W, H = im.size
if len(sys.argv) > 5:
    cx, cy, s = (float(v) for v in sys.argv[3:6])
else:  # default: the head sits in the upper middle of these paintings
    s = W * 0.70; cx = W * 0.5; cy = H * 0.36
x0 = max(0, min(W - s, cx - s / 2)); y0 = max(0, min(H - s, cy - s / 2))
im.crop((int(x0), int(y0), int(x0 + s), int(y0 + s))).resize((360, 360), Image.LANCZOS).save(f'src/assets/portraits/{pid}.webp', 'WEBP', quality=80, method=6)
print(pid, 'ok')
