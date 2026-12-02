# Cover composite v2: 2x-supersampled layers. The plate is softened (slight blur, darker, less saturated) so the manta reads at
# thumbnail size; a soft shadow separates the manta from the kelp; the tail glow is added a little stronger. Output downsampled.
import sys, numpy as np
from PIL import Image, ImageFilter
A, B, BG, OUT, W, H = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6])
DX, DY = (float(v) for v in (sys.argv[7:9] if len(sys.argv) > 8 else (0, 0)))  # move the manta layer, as a fraction of the frame
f = lambda im: np.asarray(im).astype(np.float32) / 255
a, b = f(Image.open(A).convert('RGB')), f(Image.open(B).convert('RGB'))
sx, sy = int(DX * a.shape[1]), int(DY * a.shape[0]); a, b = (np.roll(np.roll(x, sy, 0), sx, 1) for x in (a, b))
bgi = Image.open(BG).convert('RGB').resize((a.shape[1], a.shape[0]), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.6))
bg = f(bgi); L = lambda x: x @ np.array([.3, .59, .11], np.float32)
g = L(bg)[..., None]; bg = (g + (bg - g) * .85) * .82
dark = np.clip((L(b - a) - .03) / .06, 0, 1)
mi = Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.5))
m = f(mi)[..., None]
glow = np.clip(a - b, 0, 1)
core = Image.fromarray(((L(glow) > .3) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(int(.03 * a.shape[0])))
glow = glow * np.clip(f(core) * 5, 0, 1)[..., None]  # keep only the halo round the bright tail beads (not the light they threw on the old seabed)
sh = f(Image.fromarray((np.clip(m[..., 0] + L(glow) * 0, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(28)))[..., None]
bg = bg * (1 - .45 * sh)
out = bg * (1 - m) + np.clip(a * 1.08, 0, 1) * m + glow * (1 - m) * 1.25
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS).save(OUT)
