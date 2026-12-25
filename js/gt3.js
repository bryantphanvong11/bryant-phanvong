// A smooth 911 GT3 RS, modelled in code and in metres. x runs to the nose, y up, z to the car's side.
// The blocks build the car first, then hand over to this one.
import { TAU, rgb, sm, lerp } from "./kit.js";
import { curve, HOOD, SIDE, ROOF, HALF } from "./scenes.js";
const PAINT = 0, MATTE = 1, METAL = 2, GLOSS = 3, LAMP = 4, CARBON = 5, TAIL = 6;
const K = 0x14161c, STEEL = 0xb4bac6, DARK = 0x3a3e4a, GOLD = 0xc79a4b, RUBBER = 0x15161a, RED = 0xd3211b, YEL = 0xf2b807, ALU = 0xd6dae2;
const FX = 1.27, RX = -1.19, FR = 0.345, RR = 0.36;

function modeller() {
  const V = [], I = [], parts = []; let cur;
  const part = (name, off, opt = {}) => { cur = { name, off, start: I.length, count: 0, delay: 0, ...opt }; parts.push(cur); };
  const vert = (p, n, c, m) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); return V.length / 10 - 1; };
  const tri = (a, b, c) => { I.push(a, b, c); cur.count += 3; };
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i]);
  const quad = (p, col, m) => { const n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))), c = rgb(col), v = p.map(q => vert(q, n, c, m)); tri(v[0], v[1], v[2]); tri(v[0], v[2], v[3]); };
  // spin a [radius, along] outline around an axis
  const lathe = (outline, at, axis, col, m = METAL, seg = 40) => { const c = rgb(col), put = (r, h, a) => axis === "z" ? [Math.cos(a) * r, Math.sin(a) * r, h] : axis === "x" ? [h, Math.cos(a) * r, Math.sin(a) * r] : [Math.sin(a) * r, h, Math.cos(a) * r];
    for (let k = 0; k < outline.length - 1; k++) { const [r0, h0] = outline[k], [r1, h1] = outline[k + 1], l = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / l, nh = -(r1 - r0) / l, row = [];
      for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, n = put(nr, nh, a); row.push(vert(put(r0, h0, a).map((v, j) => v + at[j]), n, c, m), vert(put(r1, h1, a).map((v, j) => v + at[j]), n, c, m)); }
      for (let i = 0; i < seg; i++) { const q = i * 2; tri(row[q], row[q + 1], row[q + 3]); tri(row[q], row[q + 3], row[q + 2]); } } };
  const tube = (pts, r, col, m = METAL, seg = 10) => { const c = rgb(col); let prev, u = [0, 0, 1]; pts.forEach((p, i) => { const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); let s = cross(t, Math.abs(t[2]) > 0.95 ? [0, 1, 0] : u); s = unit(s); const w = cross(t, s), ring = []; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, n = s.map((v, j) => v * Math.cos(a) + w[j] * Math.sin(a)); ring.push(vert(p.map((v, j) => v + n[j] * r), n, c, m)); } if (prev) for (let k = 0; k < seg; k++) { tri(prev[k], ring[k], ring[k + 1]); tri(prev[k], ring[k + 1], prev[k + 1]); } prev = ring; }); };
  // push a side-view outline through the car's width, then turn it
  const slab = (poly, z0, z1, col, m = MATTE, side = m) => { const c = rgb(col), n = poly.length; for (const [z, s] of [[z0, -1], [z1, 1]]) { const v = poly.map(([x, y]) => vert([x, y, z], [0, 0, s], c, side)); for (let i = 1; i < n - 1; i++) tri(v[0], v[i], v[i + 1]); } for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; quad([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], col, m); } };
  const box = (x, y, z, w, h, d, col, m = MATTE) => { const b = Math.min(w, h, d) * 0.18, f = [[-w / 2 + b, -h / 2], [w / 2 - b, -h / 2], [w / 2, -h / 2 + b], [w / 2, h / 2 - b], [w / 2 - b, h / 2], [-w / 2 + b, h / 2], [-w / 2, h / 2 - b], [-w / 2, -h / 2 + b]].map(([a, q]) => [a + x, q + y]); slab(f, z - d / 2, z + d / 2, col, m); };
  // a curved sheet from a function of two numbers, normals taken from its slope
  const sheet = (f, us, vs, col, m, keep) => { const c = rgb(col), e = 1e-3, g = []; for (const u of us) for (const v of vs) { const du = sub(f(u + e, v), f(u - e, v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); let n = unit(cross(du, dv)); const p = f(u, v); g.push(vert(p, n, c, m)); }
    const w = vs.length; for (let i = 0; i < us.length - 1; i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k; if (keep && !keep(us[i], us[i + 1])) continue; tri(g[a], g[a + w], g[a + w + 1]); tri(g[a], g[a + w + 1], g[a + 1]); } };
  return { V, I, parts, part, quad, lathe, tube, slab, box, sheet, vert, tri, unit };
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// body section at x: v runs from the sill (0) up and over to the centre line (1)
const topAt = (x, z) => lerp(curve(HOOD, x), curve(SIDE, x), sm(0.4, 0.74, z));
function skin(x, v, s) {
  const w = curve(HALF, x), mid = Math.min(0.5, 0.12 + (curve(HOOD, x) - 0.12) * 0.6);
  if (v < 0.16) { const y = lerp(0.12, mid, v / 0.16); return [x, y, s * (w - Math.pow(Math.max(0, 1 - v / 0.16), 2) * 0.05)]; }
  const t = (v - 0.16) / 0.84, a = Math.PI / 2 * (t * t * (3 - 2 * t)), z = w * Math.pow(Math.max(0, Math.cos(a)), 0.42);
  return [x, mid + (topAt(x, z) - mid) * Math.pow(Math.max(0, Math.sin(a)), 0.42), s * z];
}
const CAB = [[-1.85, 0.42], [-1.5, 0.52], [-1.1, 0.64], [-0.6, 0.735], [0, 0.765], [0.5, 0.755], [0.9, 0.7]];
function dome(x, v, s) {
  const w = curve(CAB, x), t = v, a = Math.PI / 2 * (t * t * (3 - 2 * t)), base = 0.84, top = Math.max(base + 0.002, curve(ROOF, x) + (x < -1.2 ? 0.01 : 0)), h = Math.pow(Math.max(0, Math.sin(a)), 0.62);
  return [x, base + (top - base) * h, s * w * Math.pow(Math.max(0, Math.cos(a)), 0.5) * (1 - 0.2 * h * (top - base) / 0.47)];
}

export function modelCar() {
  const g = modeller(), { part, quad, lathe, tube, slab, box, sheet } = g;
  const vs = range(0, 1, 50), both = [1, -1];
  // painted panels: the same skin, cut along the real shut lines. clip = [x0, x1, y0, y1, |z|0, |z|1]
  const panel = (name, off, x0, x1, clip, sides, opt = {}) => { part(name, off, { clip, arch: 1, skin: 1, ...opt }); for (const s of sides) sheet((x, v) => skin(x, v, s), range(x0, x1, Math.max(4, Math.round((x1 - x0) / 0.025))), vs, 0xffffff, PAINT); };
  const cap = (x, bulge) => { for (const s of both) sheet((r, v) => { const p = skin(x, v, s), k = 1 - r; return [x + bulge * (1 - k * k), p[1], p[2] * k]; }, range(0, 0.999, 10), vs, 0xffffff, PAINT); };
  panel("Front bumper", [0.95, -0.05, 0], 1.96, 2.28, [1.98, 9, 0, 9, 0, 9], both); cap(2.28, 0.025);
  panel("Hood, with its two big air outlets", [0.55, 0.85, 0], 0.6, 2, [0.62, 1.98, 0, 9, 0, 0.52], both);
  panel("Front fender, vented to let air out of the wheel arch", [0.45, 0.35, 0.75], 0.58, 2, [0.6, 1.98, 0, 9, 0.52, 9], [1]);
  panel("Front fender, vented to let air out of the wheel arch", [0.45, 0.35, -0.75], 0.58, 2, [0.6, 1.98, 0, 9, 0.52, 9], [-1]);
  panel("Door", [0.05, 0.1, 0.95], -0.38, 0.62, [-0.36, 0.6, 0.22, 9, 0.6, 9], [1]); panel("Door", [0.05, 0.1, -0.95], -0.38, 0.62, [-0.36, 0.6, 0.22, 9, 0.6, 9], [-1]);
  panel("Side sill", [0, -0.3, 0.5], -0.4, 0.62, [-0.36, 0.6, 0, 0.22, 0.4, 9], [1]); panel("Side sill", [0, -0.3, -0.5], -0.4, 0.62, [-0.36, 0.6, 0, 0.22, 0.4, 9], [-1]);
  panel("Rear quarter panel, with the side intake", [-0.45, 0.4, 0.75], -2.04, -0.34, [-2.02, -0.36, 0, 9, 0.55, 9], [1]); panel("Rear quarter panel, with the side intake", [-0.45, 0.4, -0.75], -2.04, -0.34, [-2.02, -0.36, 0, 9, 0.55, 9], [-1]);
  panel("Engine lid", [-0.75, 0.8, 0], -2.04, -1.18, [-2.02, -1.2, 0, 9, 0, 0.55], both);
  panel("Rear bumper", [-0.95, -0.05, 0], -2.3, -2, [-9, -2.02, 0, 9, 0, 9], both); cap(-2.3, -0.03);
  const cabin = (name, off, x0, x1, clip, sides) => { part(name, off, { clip, skin: 1 }); for (const s of sides) sheet((x, v) => dome(x, v, s), range(x0, x1, Math.round((x1 - x0) / 0.025)), vs, 0xffffff, PAINT); };
  cabin("Carbon roof", [-0.05, 1.05, 0], -0.64, 0.2, [-0.62, 0.18, 0, 9, 0, 0.52], both);
  cabin("Windshield", [0.45, 0.95, 0], 0.16, 0.9, [0.18, 0.9, 0, 9, 0, 0.52], both);
  cabin("Rear window", [-0.4, 0.95, 0], -1.85, -0.6, [-1.85, -0.62, 0, 9, 0, 0.52], both);
  cabin("Side window and door frame", [0.05, 0.55, 0.8], -1.85, 0.9, [-1.85, 0.9, 0, 9, 0.52, 9], [1]); cabin("Side window and door frame", [0.05, 0.55, -0.8], -1.85, 0.9, [-1.85, 0.9, 0, 9, 0.52, 9], [-1]);

  for (const s of both) {
    part("LED headlight", [0.95, 0.5, s * 0.35], { lamp: 1 });
    { const c = [1.79, 0.745, s * 0.665], tilt = p => { const [x, y, z] = p, a = 0.5; return [c[0] + x * Math.cos(a) + y * Math.sin(a), c[1] - x * Math.sin(a) + y * Math.cos(a), c[2] + z]; };
      const bowl = (rx, rz, h, y0, col, m) => { const us = range(0, 1, 9), as = range(0, 1, 40); sheet((u, v) => { const a = v * TAU, r = Math.min(1, Math.max(0, u)); return tilt([Math.cos(a) * r * rx, y0 + h * Math.sqrt(Math.max(0, 1.0001 - r * r)), Math.sin(a) * r * rz * s]); }, us, as, col, m); };
      bowl(0.185, 0.135, 0.042, -0.008, 0x0c0e13, GLOSS); const ring = range(0, TAU, 40).map(a => tilt([Math.cos(a) * 0.175, 0.012, Math.sin(a) * 0.126])); tube(ring, 0.007, STEEL, METAL, 6);
      for (const [x, z] of [[0.065, 0.05], [0.065, -0.05], [-0.06, 0.05], [-0.06, -0.05]]) { const p = tilt([x, 0.02, z]); lathe([[0.032, 0], [0.032, 0.009], [0.0, 0.014]], p, "y", 0xf4f8ff, LAMP, 20); } }
  }
  for (const s of both) { part("Door mirror", [0.35, 0.65, s * 0.9]); const z = s * 0.96; tube([[0.5, 0.92, s * 0.83], [0.52, 0.97, s * 0.88], [0.53, 1, z - s * 0.03]], 0.014, K, CARBON); sheet((u, v) => { const a = v * TAU, b = (u - 0.5) * Math.PI; return [0.54 + Math.cos(a) * Math.cos(b) * 0.055, 1.02 + Math.sin(a) * Math.cos(b) * 0.058, z + Math.sin(b) * 0.105]; }, range(0.01, 0.99, 16), range(0, 1, 24), 0xffffff, PAINT); box(0.485, 1.02, z, 0.012, 0.085, 0.16, 0x9fb4cc, GLOSS); }
  // aero
  part("Front splitter", [1.15, -0.3, 0]); { const e = range(-0.86, 0.86, 30); for (let i = 0; i < 30; i++) { const f = z => 2.4 - Math.pow(Math.abs(z) / 0.9, 2.6) * 0.42, a = e[i], b = e[i + 1]; for (const [y, d] of [[0.115, 1], [0.095, -1]]) quad(d > 0 ? [[1.8, y, a], [1.8, y, b], [f(b), y, b], [f(a), y, a]] : [[1.8, y, b], [1.8, y, a], [f(a), y, a], [f(b), y, b]], K, CARBON); quad([[f(a), 0.095, a], [f(b), 0.095, b], [f(b), 0.115, b], [f(a), 0.115, a]], K, CARBON); } for (const z of [-0.86, 0.86]) box(1.95, 0.15, z, 0.24, 0.1, 0.012, K, CARBON); }
  part("Rear diffuser", [-1.15, -0.35, 0]); quad([[-1.75, 0.11, -0.72], [-2.36, 0.27, -0.72], [-2.36, 0.27, 0.72], [-1.75, 0.11, 0.72]], K, CARBON); for (const z of range(-0.66, 0.66, 6)) slab([[-1.8, 0.1], [-2.38, 0.1], [-2.38, 0.29], [-2.3, 0.29]], z - 0.007, z + 0.007, K, CARBON);
  part("Full-width light bar", [-1.25, 0.25, 0]); { const pts = range(-0.74, 0.74, 40).map(z => [-2.33 + Math.pow(Math.abs(z) / 0.74, 6) * 0.035, 0.665, z]); tube(pts, 0.013, 0xff2418, TAIL, 8); }
  const foil = (x0, y0, len, thick, up) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([x0 - t * len, y0 + up * t * t + thick * Math.sqrt(t) * (1 - t) * 1.6]); } for (let i = 9; i > 0; i--) { const t = i / 10; p.push([x0 - t * len, y0 + up * t * t - thick * Math.sqrt(t) * (1 - t) * 1.1]); } return p; };
  const plane = (poly, z0, z1, col, m) => { const c = rgb(col), n = poly.length; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], nn = g.unit([b[1] - a[1], a[0] - b[0], 0]).map(v => -v), q = [[...a, z0], [...b, z0], [...b, z1], [...a, z1]].map(p => g.vert(p, nn, c, m)); g.tri(q[0], q[1], q[2]); g.tri(q[0], q[2], q[3]); } };
  part("Rear wing, taller than the roof", [-0.85, 0.95, 0]); plane(foil(-1.84, 1.405, 0.33, 0.045, 0.035), -0.91, 0.91, K, CARBON);
  for (const s of both) { slab([[-1.8, 1.36], [-1.86, 1.47], [-2.32, 1.57], [-2.4, 1.5], [-2.38, 1.24], [-2.22, 1.22]], s * 0.915 - 0.008, s * 0.915 + 0.008, 0xffffff, PAINT); }
  part("Swan-neck wing mounts", [-0.8, 0.6, 0]); for (const s of both) { const pts = [[-1.66, 0.9], [-1.69, 1.1], [-1.72, 1.3], [-1.78, 1.43], [-1.88, 1.485], [-1.98, 1.47], [-2.02, 1.44]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], w = i < 3 ? 0.055 : 0.035, dx = b[1] - a[1], dy = a[0] - b[0], l = Math.hypot(dx, dy); slab([[a[0] - dx / l * w / 2, a[1] - dy / l * w / 2], [a[0] + dx / l * w / 2, a[1] + dy / l * w / 2], [b[0] + dx / l * w / 2, b[1] + dy / l * w / 2], [b[0] - dx / l * w / 2, b[1] - dy / l * w / 2]], s * 0.36 - 0.009, s * 0.36 + 0.009, K, CARBON); } }
  part("DRS flap. It flattens to cut drag on a straight", [-1.2, 1.15, 0], { flap: 1 }); plane(foil(-2.14, 1.475, 0.23, 0.028, 0.06), -0.9, 0.9, 0xffffff, PAINT);
  for (const s of both) for (const [ax, r, y, dx, dy] of [[FX, 0.385, FR, 0.45, 0.35], [RX, 0.405, RR, -0.45, 0.4]]) { part(ax > 0 ? "Front fender, vented to let air out of the wheel arch" : "Rear quarter panel, with the side intake", [dx, dy, s * 0.75], { trim: 1 }); tube(range(-0.35, Math.PI + 0.35, 34).map(a => { const x = ax + Math.cos(a) * r; return [x, y + Math.sin(a) * r, s * (curve(HALF, x) - Math.pow(Math.max(0, (0.5 - y - Math.sin(a) * r)) / 0.38, 2) * 0.05 + 0.002)]; }), 0.013, 0xffffff, PAINT, 8); }

  // wheels, brakes and suspension at each corner
  [[FX, 1], [FX, -1], [RX, 1], [RX, -1]].forEach(([ax, s], n) => {
    const front = n < 2, R = front ? FR : RR, wd = front ? 0.275 : 0.335, zo = s * (front ? 0.905 : 0.945), rim = R - 0.075, hub = [ax, R, zo], out = front ? 0.35 : -0.35;
    part(front ? "20-inch front wheel, 275 tire" : "21-inch rear wheel, 335 tire", [out, -0.05, s * 1.3], { hub, spin: 1 });
    const L = (o, c, m, seg) => lathe(o.map(([r, h]) => [r, -s * h]).slice()[s > 0 ? "reverse" : "slice"](), [0, 0, 0], "z", c, m, seg);
    L([[rim + 0.004, 0.012], [R - 0.045, -0.006], [R - 0.018, 0.004], [R, 0.03], [R, 0.075], [R - 0.008, 0.078], [R - 0.008, 0.086], [R, 0.089], [R, wd - 0.089], [R - 0.008, wd - 0.086], [R - 0.008, wd - 0.078], [R, wd - 0.075], [R, wd - 0.03], [R - 0.02, wd], [rim, wd - 0.01]], RUBBER, MATTE, 64);
    L([[rim + 0.004, 0.012], [rim - 0.012, 0.008], [rim - 0.018, 0.02], [rim - 0.022, wd * 0.5], [rim - 0.03, wd - 0.02]], GOLD, METAL, 64);
    for (let a = 0; a < 7; a++) for (const q of [-1, 1]) { const a0 = a / 7 * TAU + q * 0.09, a1 = a / 7 * TAU + q * 0.2, r0 = 0.045, r1 = rim - 0.014, W = 0.0135, z0 = -s * 0.055, z1 = -s * 0.016, p = (r, t, o, z) => [Math.cos(t) * r - Math.sin(t) * o, Math.sin(t) * r + Math.cos(t) * o, z], f = d => [p(r0, a0, -W * 1.3, z0 - s * d), p(r1, a1, -W, z1 - s * d), p(r1, a1, W, z1 - s * d), p(r0, a0, W * 1.3, z0 - s * d)], A = f(0), B = f(0.03); const face = s > 0 ? A : [...A].reverse(); quad(face, GOLD, METAL); quad([A[0], B[0], B[1], A[1]], GOLD, METAL); quad([A[3], A[2], B[2], B[3]], GOLD, METAL); }
    L([[0.0, 0.01], [0.03, 0.012], [0.036, 0.022], [0.036, 0.05], [0.062, 0.055], [0.066, 0.09]], s > 0 ? 0x1c4fd8 : RED, METAL, 6);
    part("Brake disc, drilled and vented", [out * 0.75, 0, s * 0.8], { hub: [ax, R, zo - s * 0.12], spin: 1 });
    const D = front ? 0.204 : 0.195; for (const h of [0, 0.022]) L([[0.105, h], [D, h]], 0x9aa0ac, METAL, 56); L([[D, 0], [D, 0.022]], 0x6e7480, METAL, 56); L([[0.0, -0.02], [0.105, -0.02], [0.105, 0.0]], DARK, METAL, 30); for (let k = 0; k < 14; k++) for (let j = 0; j < 3; j++) { const t = k / 14 * TAU + j * 0.13, r = 0.125 + j * 0.028; lathe([[0.0055, 0], [0, 0]], [Math.cos(t) * r, Math.sin(t) * r, s * 0.0015], "z", 0x16181d, MATTE, 8); }
    part(front ? "Six-piston brake caliper" : "Four-piston brake caliper", [out * 0.75, 0.32, s * 0.72]); { const dir = front ? 1 : -1, cz = zo - s * 0.128, A = range(-0.42, 0.42, 10).map(a => (front ? Math.PI : 0) + a), p = []; for (const a of A) p.push([ax + Math.cos(a) * (D + 0.022), R + Math.sin(a) * (D + 0.022)]); for (const a of [...A].reverse()) p.push([ax + Math.cos(a) * (D - 0.07), R + Math.sin(a) * (D - 0.07)]); for (let i = 0; i < 10; i++) slab([p[i], p[i + 1], p[20 - i], p[21 - i]], cz - 0.05, cz + 0.05, YEL, GLOSS); }
    part("Coil spring and damper", [out * 0.55, 0.45, s * 0.36]); { const b = [ax, 0.3, s * 0.62], t = [ax - 0.03, 0.78, s * 0.52], at = k => b.map((v, j) => lerp(v, t[j], k)); tube([at(0), at(0.55)], 0.026, YEL, GLOSS, 14); tube([at(0.5), at(1)], 0.012, ALU, METAL, 10); tube(range(0.18, 0.92, 150).map(k => { const a = k * 58, c = at(k); return [c[0] + Math.cos(a) * 0.052, c[1], c[2] + Math.sin(a) * 0.052]; }), 0.0085, RED, GLOSS, 7); lathe([[0.02, -0.01], [0.07, -0.01], [0.07, 0.01], [0.0, 0.02]], t, "y", STEEL, METAL, 24); }
    part("Control arms", [out * 0.4, -0.22, s * 0.42]); for (const [y, r] of [[0.24, 0.014], [0.47, 0.011]]) { tube([[ax + 0.2, y, s * 0.36], [ax, y - 0.01, s * 0.72], [ax - 0.2, y, s * 0.36]], r, STEEL, METAL, 8); } tube([[ax - 0.11, 0.33, s * 0.3], [ax - 0.09, 0.33, s * 0.72]], 0.009, DARK, METAL, 8); lathe([[0.03, -0.06], [0.05, -0.04], [0.05, 0.04], [0.03, 0.06]], [ax, R, s * 0.72], "z", STEEL, METAL, 20);
  });

  // engine and drivetrain
  part("4.0-litre flat-six engine", [-0.15, 0.5, 0]); box(-1.6, 0.42, 0, 0.56, 0.24, 0.3, 0x9aa1ae, METAL); box(-1.6, 0.31, 0, 0.5, 0.08, 0.36, DARK, METAL);
  for (const s of both) { for (let k = 0; k < 3; k++) { const x = -1.42 - k * 0.18, o = []; for (let i = 0; i < 9; i++) { const h = 0.15 + i * 0.016; o.push([0.078, h], [0.078, h + 0.007], [0.066, h + 0.008], [0.066, h + 0.015]); } lathe(s > 0 ? o : o.map(([r, h]) => [r, -h]).reverse(), [x, 0.42, 0], "z", ALU, METAL, 28); } box(-1.6, 0.42, s * 0.355, 0.58, 0.19, 0.12, DARK, METAL); box(-1.6, 0.42, s * 0.42, 0.5, 0.13, 0.03, RED, GLOSS); for (let k = 0; k < 3; k++) lathe([[0.016, 0], [0.016, 0.02], [0, 0.022]].map(([r, h]) => [r, s * h]), [-1.42 - k * 0.18, 0.42, s * 0.434], "z", K, MATTE, 14); }
  lathe([[0.0, -1.9], [0.075, -1.9], [0.075, -1.885], [0.02, -1.885]].reverse(), [0, 0.46, 0], "x", STEEL, METAL, 30); lathe([[0.05, -1.915], [0.05, -1.895]].reverse(), [0, 0.36, 0.13], "x", DARK, METAL, 24); lathe([[0.04, -1.915], [0.04, -1.895]].reverse(), [0, 0.52, -0.13], "x", DARK, METAL, 24);
  part("Intake, one throttle for each cylinder", [-0.2, 0.92, 0]); for (const s of both) { tube([[-1.32, 0.66, s * 0.1], [-1.6, 0.67, s * 0.1], [-1.88, 0.66, s * 0.1]], 0.055, K, CARBON, 20); for (const x of [-1.32, -1.88]) lathe([[0, -0.012], [0.055, -0.012], [0.055, 0.012], [0, 0.012]], [x, 0.66, s * 0.1], "x", STEEL, METAL, 20); for (let k = 0; k < 3; k++) { const x = -1.42 - k * 0.18; tube([[x, 0.64, s * 0.12], [x, 0.625, s * 0.2], [x, 0.56, s * 0.25], [x, 0.5, s * 0.26]], 0.03, ALU, METAL, 14); } } tube([[-1.6, 0.67, -0.1], [-1.6, 0.7, 0], [-1.6, 0.67, 0.1]], 0.04, RED, GLOSS, 14);
  part("Exhaust headers and mufflers", [-0.75, -0.2, 0]); for (const s of both) { for (let k = 0; k < 3; k++) { const x = -1.42 - k * 0.18; tube([[x, 0.33, s * 0.26], [x, 0.25, s * 0.3], [x - 0.06, 0.22, s * 0.36], [-1.95, 0.24, s * 0.4]], 0.019, 0xb08f6a, METAL, 10); } tube([[-1.95, 0.24, s * 0.4], [-2.04, 0.28, s * 0.38], [-2.08, 0.32, s * 0.3]], 0.035, 0xb08f6a, METAL, 14); } tube([[-2.1, 0.36, -0.42], [-2.1, 0.36, 0.42]], 0.085, STEEL, METAL, 26); for (const z of [-0.42, 0.42]) lathe([[0, -0.01], [0.085, -0.01], [0.085, 0.01], [0, 0.01]], [-2.1, 0.36, z], "z", STEEL, METAL, 26);
  part("Twin titanium tailpipes", [-1.4, 0.0, 0]); for (const z of [-0.075, 0.075]) { lathe([[0.034, -2.1], [0.048, -2.2], [0.052, -2.4], [0.047, -2.4], [0.043, -2.2]].reverse(), [0, 0.41, z], "x", 0xc9ced8, METAL, 28); lathe([[0.0, -2.26], [0.045, -2.26]], [0, 0.41, z], "x", 0x0a0b0d, MATTE, 20); }
  part("Seven-speed PDK gearbox", [0.1, -0.1, 0]); lathe([[0.0, -0.62], [0.09, -0.62], [0.11, -0.72], [0.13, -0.95], [0.135, -1.05], [0.19, -1.2], [0.2, -1.3], [0, -1.3]].reverse(), [0, 0.36, 0], "x", 0xa7adb9, METAL, 26); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; tube([[-0.74, 0.36 + Math.cos(a) * 0.115, Math.sin(a) * 0.115], [-1.18, 0.36 + Math.cos(a) * 0.185, Math.sin(a) * 0.185]], 0.008, STEEL, METAL, 6); }
  part("Drive shafts", [0.05, -0.32, 0]); for (const s of both) { tube([[RX, 0.35, s * 0.18], [RX, RR, s * 0.72]], 0.018, STEEL, METAL, 12); for (const z of [0.24, 0.64]) lathe([[0.02, -0.05], [0.05, -0.03], [0.045, -0.01], [0.05, 0.01], [0.035, 0.05]], [RX, 0.352, s * z], "z", K, MATTE, 18); }
  // cabin
  part("Carbon bucket seats", [0, 0.5, 0]); for (const z of [-0.34, 0.34]) { slab([[0.24, 0.27], [0.27, 0.34], [-0.12, 0.31], [-0.22, 0.36], [-0.4, 0.92], [-0.42, 1.08], [-0.5, 1.08], [-0.49, 0.9], [-0.3, 0.27], [-0.2, 0.22]], z - 0.19, z + 0.19, K, CARBON); slab([[0.22, 0.345], [-0.12, 0.325], [-0.2, 0.36], [-0.2, 0.385], [-0.11, 0.35], [0.22, 0.37]], z - 0.13, z + 0.13, 0x23262f, MATTE); slab([[-0.215, 0.38], [-0.385, 0.92], [-0.365, 0.925], [-0.195, 0.385]], z - 0.12, z + 0.12, RED, MATTE); for (const q of [-1, 1]) { slab([[0.2, 0.33], [0.22, 0.4], [-0.1, 0.41], [-0.2, 0.36]], z + q * 0.19 - 0.02, z + q * 0.19 + 0.02, K, CARBON); slab([[-0.2, 0.4], [-0.1, 0.5], [-0.3, 0.86], [-0.42, 0.9]], z + q * 0.19 - 0.02, z + q * 0.19 + 0.02, K, CARBON); } }
  part("Dashboard and steering wheel", [0.3, 0.6, 0]); slab([[0.86, 0.8], [0.6, 0.86], [0.5, 0.8], [0.5, 0.66], [0.62, 0.6], [0.86, 0.6]], -0.66, 0.66, 0x20232b, MATTE); box(0.5, 0.76, 0.34, 0.03, 0.1, 0.34, 0x0a0c11, GLOSS); for (let k = -1; k < 2; k++) lathe([[0.04, 0.478], [0.036, 0.478]].reverse(), [0, 0.76, 0.34 + k * 0.1], "x", k ? STEEL : YEL, METAL, 24); box(0.5, 0.74, 0, 0.02, 0.11, 0.24, 0x24406f, GLOSS); tube(range(0, TAU, 40).map(a => [0.34 - Math.sin(a) * 0.05, 0.74 + Math.sin(a) * 0.16, 0.34 + Math.cos(a) * 0.17]), 0.015, K, MATTE, 10); for (const a of [0, Math.PI, -Math.PI / 2]) tube([[0.36, 0.74, 0.34], [0.34 - Math.sin(a) * 0.05, 0.74 + Math.sin(a) * 0.15, 0.34 + Math.cos(a) * 0.16]], 0.013, STEEL, METAL, 8); tube([[0.34, 0.74, 0.34], [0.56, 0.7, 0.34]], 0.03, K, MATTE, 14); lathe([[0, 0.325], [0.045, 0.33], [0.045, 0.36]].reverse(), [0, 0.74, 0.34], "x", YEL, GLOSS, 24); box(0.2, 0.4, 0, 0.7, 0.16, 0.18, 0x20232b, MATTE); tube([[0.22, 0.48, 0], [0.2, 0.58, 0]], 0.022, K, MATTE, 12);
  part("Roll cage", [-0.15, 0.78, 0]); { const hoop = [[-0.6, 0.3, -0.58], [-0.6, 0.9, -0.57], [-0.6, 1.1, -0.48], [-0.6, 1.17, -0.34], [-0.6, 1.17, 0.34], [-0.6, 1.1, 0.48], [-0.6, 0.9, 0.57], [-0.6, 0.3, 0.58]]; tube(hoop, 0.02, RED, GLOSS, 12); tube([[-0.6, 1.14, -0.4], [-0.6, 0.35, 0.56]], 0.016, RED, GLOSS, 10); tube([[-0.6, 1.14, 0.4], [-0.6, 0.35, -0.56]], 0.016, RED, GLOSS, 10); for (const s of both) tube([[-0.6, 1.12, s * 0.45], [-1.15, 0.72, s * 0.42]], 0.018, RED, GLOSS, 10); tube([[-0.6, 0.74, -0.57], [-0.6, 0.74, 0.57]], 0.014, RED, GLOSS, 10); }
  // front end and floor
  part("Centre radiator", [0.62, 0.12, 0]); box(1.93, 0.36, 0, 0.07, 0.3, 0.92, DARK, METAL); for (let k = 0; k < 13; k++) box(1.97, 0.23 + k * 0.0215, 0, 0.012, 0.007, 0.86, STEEL, METAL); for (const s of both) { box(1.93, 0.36, s * 0.48, 0.09, 0.32, 0.05, K, MATTE); lathe([[0.12, 1.88], [0.12, 1.895], [0.105, 1.895]].reverse(), [0, 0.36, s * 0.23], "x", K, MATTE, 28); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; tube([[1.885, 0.36, s * 0.23], [1.885, 0.36 + Math.cos(a) * 0.105, s * 0.23 + Math.sin(a) * 0.105]], 0.009, K, MATTE, 6); } }
  part("Fuel tank", [0.3, 0.4, 0]); box(0.98, 0.42, 0, 0.36, 0.3, 0.86, 0x2a2d36, MATTE); lathe([[0, 0], [0.05, 0], [0.05, 0.03], [0, 0.034]].map(([r, h]) => [r, h]).reverse(), [0.98, 0.57, 0.3], "y", RED, GLOSS, 20); for (const z of [-0.24, 0.12]) box(0.98, 0.42, z, 0.375, 0.315, 0.03, STEEL, METAL);
  part("Battery", [0.45, 0.62, 0]); box(1.42, 0.45, 0.1, 0.18, 0.16, 0.28, K, MATTE); box(1.42, 0.535, 0.1, 0.17, 0.015, 0.27, 0x1c4fd8, GLOSS); for (const [z, c] of [[0.01, RED], [0.19, STEEL]]) lathe([[0.012, 0], [0.012, 0.03], [0, 0.03]], [1.37, 0.54, z], "y", c, METAL, 12);
  part("Floor and chassis", [0, -0.42, 0]); slab([[1.9, 0.1], [1.9, 0.14], [-1.75, 0.14], [-1.75, 0.1]], -0.6, 0.6, 0x24272f, MATTE); for (const s of both) { box(0.1, 0.2, s * 0.66, 1.7, 0.14, 0.12, 0x8f96a4, METAL); tube([[0.95, 0.24, s * 0.4], [1.5, 0.26, s * 0.34], [1.88, 0.26, s * 0.34]], 0.03, 0x8f96a4, METAL, 10); tube([[-0.75, 0.24, s * 0.5], [-1.2, 0.22, s * 0.34], [-1.95, 0.24, s * 0.34]], 0.03, 0x8f96a4, METAL, 10); } box(0.86, 0.45, 0, 0.03, 0.6, 1.2, 0x8f96a4, METAL); box(-0.76, 0.42, 0, 0.03, 0.5, 1.2, 0x8f96a4, METAL);
  for (const s of both) { part("Wheel-arch liner", [0, -0.18, s * 0.22]); for (const [ax, r, y] of [[FX, 0.375, FR], [RX, 0.395, RR]]) sheet((u, v) => { const a = lerp(-0.68, Math.PI + 0.68, v); return [ax + Math.cos(a) * r, y + Math.sin(a) * r, s * (u > 0.8 ? curve(HALF, ax + Math.cos(a) * r) - 0.008 : u)]; }, [0.5, 0.7, 0.88], range(0, 1, 36), 0x101217, MATTE); }

  // outer panels go first, then what they were hiding
  g.parts.forEach((p, i) => { p.delay = (p.skin ? 0 : 0.18) + (/fender,|quarter/.test(p.name) ? 0 : (i % 7) * 0.025); if (p.trim) p.delay = 0; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = p.start; k < p.start + p.count; k++) for (let j = 0; j < 3; j++) { const v = g.V[g.I[k] * 10 + j]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); }
    if (p.clip) { a[0] = Math.max(a[0], p.clip[0]); b[0] = Math.min(b[0], p.clip[1]); if (a[2] >= 0) a[2] = Math.max(a[2], p.clip[4]); if (b[2] <= 0) b[2] = Math.min(b[2], -p.clip[4]); a[1] = Math.max(a[1], p.clip[2]); b[1] = Math.min(b[1], p.clip[3]); } p.rad = Math.hypot(...a.map((v, j) => b[j] - v)) / 2 + 0.02; p.mid = a.map((v, j) => (v + b[j]) / 2 + (p.hub ? p.hub[j] : 0)); });
  return { verts: new Float32Array(g.V), index: new Uint32Array(g.I), parts: g.parts };
}

