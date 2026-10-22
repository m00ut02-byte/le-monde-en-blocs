"""Carte des clignotements : python tools/carte_clignotements.py <video.mp4> <sortie.png> [debut] [fin]
Compte, pixel par pixel, les alternances A-B-A d'une image à l'autre (z-fighting) entre deux images de la vidéo,
et les peint en rouge sur l'image du milieu. Une seule image à regarder au lieu de la vidéo entière."""
import subprocess, sys, numpy as np
src, out = sys.argv[1], sys.argv[2]
d = int(sys.argv[3]) if len(sys.argv) > 3 else 0
fn = int(sys.argv[4]) if len(sys.argv) > 4 else 10**9
W, H = 540, 960
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'select=between(n\,{d}\,{fn}),scale={W}:{H}', '-vsync', '0',
                      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
g = v.astype(np.int16).mean(3)
a = g[1:-1] - g[:-2]; b = g[2:] - g[1:-1]; c = g[2:] - g[:-2]
fl = ((np.abs(a) > 14) & (np.abs(b) > 14) & (np.sign(a) != np.sign(b)) & (np.abs(c) < 8)).sum(0)
img = v[len(v) // 2].astype(np.float32) * 0.55
m = fl >= 3
img[m] = [255, 30, 30]
from PIL import Image
Image.fromarray(img.astype(np.uint8)).save(out)
print('images', len(v), 'pixels qui clignotent (>=3 fois)', int(m.sum()))
