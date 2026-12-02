// Shared pieces for the Tide Road harnesses: load game/road.js headless, the renderer's cave distance (caveD) and spikes, the swimmer model from ls.js step().
import fs from 'fs'; import vm from 'vm'; import { fileURLToPath } from 'url';
export const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');

// road.js runs in a vm with the few ls.js globals it touches at call time (prim, PRM, CSYS, ISL, SPOTS, MESAS, GROT, CAVES, TOLD, LMB, D)
export function loadRoad(D = { floor: -36, seed: 47.5, run: 1 }) {
  const ctx = { console, Math, Float32Array, D, PRM: [], MESAS: [], CSYS: [], ISL: [], SPOTS: [], GROT: [], CAVES: [], TOLD: new Set(), LMB: 0 };
  ctx.prim = (k, x, y, z, b0, b1, b2, yaw) => { const q = { k, x, y, z, b0, b1, b2, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; ctx.PRM.push(q); return q; };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(ROOT + '/game/road.js', 'utf8'), ctx, { filename: 'road.js' });
  ctx.ROAD = vm.runInContext('ROAD', ctx); ctx.clear = () => { for (const k of ['PRM', 'MESAS', 'CSYS', 'ISL', 'SPOTS', 'GROT', 'CAVES']) ctx[k].length = 0; }; return ctx;
}

// renderer noise (S_N) and caveD() (src/stream.src.html): capsules, or ellipsoid chambers (-R horizontal, -V vertical) with the anisotropic scaled distance
const hu = x => { let v = (Math.imul(x >>> 0, 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22) ^ v) >>> 0; };
export const h3 = (x, y, z) => hu((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) * 2.3283064e-10;
const L = (a, b, t) => a + (b - a) * t;
function n3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), wx = x - ix, wy = y - iy, wz = z - iz, sx = wx * wx * (3 - 2 * wx), sy = wy * wy * (3 - 2 * wy), sz = wz * wz * (3 - 2 * wz);
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), sx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), sx), sy), L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), sx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), sx), sy), sz) * 2 - 1; }
export function fbm(x, y, z, o) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); const X = (-.8 * y - .6 * z) * 2.03 + 1.3, Y = (.8 * x + .36 * y - .48 * z) * 2.03 + 7.1, Z = (.6 * x - .48 * y + .64 * z) * 2.03 + 4.7; x = X; y = Y; z = Z; a *= .5; } return s; }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// returns [distance (negative inside), nearest axis point y, its radius (vertical for chambers)] without the wall noise
export function capD(segs, x, y, z) { let dc = 1e3, by = 0, br = 1, nq = null;
  for (const q of segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, t = clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4), 0, 1), cx = ax + ex * t, cy = ay + ey * t, cz = az + ez * t;
    let e, r; if (q[3] < 0) { const R = -q[3]; r = -q[7]; e = (Math.hypot(x - cx, (y - cy) * R / r, z - cz) - R) * (r / R); } else { r = q[3] + (q[7] - q[3]) * t; e = Math.hypot(x - cx, y - cy, z - cz) - r; }
    if (e < dc) { dc = e; by = cy; br = r; nq = q; } } return [dc, by, br, nq]; }
export const wallNoise = (x, y, z) => 1.3 * fbm(x * .13, y * .13, z * .13, 2) + .45 * fbm(x * .45, y * .45, z * .45, 2);
// stalactites / stalagmites (renderer caveD + ls.js spikeDist), with the road's length cap L <= spk·radius; positive = clear of spikes
export function spikeD(segs, x, y, z, spk) { const [dc, by, br, nq] = capD(segs, x, y, z), av = 1.7 * br - 9; if (typeof spk === "function") spk = spk(nq); if (dc > 3.5 || av < 3 || spk === 0) return 99;  // spk: a cap (× radius) or a function of the nearest segment (ROAD.spikeCap)
  const ix = Math.floor(x / 2.6), iz = Math.floor(z / 2.6), hs = h3(ix, iz, 77), ccx = (ix + .5 + (h3(ix, iz, 5) - .5) * 1.1) * 2.6, ccz = (iz + .5 + (h3(ix, iz, 9) - .5) * 1.1) * 2.6;
  const rad = (.35 + .6 * h3(ix, iz, 13)) * Math.max(1, br / 6); let Ls = Math.min(br * (.3 + .55 * hs), av * .62); if (spk > 0) Ls = Math.min(Ls, spk * br); const top = by + br * .85, bot = by - br * .85, q = Math.hypot(x - ccx, z - ccz); let d = 99;
  if (hs > .4) { const tt = clamp((top - y) / Ls, 0, 1); d = Math.min(d, Math.max(q - rad * (1 - tt) - .05, y - top - 1.5, top - Ls - y) * .6); }
  if (hs < .65) { const L2 = Math.min(Ls * .55, av * .38), tt = clamp((y - bot) / L2, 0, 1); d = Math.min(d, Math.max(q - rad * 1.25 * (1 - tt) - .05, bot - 1.5 - y, y - bot - L2) * .6); }
  return d; }

