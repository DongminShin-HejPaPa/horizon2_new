# An ink engraving for a port or a room: the white paper becomes transparent and only the ink stays,
# tinted sepia, so the picture prints onto the game's parchment.
#   python3 scripts/art/engrave.py <ports|rooms> <id> <image>
import sys
from PIL import Image, ImageOps, ImageFilter
kind, pid, src = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('L')
W, H = im.size
if W / H < 2.0:  # keep a wide 2:1 band from the upper middle (where the city stands)
    h = W / 2.0; y0 = max(0, min(H - h, H * 0.45 - h / 2)); im = im.crop((0, int(y0), W, int(y0 + h)))
im = im.resize((1600, 800), Image.LANCZOS)
# paper is light: stretch so the paper goes fully white and the strokes dark, then ink = 255 - lightness
im = ImageOps.autocontrast(im, cutoff=(1, 2))
lut = [0 if v >= 236 else min(255, int((236 - v) * 255 / 196)) for v in range(256)]
alpha = im.point(lut).filter(ImageFilter.SMOOTH)
ink = Image.new('RGBA', im.size, (52, 34, 18, 0))
ink.putalpha(alpha)
ink.save(f'src/assets/{kind}/{pid}.webp', 'WEBP', quality=78, method=6)
print(kind, pid, 'ok')
