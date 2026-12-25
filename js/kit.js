// Helpers shared by every formation.
export const N = 10187;            // one block for each page found in the internship crawl
export const TAU = Math.PI * 2;
export const INK = 0x14161f, WHITE = 0xffffff, RED = 0xff3b2f, BLUE = 0x1f4bff, YELLOW = 0xffc800, GREEN = 0x00a35e, SKY = 0x7cc6ff, PINK = 0xff7fb0, ORANGE = 0xff8a1f;
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

export function pack(list, w, h, extra = {}) {
  const P = new Float32Array(N * 3), S = new Float32Array(N * 3), C = new Float32Array(N * 3), n = Math.min(N, list.length);
  // too many: thin them out evenly. too few: the spare blocks hide inside the visible ones
  const pick = list.length > N ? i => list[Math.floor(i * list.length / N)] : i => list[i % n];
  for (let i = 0; i < N; i++) {
    const [x, y, z, s, c] = pick(i), show = i < n;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    for (let k = 0; k < 3; k++) S[i * 3 + k] = show ? (s.length ? s[k] : s) : 0;
    C.set(typeof c === "number" ? rgb(c) : c, i * 3);
  }
  return { P, S, C, n, w, h, ...extra };
}
// fill a grid from a colour function and keep only the blocks you can see
export function vox([nx, ny, nz], st, f) {
  const g = new Map(), key = (x, y, z) => x + 128 + (y + 128) * 256 + (z + 128) * 65536, out = [];
  for (let x = -nx; x <= nx; x++) for (let y = -ny; y <= ny; y++) for (let z = -nz; z <= nz; z++) { const c = f(x * st, y * st, z * st, x, y, z); if (c != null) g.set(key(x, y, z), [x, y, z, c]); }
  for (const [x, y, z, c] of g.values())
    if (!(g.has(key(x + 1, y, z)) && g.has(key(x - 1, y, z)) && g.has(key(x, y + 1, z)) && g.has(key(x, y - 1, z)) && g.has(key(x, y, z + 1)) && g.has(key(x, y, z - 1)))) out.push([x * st, y * st, z * st, st * 0.94, c]);
  return out;
}
export const line = (a, b, st, s, c) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(d / st); return Array.from({ length: n + 1 }, (_, i) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * i / n).concat([s, c])); };

export function word(rows, rowPx, depth, color) {
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true }), pts = [];
  const font = `900 ${rowPx * 1.42}px Rubik, Arial Black, sans-serif`; cx.font = font;
  const W = Math.ceil(Math.max(...rows.map(r => cx.measureText(r).width))) + 4, H = Math.ceil(rowPx * 1.16) * rows.length + 4;
  cv.width = W; cv.height = H; cx.font = font; cx.textAlign = "center"; cx.textBaseline = "alphabetic";
  rows.forEach((r, i) => cx.fillText(r, W / 2, Math.ceil(rowPx * 1.16) * (i + 1) - 1));
  const d = cx.getImageData(0, 0, W, H).data, st = 0.12;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 120)
    for (let z = 0; z < depth; z++) pts.push([(x - W / 2) * st, (H / 2 - y) * st, (z - depth / 2) * st, st * 0.95, color(x / W, y / H, z / depth)]);
  return { pts, w: W * st, h: H * st };
}
export const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
