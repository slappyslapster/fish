# Composite: A = frame with the posed manta + tail, B = same frame without them, BG = scenic plate (same camera).
# The manta body (darker than the water behind it) is pasted solid; the tail beads and their glow (brighter) are added as light.
import sys, numpy as np
from PIL import Image, ImageFilter
A, B, BG, OUT = sys.argv[1:5]
L = lambda x: x @ np.array([.3, .59, .11], np.float32)
a = np.asarray(Image.open(A).convert('RGB')).astype(np.float32) / 255
b = np.asarray(Image.open(B).convert('RGB')).astype(np.float32) / 255
bg = np.asarray(Image.open(BG).convert('RGB').resize((a.shape[1], a.shape[0]))).astype(np.float32) / 255
dark = np.clip((L(b - a) - .03) / .06, 0, 1)
mi = Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1))
m = np.asarray(mi).astype(np.float32)[..., None] / 255
glow = np.clip(a - b, 0, 1)
out = bg * (1 - m) + a * m + glow * (1 - m)
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT)
Image.fromarray((m[..., 0] * 255).astype(np.uint8)).save(OUT.replace('.png', '_mask.png'))