// Everything printed on the skin: glass, vents, shut lines, lettering. Clear means paint.
export const AW = 2048, AH = 2060;
function decals() {
  const cv = document.createElement("canvas"); cv.width = AW; cv.height = AH; const c = cv.getContext("2d"), K = "#101217", GL = "#070b14", LINE = "rgba(8,10,14,.85)", k = AW / 4.8;
  const poly = (pts, fill, line, w = 0.008) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = "round"; c.stroke(); } };
  const round = (x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
  // from above, one half: across is x, down is |z| up to 1 m
  c.save(); c.beginPath(); c.rect(0, 0, AW, 860); c.clip(); c.setTransform(k, 0, 0, 860, 2.4 * k, 0);
  poly([[1.66, 0.13], [1.6, 0.4], [1.28, 0.43], [1.2, 0.36], [1.2, 0.13]], K); for (let i = 0; i < 5; i++) poly([[1.27 + i * 0.075, 0.15], [1.25 + i * 0.075, 0.39]], null, "#3b3f4b", 0.012);
  poly([[0.92, 0], [0.9, 0.4], [0.94, 0.5], [1.96, 0.5], [1.975, 0]], null, LINE, 0.007);
  for (let i = 0; i < 8; i++) poly([[1.05 + i * 0.055, 0.64], [1.075 + i * 0.055, 0.64], [1.055 + i * 0.055, 0.83], [1.03 + i * 0.055, 0.83]], K);
  poly([[0.875, 0], [0.86, 0.5], [0.8, 0.64], [0.7, 0.68], [0.55, 0.62], [0.2, 0.5], [0.175, 0.4], [0.165, 0]], K); poly([[0.85, 0], [0.835, 0.46], [0.76, 0.6], [0.56, 0.585], [0.235, 0.475], [0.205, 0.38], [0.195, 0]], GL);
  poly([[0.8, 0.02], [0.79, 0.3]], null, "#262a35", 0.014); poly([[0.12, 0], [0.12, 0.38], [-0.5, 0.39], [-0.58, 0.34], [-0.58, 0]], "#1b1e26");
  poly([[-0.66, 0], [-0.68, 0.44], [-0.8, 0.47], [-1.16, 0.4], [-1.2, 0.34], [-1.2, 0]], K); poly([[-0.71, 0], [-0.73, 0.41], [-0.82, 0.43], [-1.12, 0.37], [-1.15, 0.31], [-1.15, 0]], GL);
  for (let i = 0; i < 8; i++) poly([[-1.27 - i * 0.046, 0.02], [-1.27 - i * 0.046, 0.37 - i * 0.006]], null, K, 0.026); poly([[-1.68, 0.1], [-1.69, 0.44], [-1.95, 0.44], [-1.95, 0.1]], null, LINE, 0.006); c.restore();
  // from the side: across is x, down is height from 1.4 m
  c.save(); c.beginPath(); c.rect(0, 860, AW, 600); c.clip(); c.setTransform(k, 0, 0, -600 / 1.4, 2.4 * k, 860 + 600);
  poly([[-2.4, 0], [2.4, 0], [2.4, 0.165], [1.7, 0.165], [0.8, 0.2], [-0.7, 0.2], [-1.7, 0.18], [-2.4, 0.33]], K);
  poly([[0.66, 0.905], [0.52, 1.03], [0.2, 1.2], [-0.05, 1.235], [-0.35, 1.23], [-0.72, 1.14], [-1.02, 0.99], [-1.06, 0.93], [-0.95, 0.9]], K); poly([[0.6, 0.925], [0.48, 1.03], [0.2, 1.17], [-0.05, 1.205], [-0.27, 1.205], [-0.31, 0.922]], GL); poly([[-0.36, 1.2], [-0.7, 1.11], [-0.97, 0.98], [-0.99, 0.935], [-0.92, 0.922], [-0.4, 0.922]], GL);
  poly([[-0.43, 0.5], [-0.47, 0.82], [-0.6, 0.84], [-0.7, 0.72], [-0.68, 0.5], [-0.6, 0.46]], K); poly([[-0.5, 0.52], [-0.54, 0.79]], null, "#3b3f4b", 0.016); poly([[-0.59, 0.5], [-0.62, 0.77]], null, "#3b3f4b", 0.016);
  poly([[0.88, 0.26], [0.86, 0.6], [0.78, 0.68], [0.71, 0.6], [0.73, 0.28]], K); for (let i = 0; i < 4; i++) poly([[0.73, 0.34 + i * 0.075], [0.86, 0.38 + i * 0.075]], null, "#3b3f4b", 0.012);
  poly([[1.98, 0.17], [2.4, 0.17], [2.4, 0.39], [2.1, 0.41], [2, 0.36]], K); poly([[-1.8, 0.27], [-2.02, 0.29], [-2.03, 0.56], [-1.9, 0.52]], K); poly([[0.6, 0.23], [0.6, 0.9]], null, LINE, 0.009); poly([[-0.36, 0.23], [-0.36, 0.9]], null, LINE, 0.009); poly([[-0.36, 0.225], [0.6, 0.225]], null, LINE, 0.009);
  round(-0.29, 0.735, 0.2, 0.032, 0.014, "rgba(8,10,14,.55)"); poly([[-0.3, 0.6], [0.55, 0.585]], null, "rgba(8,10,14,.16)", 0.012);
  c.save(); c.translate(0.11, 0.285); c.scale(1, -1); c.fillStyle = "#000"; c.font = "italic 900 0.165px Rubik, Arial Black, sans-serif"; c.textAlign = "center"; c.fillText("GT3 RS", 0, 0); c.restore(); c.restore();
  // nose (left tile, one half) and tail (right tile, full width)
  c.save(); c.beginPath(); c.rect(0, 1460, 1024, 600); c.clip(); c.setTransform(1024, 0, 0, -600 / 1.4, 0, 2060);
  poly([[0, 0], [1, 0], [1, 0.15], [0, 0.15]], K); poly([[0, 0.175], [0.44, 0.175], [0.48, 0.34], [0.42, 0.37], [0, 0.37]], K); poly([[0.54, 0.19], [1, 0.19], [1, 0.39], [0.57, 0.37]], K); for (let i = 0; i < 6; i++) poly([[0, 0.2 + i * 0.028], [0.44, 0.2 + i * 0.028]], null, "#30343f", 0.007); c.restore();
  c.save(); c.beginPath(); c.rect(1024, 1460, 1024, 600); c.clip(); c.setTransform(512, 0, 0, -600 / 1.4, 1536, 2060);
  poly([[-1, 0], [1, 0], [1, 0.36], [0.62, 0.33], [0.3, 0.33], [0.26, 0.47], [-0.26, 0.47], [-0.3, 0.33], [-0.62, 0.33], [-1, 0.36]], K); poly([[-0.9, 0.69], [0.9, 0.69], [0.9, 0.642], [-0.9, 0.642]], "#24060a"); round(-0.22, 0.485, 0.44, 0.115, 0.012, "#f3f5fa"); c.save(); c.translate(0, 0.51); c.scale(1, -1); c.fillStyle = "#12235c"; c.font = "800 0.085px Rubik, sans-serif"; c.textAlign = "center"; c.fillText("BRYANT", 0, 0); c.restore();
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) poly([[s * 0.66, 0.4 + i * 0.05], [s * 0.8, 0.42 + i * 0.05]], null, K, 0.02); c.restore();
  return cv;
}

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 col; layout(location=3) in float mat;
uniform mat4 vp; uniform vec2 shift; uniform vec3 off, hub; uniform float turn, scale, lift; out vec3 o, w, nn, c; flat out float m;
void main(){ float s=sin(turn), k=cos(turn); mat3 r=mat3(k,s,0.,-s,k,0.,0.,0.,1.); o=p; nn=r*n; c=col; m=mat; w=(r*p+hub+off-vec3(0.,lift,0.))*scale; gl_Position=vp*vec4(w,1.); gl_Position.xy+=shift*gl_Position.w; }`;
const FS = `#version 300 es
precision highp float; in vec3 o, w, nn, c; flat in float m; uniform sampler2D art; uniform vec3 paint, eye, lo, hi; uniform float show, skin, arch, ink, glow, lit; out vec4 f;
float hash(vec3 v){ v=fract(v*.3183099+.1); v*=17.; return fract(v.x*v.y*v.z*(v.x+v.y+v.z)); }
// a photo studio: soft light overhead, strip lights along the sides, dark floor
float studio(vec3 r){ float e=mix(.1,.5,smoothstep(-.05,.9,r.y)); e+=smoothstep(.55,.72,r.y)*smoothstep(.62,.4,abs(r.z+.12))*1.15; e+=smoothstep(.1,.17,r.y)*smoothstep(.36,.27,r.y)*.55; e*=smoothstep(-.35,.02,r.y)*.85+.15; return e; }
void main(){
  if(m>8.5){ float d=length(vec2(o.x/2.55,o.z/1.2)); f=vec4(0.,0.,0.,1.)*(1.-smoothstep(.45,1.,d)); f=vec4(0.,0.,0.,f.a*.42*show); return; }
  if(hash(floor(o*20.))>show*1.02) discard;
  float az=abs(o.z), seam=9.;
  if(skin>.5){ seam=min(min(min(o.x-lo.x,hi.x-o.x),min(lo.z>0.?az-lo.z:9.,hi.z-az)),o.y-lo.y); if(seam<0.||o.y>hi.y) discard; if(arch>.5&&o.y<.75&&az>.5&&(length(o.xy-vec2(1.27,.345))<.38||length(o.xy-vec2(-1.19,.36))<.4)) discard; }
  vec3 N=normalize(nn), V=normalize(eye-w); 
  bool back=false; if(skin>.5){ vec3 outw=vec3(o.x>1.9?1.:o.x<-2.1?-1.:0.,.7,sign(o.z)*.9); if(dot(N,outw)<0.) N=-N; back=dot(N,V)<-.08; }
  if(dot(N,V)<0.) N=-N;
  float nv=clamp(dot(N,V),0.,1.), dif=.3+.62*clamp(dot(N,normalize(vec3(.3,.8,.45))),0.,1.)+.2*clamp(dot(N,normalize(vec3(-.6,.25,-.7))),0.,1.)+.12*nv; dif*=.72+.28*smoothstep(-1.7,.2,w.y);
  vec3 R=reflect(-V,N); float env=studio(R), fr=.04+.96*pow(1.-nv,5.);
  vec3 b=m<.5?paint:c; float kind=m;
  if(back){ f=vec4(vec3(.075,.08,.095)*(dif+.5),1.); return; }
  if(skin>.5){ vec3 q=abs(N); vec2 uv; if(N.y>.6&&!(q.x>.76)) uv=vec2((o.x+2.4)/4.8,az*860./2060.); else if(q.x>q.z&&o.x>1.7) uv=vec2(az*.5,(1460.+600.*(1.-o.y/1.4))/2060.); else if(q.x>q.z&&o.x<-1.9) uv=vec2(.75+o.z*.25,(1460.+600.*(1.-o.y/1.4))/2060.); else { float x=o.x; bool sign_=x>-.35&&x<.58&&o.y>.245&&o.y<.46; if(sign_&&o.z<0.) x=.22-x; uv=vec2((x+2.4)/4.8,(860.+600.*(1.-o.y/1.4))/2060.); vec4 t=texture(art,uv); if(sign_){ b=mix(paint,vec3(ink),t.a); t.a=0.; uv=vec2(.001,.5); } }
    vec4 t=texture(art,uv); if(arch>.5&&((N.y>.6&&o.x<.8&&o.x>-1.22)||(N.y<=.6&&o.y>.885))) t=vec4(0.); if(t.a>.004){ vec3 tc=t.rgb/t.a; b=mix(b,tc,t.a); if(t.a>.6) kind=tc.b>tc.r+.035?3.:tc.r>.7?1.:5.; } }
  vec3 k;
  if(kind<.5) k=b*b*.35*dif+b*dif*.5+b*env*.3+vec3(env)*(fr*.8+.05);
  else if(kind<1.5) k=b*dif*1.25+vec3(env)*(fr*.4+.035)+.015;
  else if(kind<2.5) k=b*(env*.95+.38*dif)+vec3(pow(env,3.))*.12;
  else if(kind<3.5) k=b*dif+vec3(env)*(fr+.1);
  else if(kind<4.5) k=mix(vec3(.82,.87,.95),vec3(1.,.97,.82)*1.15,lit)*(.75+.25*nv);
  else if(kind<5.5){ vec2 g=floor((abs(N.y)>.6?o.xz:o.xy)*90.); float wv=mod(g.x+g.y,2.); k=b*dif*(1.+.5*wv)+vec3(env)*(fr*.6+.07+.035*wv)+.008; }
  else k=vec3(1.,.1,.06)*(.7+.5*lit);
  if(seam<.0045) k*=.18;
  f=vec4(k,1.);
}`;

export const loadCar = () => new Promise(done => {
  const here = () => done(modelCar());
  try { const w = new Worker(new URL("./gt3-worker.js", import.meta.url), { type: "module" }); w.onmessage = e => { done(e.data); w.terminate(); }; w.onerror = e => { e.preventDefault(); w.terminate(); here(); }; } catch { here(); }
});

export function carRenderer(gl, build, U, model) {
  const prog = build(VS, FS), u = Object.fromEntries(["vp", "shift", "off", "hub", "turn", "scale", "lift", "art", "paint", "eye", "lo", "hi", "show", "skin", "arch", "ink", "lit"].map(k => [k, gl.getUniformLocation(prog, k)]));
  // a soft shadow on the ground, drawn first
  const n0 = model.verts.length / 10, verts = new Float32Array(model.verts.length + 40), index = new Uint32Array(model.index.length + 6); verts.set(model.verts); index.set(model.index);
  [[-2.6, -1.3], [2.6, -1.3], [2.6, 1.3], [-2.6, 1.3]].forEach(([x, z], i) => verts.set([x, 0.004, z, 0, 1, 0, 0, 0, 0, 9], model.verts.length + i * 10)); index.set([0, 1, 2, 0, 2, 3].map(i => i + n0), model.index.length);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, decals()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const LIFT = 0.68, spots = model.parts.map(() => [0, 0, 0]);
  return {
    parts: model.parts,
    // the part a ray from the camera hits first
    pick(eye, dir) {
      const V = model.verts, I = model.index, [dx, dy, dz] = dir; let best = Infinity, hit = -1;
      model.parts.forEach((p, n) => {
        const h = p.hub ?? [0, 0, 0], c = spots[n], q = [0, 1, 2].map(k => eye[k] / U), ox = q[0] - c[0] / U, oy = q[1] - c[1] / U, oz = q[2] - c[2] / U, al = ox * dx + oy * dy + oz * dz; if (ox * ox + oy * oy + oz * oz - al * al > p.rad * p.rad) return;
        const ex = ox + p.mid[0] - h[0], ey = oy + p.mid[1] - h[1], ez = oz + p.mid[2] - h[2];
        for (let k = p.start; k < p.start + p.count; k += 3) { const a = I[k] * 10, b = I[k + 1] * 10, d = I[k + 2] * 10, ax = V[a], ay = V[a + 1], az = V[a + 2], ux = V[b] - ax, uy = V[b + 1] - ay, uz = V[b + 2] - az, vx = V[d] - ax, vy = V[d + 1] - ay, vz = V[d + 2] - az;
          const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue;
          const sx = ex - ax, sy = ey - ay, sz = ez - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
          const t = (vx * qx + vy * qy + vz * qz) / det; if (t <= 0 || t >= best) continue;
          if (p.clip) { const x = ex + dx * t, y = ey + dy * t, z = Math.abs(ez + dz * t), w = p.clip; if (x < w[0] || x > w[1] || y < w[2] || y > w[3] || z < w[4] || z > w[5] || (p.arch && y < 0.75 && z > 0.5 && (Math.hypot(x - 1.27, y - 0.345) < 0.38 || Math.hypot(x + 1.19, y - 0.36) < 0.4))) continue; }
          best = t; hit = n; }
      });
      return hit;
    },
    draw({ vp, shift, eye, show, apart, paint, rev, spin, time, pick }) {
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.art, 0);
      gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform2f(u.shift, ...shift); gl.uniform3f(u.eye, ...eye); gl.uniform3f(u.paint, ...paint); gl.uniform1f(u.scale, U); gl.uniform1f(u.lift, LIFT); gl.uniform1f(u.lit, rev); gl.uniform1f(u.ink, paint[0] * 0.3 + paint[1] * 0.59 + paint[2] * 0.11 > 0.42 ? 0.03 : 0.97);
      gl.uniform3f(u.off, 0, 0, 0); gl.uniform3f(u.hub, 0, 0, 0); gl.uniform1f(u.turn, 0); gl.uniform1f(u.skin, 0); gl.uniform1f(u.arch, 0); gl.uniform1f(u.show, show * (1 - Math.min(1, apart * 1.6)));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, model.index.length * 4); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.show, show);
      model.parts.forEach((p, i) => { const e = sm(p.delay, p.delay + 0.66, apart), arc = Math.sin(e * Math.PI) * 0.12, h = p.hub ?? [0, 0, 0], hum = p.hub ? 0 : Math.sin(time * 70) * 0.0025 * rev, up = i === pick ? 0.06 : 0, off = [p.off[0] * e, p.off[1] * e + arc + hum + up + (p.flap ? -0.03 * rev * (0.5 + Math.sin(time * 1.1) * 0.5) : 0), p.off[2] * e];
        spots[i][0] = (p.mid[0] + off[0]) * U; spots[i][1] = (p.mid[1] + off[1] - LIFT) * U; spots[i][2] = (p.mid[2] + off[2]) * U;
        gl.uniform3f(u.off, ...off); gl.uniform3f(u.hub, ...h); gl.uniform1f(u.turn, p.spin ? spin : 0); gl.uniform1f(u.skin, p.skin ? 1 : 0); gl.uniform1f(u.arch, p.arch ? 1 : 0); if (p.clip) { const q = p.clip; gl.uniform3f(u.lo, q[0], q[2], q[4]); gl.uniform3f(u.hi, q[1], q[3], q[5]); }
        gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, p.start * 4); });
      gl.bindVertexArray(null); gl.enable(gl.CULL_FACE);
    },
  };
}