// swimmer model: ls.js step() (Rt = 6 + 14·clamp((v−13)/14), ×1.2 for the Sailfin above 25 m/s; turn and climb lag 8/s; vy = climb·max(7.5, 0.75v); y in [−60, −8])
export const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const sailV = n => 17 + .25 * Math.min(n, 40), rtOf = v => (6 + 14 * clamp((v - 13) / 14, 0, 1)) * (v > 25 ? 1.2 : 1);
export function step(s, tx, ty, dt) { tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1); const Rt = s.Rt || rtOf(s.v); s.turn += (tx - s.turn) * (1 - Math.exp(-dt * 8)); s.yaw -= s.turn * s.v / Rt * dt;
  s.climb += (ty - s.climb) * (1 - Math.exp(-dt * 8)); s.vy = s.climb * Math.max(7.5, s.v * .75); s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; s.y = clamp(s.y + s.vy * dt, -60, -8); }
// pure pursuit along a 3D polyline; best of a few pilots (lookahead, gain); clr(x,y,z) = clearance; returns the best run's min clearance
export function fly(path, v, Rt, clr, extra) { const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])); const tot = cum[cum.length - 1], dt = 1 / 60; let best = null;
  for (const [Ld, K] of [[6, 3], [9, 3], [13, 3], [9, 6]]) { const s = { x: path[0][0], y: path[0][1], z: path[0][2], yaw: Math.atan2(path[1][0] - path[0][0], path[1][2] - path[0][2]), v, Rt, turn: 0, climb: 0, vy: 0 }; let i = 0, minC = 1e9, minX = 1e9, at = null, atX = null, prog = 0;
    for (let t = 0; t < tot / v * 3 + 6; t += dt) { let bd = 1e9, bi = i, bt = 0; for (let k = Math.max(0, i - 1); k < Math.min(path.length - 1, i + 4); k++) { const A = path[k], B = path[k + 1], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], u = clamp(((s.x - A[0]) * e[0] + (s.y - A[1]) * e[1] + (s.z - A[2]) * e[2]) / Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], 1e-6), 0, 1), d = Math.hypot(s.x - A[0] - e[0] * u, s.y - A[1] - e[1] * u, s.z - A[2] - e[2] * u); if (d < bd) { bd = d; bi = k; bt = u; } }
      i = bi; prog = cum[i] + bt * (cum[i + 1] - cum[i]); if (prog >= tot - 2) break; let sT = prog + Ld, k = i; while (k < path.length - 2 && cum[k + 1] < sT) k++; const u = clamp((sT - cum[k]) / Math.max(cum[k + 1] - cum[k], 1e-6), 0, 1), T = [0, 1, 2].map(j => path[k][j] + (path[k + 1][j] - path[k][j]) * u);
      const yawT = Math.atan2(T[0] - s.x, T[2] - s.z), pitT = Math.atan2(T[1] - s.y, Math.hypot(T[0] - s.x, T[2] - s.z)), pit = Math.atan2(s.vy, s.v); step(s, -wrapA(yawT - s.yaw) * K, (pitT - pit) * K * 1.6, dt);
      const c = clr(s.x, s.y, s.z); if (c < minC) { minC = c; at = [s.x, s.y, s.z]; } if (extra) { const e = extra(s.x, s.y, s.z); if (e < minX) { minX = e; atX = [s.x, s.y, s.z, prog]; } } }
    const r = { minC, minX, done: prog >= tot - 2, at, atX }; if (!best || (r.done && !best.done) || (r.done === best.done && r.minC > best.minC)) best = r; }
  return best; }
// best full-lock U-turn in a chamber (as the verifier flies it): start on the near side at lateral offsets, fly straight a while, then hold full lock until reversed
export function uTurn(c, v, Rt, clr) { const a = [c.nx, c.nz], p = [a[1], -a[0]], w = c.R; let best = null;
  for (let oi = -6; oi <= 6; oi++) { const o = oi / 6 * (w - 1); for (const f of [0, .2, .4, .6, .8, 1]) { for (const sg of [1, -1]) { const u0 = -(c.hl + w * .6), x0 = c.x + a[0] * u0 + p[0] * o, z0 = c.z + a[1] * u0 + p[1] * o; if (clr(x0, c.y, z0) < 1.5) continue;
    const s = { x: x0, y: c.y, z: z0, yaw: Math.atan2(a[0], a[1]), v, Rt, turn: 0, climb: 0, vy: 0 }, st = f * (2 * c.hl + w * 1.2) / v, dt = 1 / 60; let minC = 1e9, rev = -1;
    for (let t = 0; t < 14; t += dt) { const lock = t >= st && rev < 0; step(s, lock ? sg : 0, (c.y - s.y) * .3, dt); minC = Math.min(minC, clr(s.x, s.y, s.z)); if (rev < 0 && t > st && Math.cos(s.yaw - Math.atan2(a[0], a[1])) < -.995) rev = t; if (rev >= 0 && t > rev + .6) break; }
    if (rev >= 0 && (!best || minC > best.minC)) best = { minC, o, f, sg }; } } }
  return best || { minC: -99 }; }
