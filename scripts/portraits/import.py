# Crops every out/NN-id.png into src/assets/portraits/<id>.webp (run from the repository root).
import sys, os, re, subprocess
folder = sys.argv[1] if len(sys.argv) > 1 else 'scripts/portraits/out'
for f in sorted(os.listdir(folder)):
    m = re.match(r'\d+-([a-z]+)\.(png|jpe?g|webp)$', f)
    if m: subprocess.run([sys.executable, 'scripts/dev/portrait.py', m.group(1), os.path.join(folder, f)], check=True)
