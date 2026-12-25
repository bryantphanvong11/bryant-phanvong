// The four big scenes: a snow globe, a 911 GT3 RS, the building site and the launch.
import { N, TAU, INK, WHITE, RED, BLUE, YELLOW, GREEN, SKY, PINK, ORANGE, seeded, rgb, pack, vox, line, word, sm, lerp } from "./kit.js";
import { BUILDS } from "./builds.js";
import { BLOCKS, CELL, MATS } from "./car-blocks.js";
const box = (x, y, z, w, h, d, c, st = 0.16) => { const out = [], a = Math.max(1, Math.round(w / st)), b = Math.max(1, Math.round(h / st)), e = Math.max(1, Math.round(d / st)), s = [w / a, h / b, d / e];
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < e; k++) if (!i || !j || !k || i === a - 1 || j === b - 1 || k === e - 1) { const col = typeof c === "function" ? c(i, j, k, a, b, e) : c; if (col != null) out.push([x - w / 2 + (i + 0.5) * s[0], y + (j + 0.5) * s[1], z - d / 2 + (k + 0.5) * s[2], s.map(v => v * 0.96), col]); }
  return out; };
const shift = (list, x, y, z) => list.map(b => [b[0] + x, b[1] + y, b[2] + z, ...b.slice(3)]);

/* ---------- Snow globe: every shake builds another piece of my life ---------- */
const FLOOR = -2.2;
function renton() {
  const out = [], rnd = seeded(31), st = 0.13;
  // Mount Rainier
  for (let x = -22; x <= 22; x++) for (let z = -17; z <= 12; z++) { const X = x * st, Z = z * st - 1.1, d = Math.hypot(X * 0.95, (Z + 1.3) * 1.15); if (d > 2.75 || Math.hypot(X, Z) > 3.5) continue;
    const h = 4.3 * Math.pow(Math.max(0, 1 - d / 2.8), 1.25) + Math.sin(x * 1.1 + z * 0.7) * 0.13 + Math.sin(z * 1.9 - x * 0.5) * 0.1; if (h < 0.1) continue; const top = Math.min(3.55, h), rock = Math.sin(Math.atan2(Z + 1.3, X) * 9) * 0.35;
    out.push([X, FLOOR + top / 2, Z, [st, top, st], top > 1.75 + rock ? (rnd() > 0.2 ? WHITE : 0xd6e6f5) : top > 0.9 + rock * 0.6 ? 0x5d6b86 : 0x2f6b4f]); }
  for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) { const X = x * 0.26, Z = z * 0.26, d = Math.hypot(X, Z); if (d < 3.5) out.push([X, FLOOR - 0.06, Z, [0.255, 0.14, 0.255], d > 2.55 && d < 3.1 ? 0x2b3040 : Z > 1.2 && X < 0.2 && d < 2.5 ? 0x3d9be0 : 0xeef4fa]); }
  // restaurant, houses and evergreens
  out.push(...box(1.35, FLOOR, 0.95, 1.5, 0.85, 0.95, (i, j, k, a, b, e) => j === b - 1 ? RED : k === e - 1 && j > 0 && j < b - 2 ? YELLOW : 0xfff1d6, 0.12), ...box(1.35, FLOOR + 0.85, 1.35, 1.1, 0.28, 0.12, (i, j) => j ? WHITE : RED, 0.09));
  for (const [X, Z, c] of [[-1.9, 0.35, ORANGE], [-0.75, 0.5, BLUE]]) { out.push(...box(X, FLOOR, Z, 0.72, 0.5, 0.6, (i, j, k, a, b, e) => k === e - 1 && j === 1 && i % 2 ? YELLOW : WHITE, 0.12)); for (let k = 0; k < 4; k++) out.push(...box(X, FLOOR + 0.5 + k * 0.11, Z, 0.84 - k * 0.22, 0.11, 0.68, c, 0.12)); }
  for (const [X, Z, h] of [[-2.5, 0.05, 1.3], [2.45, 0.1, 1.4], [2.2, -0.6, 1.1], [-1.3, -0.1, 1], [0.35, 0.35, 0.9], [-2.2, -0.75, 1.2], [0.4, 2.2, 0.7]]) for (let k = 0; k < 9; k++) { const r = (1 - k / 9) * 0.36 * h; for (let a = 0; a < 8 - (k >> 1); a++) { const g = a / (8 - (k >> 1)) * TAU + k; out.push([X + Math.cos(g) * r, FLOOR + 0.15 + k * 0.13 * h, Z + Math.sin(g) * r, 0.15, k % 3 === 2 ? 0xe9f5ef : 0x14694a]); } }
  // a little green car does laps
  const at = out.length; out.push(...box(0, 0, 0, 0.6, 0.14, 0.3, 0x6cc71e, 0.1), ...box(-0.04, 0.14, 0, 0.32, 0.12, 0.26, INK, 0.09), ...box(-0.27, 0.24, 0, 0.09, 0.04, 0.34, INK, 0.09)); const end = out.length;
  return { out, flake: [WHITE, 0xdfeeff], move(i, b, t, P, j) { if (i < at || i >= end) return; const a = -t * 0.7, c = Math.cos(a), s = Math.sin(a), g = b[2] + 2.83; P[j] = c * g + s * b[0]; P[j + 1] = FLOOR + 0.05 + b[1]; P[j + 2] = s * g - c * b[0]; } };
}
function campus() {
  const out = [], rnd = seeded(77), brick = 0xb5583c, stone = 0xf0dfc4;
  for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) { const X = x * 0.26, Z = z * 0.26; if (Math.hypot(X, Z) < 3.5) out.push([X, FLOOR - 0.06, Z, [0.255, 0.14, 0.255], Math.abs(X) < 0.3 || Math.abs(X - Z) < 0.2 || Math.abs(X + Z) < 0.2 ? 0xc98a6a : (x + z) % 2 ? 0x3fa35b : 0x379653]); }
  // a brick hall with tall windows and pointed gables
  out.push(...box(0, FLOOR, -1.95, 4.4, 1.7, 0.95, (i, j, k, a, b, e) => j === b - 1 ? stone : k === e - 1 && i % 3 === 1 && j > 1 && j < b - 2 ? YELLOW : k === e - 1 && i % 3 === 1 ? stone : brick, 0.14));
  for (const X of [-1.5, 0, 1.5]) for (let k = 0; k < 7; k++) out.push(...box(X, FLOOR + 1.7 + k * 0.13, -1.6, 1.05 - k * 0.15, 0.13, 0.28, k > 5 ? stone : brick, 0.14));
  out.push(...box(0, FLOOR + 1.7, -2.1, 0.8, 2, 0.8, (i, j, k, a, b) => j > b - 3 ? stone : i === 2 && j > 6 && j < 11 ? YELLOW : brick, 0.15));
  // cherry trees in bloom
  for (const [X, Z, s] of [[-2.15, 0.1, 1], [2.15, 0.1, 1.05], [-1.7, 1.75, 0.85], [1.75, 1.7, 0.9], [-0.1, 2.75, 0.55]]) {
    out.push(...line([X, FLOOR, Z], [X + 0.1, FLOOR + 1.1 * s, Z], 0.12, 0.17, 0x6b3f2c));
    for (let k = 0; k < 560 * s; k++) { const y = 1 - 2 * rnd(), a = rnd() * TAU, r = Math.sqrt(1 - y * y), d = (0.75 + rnd() * 0.3) * s; out.push([X + Math.cos(a) * r * d, FLOOR + 1.6 * s + y * d * 0.72, Z + Math.sin(a) * r * d, 0.15, [PINK, 0xffb3d1, 0xffd6e6, 0xff9cc2][k % 4]]); } }
  return { out, flake: [PINK, 0xffc4dc] };
}
function desk() {
  const out = [], wood = 0xb9783f;
  for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) { const X = x * 0.26, Z = z * 0.26; if (Math.hypot(X, Z) < 3.5) out.push([X, FLOOR - 0.06, Z, [0.255, 0.14, 0.255], Math.hypot(X, Z) < 2.6 ? (Math.round(Math.hypot(X, Z) * 3) % 2 ? 0x2f4fd0 : 0x2743b5) : 0x3a4060]); }
  out.push(...box(0, FLOOR + 1.15, -0.2, 5.3, 0.2, 2.3, wood, 0.17)); for (const X of [-2.4, 2.4]) for (const Z of [-1.1, 0.7]) out.push(...box(X, FLOOR, Z, 0.2, 1.15, 0.2, INK, 0.12));
  const top = FLOOR + 1.35;
  out.push(...box(-0.2, top, -0.85, 0.9, 0.08, 0.5, 0xc7ccd6, 0.12), ...box(-0.2, top, -0.95, 0.2, 0.6, 0.12, 0xc7ccd6, 0.1), ...box(-0.2, top + 0.5, -0.85, 3.3, 1.95, 0.14, INK, 0.13));
  // the screen writes, one token at a time
  const from = out.length, rows = 11, cols = 24; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([-0.2 + (c - 11.5) * 0.128, top + 2.27 - r * 0.156, -0.74, [0.12, 0.09, 0.05], [SKY, WHITE, YELLOW, 0x7ef0b0][(r * 7 + (c >> 2) * 3) % 4]]); const to = out.length;
  out.push(...box(2.05, top, -0.6, 0.85, 0.42, 0.85, (i, j, k, a, b, e) => k === e - 1 && j === 1 && i < 3 ? INK : 0xd9dde5, 0.095)); const led = out.length; out.push([2.35, top + 0.14, -0.15, 0.07, 0x7ef0b0]);
  out.push(...box(-0.35, top, 0.35, 1.9, 0.09, 0.62, (i, j, k) => (i + k) % 2 ? WHITE : 0xe3e7ef, 0.12), ...box(1, top, 0.4, 0.24, 0.1, 0.36, WHITE, 0.1));
  out.push(...box(-2.1, top, 0.2, 0.42, 0.45, 0.42, RED, 0.11), ...line([-2.4, top, -0.9], [-2.4, top + 1.7, -0.9], 0.1, 0.1, YELLOW), ...line([-2.4, top + 1.7, -0.9], [-1.95, top + 2, -0.5], 0.1, 0.1, YELLOW), ...box(-1.95, top + 1.8, -0.45, 0.5, 0.24, 0.5, YELLOW, 0.12));
  const steam = out.length; for (let k = 0; k < 30; k++) out.push([-2.1, top + 0.5, 0.2, 0.09, WHITE]); const stop = out.length;
  out.push(...box(0.3, FLOOR, 1.75, 0.9, 0.16, 0.9, INK, 0.15), ...box(0.3, FLOOR + 0.1, 1.75, 0.14, 0.6, 0.14, INK, 0.1), ...box(0.3, FLOOR + 0.65, 1.75, 1, 0.18, 0.95, RED, 0.13), ...box(0.3, FLOOR + 0.8, 2.15, 0.95, 0.95, 0.16, RED, 0.13));
  return { out, flake: [YELLOW, 0x7ef0b0], move(i, b, t, P, j, S) {
    if (i >= from && i < to) { const k = i - from, r = Math.floor(k / cols), c = k % cols, len = 9 + (r * 11) % 14, n = ((t * 30) % 330) - r * cols; S[j] = c < len && c < n && (c + r * 5) % 7 !== 6 ? 0.12 : 0; }
    else if (i === led) S[j] = S[j + 1] = 0.05 + 0.05 * (Math.sin(t * 5) > 0);
    else if (i >= steam && i < stop) { const p = (t * 0.3 + (i - steam) / 30) % 1; P[j] = b[0] + Math.sin(p * 9) * 0.1; P[j + 1] = b[1] + p * 0.9; S[j] = S[j + 1] = S[j + 2] = 0.11 * Math.sin(p * Math.PI); } } };
}
function camera() {
  const out = [], rnd = seeded(5);
  for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) { const X = x * 0.26, Z = z * 0.26; if (Math.hypot(X, Z) < 3.5) out.push([X, FLOOR - 0.06, Z, [0.255, 0.14, 0.255], (x + z) % 2 ? 0xffe3b0 : 0xffd591]); }
  const y = FLOOR + 0.02;
  out.push(...box(0, y, -0.5, 4.6, 2.7, 1.3, (i, j, k, a, b) => j > b - 5 || j < 2 ? 0xd3d8e2 : 0x23273a, 0.155), ...box(0, y + 2.7, -0.5, 1.5, 0.6, 1, 0xd3d8e2, 0.14), ...box(-1.65, y + 2.7, -0.4, 0.5, 0.24, 0.5, RED, 0.12), ...box(1.6, y + 2.7, -0.4, 0.75, 0.32, 0.75, 0x5b6178, 0.12));
  const lamp = out.length; out.push(...box(1.65, y + 2.15, 0.2, 0.7, 0.4, 0.12, WHITE, 0.1)); const lampEnd = out.length;
  const lens = out.length; for (const [R, z0, z1, c] of [[1.12, 0.2, 0.75, 0x3a4058], [0.98, 0.75, 1.35, INK], [1.06, 1.35, 1.6, 0x5b6178]]) for (let z = z0; z < z1; z += 0.12) for (let a = 0; a < 54; a++) out.push([Math.cos(a / 54 * TAU) * R, y + 1.3 + Math.sin(a / 54 * TAU) * R, z, 0.13, a % 3 || R < 1 ? c : 0x7a819b]);
  for (let r = 0.12; r < 1; r += 0.125) for (let a = 0; a < r * 50; a++) { const g = a / (r * 50) * TAU; out.push([Math.cos(g) * r, y + 1.3 + Math.sin(g) * r, 1.3 - r * 0.3, 0.13, r < 0.35 ? INK : r < 0.7 ? 0x1f3fae : 0x6b4fd8]); }
  out.push(...box(-0.35, y + 1.7, 1.42, 0.24, 0.24, 0.06, WHITE, 0.08));
  // prints on the floor
  for (const [X, Z, c] of [[-2.1, 1.7, SKY], [-0.9, 2.6, GREEN], [2.05, 1.8, RED], [0.95, 2.6, PINK]]) out.push(...box(X, FLOOR + 0.02, Z, 0.9, 0.05, 0.72, (i, j, k, a, b, e) => i && k && i < a - 1 && k < e - 1 ? (k > e / 2 ? c : 0xffe9b8) : WHITE, 0.1));
  return { out, flake: [WHITE, YELLOW], move(i, b, t, P, j, S) { if (i >= lamp && i < lampEnd) { const f = Math.max(0, 1 - ((t * 0.45) % 1) * 9); S[j] = b[3][0] * (1 + f * 1.6); S[j + 1] = b[3][1] * (1 + f * 1.6); S[j + 2] = b[3][2] + f * 0.6; } } };
}
export const PLACES = [
  { head: ["Bryant’s world.", "Go on, shake it."], say: "Renton, under Mount Rainier. I build websites and tools for businesses here.", bg: "#14506b", sky: [0x2c5f9e, 0xffc49a] },
  { head: ["Go Huskies.", "Class of 2030."], say: "University of Washington. I’m a Costco Scholar at the Paul G. Allen School, class of 2030.", bg: "#4b2e83", sky: [0x7fc4ff, 0xffe6f0] },
  { head: ["My desk.", "Home of my AI."], say: "A 70-billion-parameter AI model runs on the Mac Studio.", bg: "#161a2b", sky: [0x141a45, 0x4a3fa8] },
  { head: ["Off the clock.", "Camera in hand."], say: "When I’m not at a keyboard, it’s cars, home projects and photography.", bg: "#a3271c", sky: [0xff9a4a, 0xffdf8f] },
];
export function globe() {
  const base = [], FL = 460, rnd = seeded(404), R = Float32Array.from({ length: N * 4 }, () => rnd());
  for (let k = 0; k < 9; k++) { const r = k === 0 ? 3.75 : k > 6 ? 4.25 : 3.62 + k * 0.05, n = 92; for (let a = 0; a < n; a++) { const g = a / n * TAU; base.push([Math.cos(g) * r, FLOOR - 0.2 - k * 0.24, Math.sin(g) * r, 0.27, k === 0 || k === 7 ? YELLOW : k === 8 ? 0x3a1d12 : 0x6b3520]); } }
  for (const q of word(["BRYANT"], 15, 1, () => WHITE).pts) { const a = q[0] * 0.6 / 4.1; base.push([Math.sin(a) * 4.08, FLOOR - 1.03 + q[1] * 0.6, Math.cos(a) * 4.08, 0.071, WHITE]); }
  const nb = base.length, M = N - nb - FL, o = pack(base, 9.4, 10.4, { sh: 99, cur: 0, push: 0.12 }), kinds = [renton, campus, desk, camera].map(f => f()), next = { k: 0 };
  // blocks a scene doesn't need wait, invisible, inside the ones it does
  const sets = kinds.map(({ out }) => { const n = Math.min(M, out.length), step = out.length / n, B = Array.from({ length: n }, (_, i) => out[Math.floor(i * step)]); return { B, C: B.map(b => typeof b[4] === "number" ? rgb(b[4]) : b[4]), raw: Array.from({ length: n }, (_, i) => Math.floor(i * step)) }; });
  o.glass = { y: 0.55, r: 4.5, top: rgb(PLACES[0].sky[0]), low: rgb(PLACES[0].sky[1]) };
  o.shake = () => { if (o.sh < 1.3) return false; o.sh = 0; next.k = (o.cur + 1) % kinds.length; o.onshake?.(next.k); return true; };
  o.tick = (t, q, dt, idle, still) => {
    if (still) o.sh = 99; o.sh += dt; if (o.cur !== next.k && (still || o.sh > 0.45)) o.cur = next.k;
    const sky = PLACES[next.k].sky, g = still ? 1 : Math.min(1, dt * 4); for (let k = 0; k < 3; k++) { o.glass.top[k] += (rgb(sky[0])[k] - o.glass.top[k]) * g; o.glass.low[k] += (rgb(sky[1])[k] - o.glass.low[k]) * g; }
    const wild = still ? 0 : sm(0, 0.2, o.sh) * (1 - sm(0.9, 1.7, o.sh)), stir = still ? 0 : 1 - sm(1, 6, o.sh), K = kinds[o.cur], { B, C, raw } = sets[o.cur], fl = K.flake.map(rgb);
    for (let i = nb; i < N; i++) {
      const j = i * 3, r0 = R[i * 4], r1 = R[i * 4 + 1], r2 = R[i * 4 + 2], r3 = R[i * 4 + 3], f = i - nb;
      const a = r0 * TAU + t * (4 + r3 * 5), Y = -1.7 + ((r2 + t * (r3 - 0.4) * 0.5) % 1 + 1) % 1 * 5.8, lim = Math.sqrt(Math.max(0.2, 17.5 - (Y - 0.55) ** 2)), W = Math.sqrt(r1) * lim;
      if (f < FL) { const v = 0.35 + stir * 0.9, y = 4.4 - ((r2 * 6.4 + t * v * (0.5 + r3)) % 6.4), l = Math.sqrt(Math.max(0, 17 - (y - 0.55) ** 2)) * Math.sqrt(r1), g = r0 * TAU + t * (0.1 + stir * 1.5) + Math.sin(t * 0.8 + r3 * 9) * 0.2, c = fl[f % 2], s = y < FLOOR ? 0 : 0.07 + r3 * 0.07; o.P[j] = Math.cos(g) * l; o.P[j + 1] = y; o.P[j + 2] = Math.sin(g) * l; o.S[j] = o.S[j + 1] = o.S[j + 2] = s; o.C.set(c, j); continue; }
      const k = f - FL, b = B[k % B.length], s = k < B.length ? b[3] : 0; o.P[j] = b[0]; o.P[j + 1] = b[1]; o.P[j + 2] = b[2];
      o.S[j] = s.length ? s[0] : s; o.S[j + 1] = s.length ? s[1] : s; o.S[j + 2] = s.length ? s[2] : s; o.C.set(C[k % B.length], j);
      if (K.move && k < B.length) K.move(raw[k], b, t, o.P, j, o.S);
      if (wild) { o.P[j] = lerp(o.P[j], Math.cos(a) * W, wild); o.P[j + 1] = lerp(o.P[j + 1], Y, wild); o.P[j + 2] = lerp(o.P[j + 2], Math.sin(a) * W, wild); for (let d = 0; d < 3; d++) o.S[j + d] = lerp(o.S[j + d], s ? 0.14 : 0, wild); }
    }
  };
  return o;
}

/* ---------- 911 GT3 RS as blocks. gt3.js takes over once they have settled ---------- */
const PAINTED = { paint: 1, carbonpaint: 0x17181b, gloss: 0x101115, black: 0x121317, rubber: 0x1a1b20, carbon: 0x1d1e23, metal: 0xc4c8cf, chrome: 0xdfe3e9, disc: 0x8a8d93, yellow: 0xf0b400, glass: 0x27313c, clear: 0xb9c6d2, lens: 0xe6eefa, red: 0xd81a14, redlamp: 0xd81a14, accent: 2, satin: 0x15161a, suede: 0x15161a, tint: 0x1b2028, redbelt: 0xb5141d, plateblue: 0x0b3fae, plate: 0xf2f4f8, lamp: 0xffffff, bronze: 0xa8825c };
// how much room each step of the teardown needs: width, height
const FRAME = [[12.3, 5.7], [19.1, 12.8], [20.1, 8.9], [16.3, 12.9], [19.3, 11.1], [17.2, 9.0], [13.6, 6.8], [12.6, 10.0], [12.5, 7.3], [7.6, 6.0], [12.4, 5.2], [6.6, 4.8], [13.0, 6.6], [20.7, 12.6]], STEPS = FRAME.length - 1;
export function car() {
  const U = 2.45, raw = Uint8Array.from(atob(BLOCKS), c => c.charCodeAt(0)), n = raw.length / 5, puffs = 150, hubs = [[1.27, 0.35], [-1.187, 0.367]], out = [], meta = [];
  for (let i = 0; i < n; i++) { const [a, b, c, m, w] = raw.subarray(i * 5, i * 5 + 5), k = PAINTED[MATS[m]] ?? 0x2a2c32; out.push([(a * 0.02 - 2.55) * U, (b * 0.008 - 0.68) * U, (c * 0.01 - 1.27) * U, CELL * U * 1.02, k < 3 ? WHITE : k]); meta.push({ paint: k, hub: w ? hubs[w > 2 ? 1 : 0] : null }); }
  for (let i = 0; i < puffs; i++) { out.push([-2.4 * U, -0.33 * U, 0, 0.1, 0x9aa3b8]); meta.push({ puff: i }); }
  const start = rgb(0xc9ced3), red = rgb(0xb80a14), o = pack(out, 11.9, 5.6, { paint: start, wheels: red, trim: [...red], engine: false, step: 0, push: 0.3, solid: "car", open: 0, rev: 0, spin: 0, shown: [...start] }), P0 = o.P.slice(), paint = [...start]; let rev = 0, spin = 0;
  o.tick = (t, q, dt, idle, still) => {
    const g = still ? 1 : Math.min(1, dt * 5); rev += ((o.engine ? 1 + (o.foot || 0) * 1.6 : 0) - rev) * g; spin -= dt * rev * 17; for (let k = 0; k < 3; k++) { paint[k] += (o.paint[k] - paint[k]) * g; o.trim[k] += (o.wheels[k] - o.trim[k]) * g; }
    // each step of the teardown gets the same share of the way
    const gap = o.step - o.open; o.open += still ? gap : Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(0.07, Math.abs(gap) * 0.7)); o.rev = Math.min(1, rev); o.spin = spin; o.shown = paint;
    const at = o.open * STEPS, i0 = Math.min(STEPS - 1, Math.floor(at)), f = at - i0; o.w = lerp(FRAME[i0][0], FRAME[i0 + 1][0], f); o.h = lerp(FRAME[i0][1], FRAME[i0 + 1][1], f);
    const c = Math.cos(spin), s = Math.sin(spin), hum = Math.sin(t * 70) * 0.012 * rev;
    for (let i = 0; i < o.n; i++) { const m = meta[i], j = i * 3;
      if (m.puff !== undefined) { const p = (t * 1.1 + m.puff / puffs) % 1; o.P[j] = (-2.32 - p * 1.1) * U; o.P[j + 1] = (-0.33 + p * p * 0.3 + Math.sin(m.puff * 7) * 0.12 * p) * U; o.P[j + 2] = ((m.puff % 2 ? 0.06 : -0.06) + Math.sin(m.puff * 13) * 0.2 * p) * U; o.S[j] = o.S[j + 1] = o.S[j + 2] = rev * Math.sin(p * Math.PI) * 0.26; continue; }
      if (m.hub) { const x = P0[j] - m.hub[0] * U, y = P0[j + 1] - (m.hub[1] - 0.68) * U; o.P[j] = m.hub[0] * U + x * c - y * s; o.P[j + 1] = (m.hub[1] - 0.68) * U + x * s + y * c; } else o.P[j + 1] = P0[j + 1] + hum;
      if (m.paint < 3) for (let k = 0; k < 3; k++) o.C[j + k] = (m.paint === 1 ? paint : o.trim)[k]; } };
  return o;
}

/* ---------- Building site: one lot per project in builds.js, the rest are reserved ---------- */
const MODELS = {
  phone: () => [...box(0, 0, 0, 1.35, 2.5, 0.24, (i, j, k, a, b, e) => k === e - 1 && i && j && i < a - 1 && j < b - 1 ? (Math.hypot(i - 6, j - 12) < 3 ? YELLOW : SKY) : INK, 0.11), ...Array.from({ length: 60 }, (_, i) => { const a = (i % 30) / 30 * TAU; return [0.55 + Math.cos(a) * 0.55, 1.35 + Math.sin(a) * 0.55, 0.55 + (i > 29) * 0.1, 0.13, RED]; }), ...line([0.95, 0.95, 0.6], [1.45, 0.3, 0.75], 0.07, 0.2, RED)],
  fan: () => [...box(0, 0, 0, 2.1, 1.9, 1.3, (i, j, k, a, b, e) => k === e - 1 && Math.hypot(i - (a - 1) / 2, j - (b - 1) / 2) < 6.2 ? INK : j === 0 ? 0x8d94a6 : WHITE, 0.13), ...Array.from({ length: 4 * 22 }, (_, i) => [0, 0, 0.72, 0.15, ORANGE, { blade: i % 4, r: 0.12 + Math.floor(i / 4) % 11 * 0.058, off: i >= 44 ? 0.14 : 0 }]), ...box(1.5, 0, 0.1, 0.25, 1.2, 0.25, ORANGE, 0.12)],
  dial: () => { const out = []; for (let r = 1; r < 1.45; r += 0.11) for (let a = 0; a <= 44; a++) { const g = a / 44 * Math.PI; for (let z = 0; z < 2; z++) out.push([-Math.cos(g) * r, 0.5 + Math.sin(g) * r, z * 0.13, 0.115, a < 15 ? GREEN : a < 30 ? YELLOW : RED]); } for (let i = 0; i < 40; i++) out.push([0, 0.5, 0.2, 0.13, WHITE, { needle: 0.03 * i }]); out.push(...box(0, 0, 0, 2.9, 0.4, 0.7, INK, 0.14)); return out; },
  tower: () => { const out = []; for (let k = 0; k < 5; k++) out.push(...box(Math.sin(k) * 0.15, k * 0.5, Math.cos(k) * 0.15, 1.6 - k * 0.22, 0.48, 1.6 - k * 0.22, [BLUE, SKY, YELLOW, ORANGE, RED][k], 0.15)); return out; },
};
export function builds() {
  const side = Math.max(3, Math.ceil(Math.sqrt(BUILDS.length + 1))), gap = 3.7, out = [], meta = [], lots = [], plan = rgb(0x9bd2ff);
  const put = (list, lot, kind) => list.forEach(b => { out.push(b.slice(0, 5)); meta.push({ lot, kind, ...(b[5] || {}), r: Math.sin(out.length * 12.9898) * 0.5 + 0.5 }); });
  for (let l = 0; l < side * side; l++) { const X = (l % side - (side - 1) / 2) * gap, Z = ((side - 1) / 2 - Math.floor(l / side)) * gap, b = BUILDS[l], n = out.length; lots.push([X, 0, Z]);
    put(box(0, -0.3, 0, 3.2, 0.26, 3.2, (i, j, k, a, h, e) => (!i || !k || i === a - 1 || k === e - 1) ? (b ? ((i + k) % 2 ? INK : YELLOW) : ((i + k) % 2 ? 0x2f7cc4 : WHITE)) : b ? 0xdbe7f5 : 0x1d6fb8, 0.26), l, "tile");
    if (!b) { put([...box(0, 1, 0, 1.1, 0.32, 0.32, WHITE, 0.16), ...box(0, 0.6, 0, 0.32, 1.1, 0.32, WHITE, 0.16)], l, "plus"); for (const x of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) put([...line([x, 0, z], [x, 0.6, z], 0.12, 0.13, ORANGE)], l, "tile"); }
    else { const idea = b.status === "Idea", half = b.status === "Building"; put((MODELS[b.model] || MODELS.tower)().map(q => { const wire = idea || (half && q[1] > 1.25); return [...q.slice(0, 5), { ...(q[5] || {}), wire }]; }), l, "model");
      if (half) { put([...line([-1.3, 0, -1.2], [-1.3, 3.5, -1.2], 0.16, 0.18, YELLOW), ...line([-1.3, 0, -1], [-1.3, 3.5, -1], 0.32, 0.1, YELLOW)], l, "tile"); put([...line([-0.7, 3.5, 0], [2.4, 3.5, 0], 0.14, 0.18, YELLOW), ...line([1.9, 3.4, 0], [1.9, 2.6, 0], 0.1, 0.06, INK), ...box(1.9, 2.3, 0, 0.32, 0.3, 0.32, RED, 0.16)], l, "crane"); }
      if (b.status === "Shipped") put([...line([1.3, 0, -1.3], [1.3, 2.4, -1.3], 0.12, 0.12, WHITE), ...box(0.85, 1.9, -1.3, 0.8, 0.5, 0.12, RED, 0.13)], l, "tile"); }
    for (let i = n; i < out.length; i++) { out[i][0] += X; out[i][2] += Z; } }
  const pickOf = out.length > N ? i => Math.floor(i * out.length / N) : i => i, o = pack(out, side * gap + 2.4, side * 3 + 1.6, { pick: 0, lots, push: 0.6 }), P0 = o.P.slice(), S0 = o.S.slice(), C0 = o.C.slice(), up = new Float32Array(lots.length);
  o.tick = (t, q, dt, idle, still) => { lots.forEach((_, l) => { up[l] += ((l === o.pick ? 1 : 0) - up[l]) * (still ? 1 : Math.min(1, dt * 6)); });
    for (let i = 0; i < o.n; i++) { const m = meta[pickOf(i)], j = i * 3, [X, , Z] = lots[m.lot], u = up[m.lot]; let x = P0[j] - X, y = P0[j + 1], z = P0[j + 2] - Z, s = 1;
      if (m.kind === "plus") y += Math.sin(t * 1.6 + m.lot) * 0.16;
      if (m.kind === "crane") { const a = 0.7 + Math.sin(t * 0.5 + m.lot * 2) * 0.9, c = Math.cos(a), d = Math.sin(a), h = x; x = -1.3 + h * c; z = -1.1 + h * d; }
      if (m.blade !== undefined) { const a = m.blade / 4 * TAU + t * (2 + u * 5) + m.off / m.r * 0.6; x = Math.cos(a) * m.r; y = 0.95 + Math.sin(a) * m.r; }
      if (m.needle !== undefined) { const a = Math.PI * (0.5 + Math.sin(t * 1.3) * 0.25 + Math.sin(t * 4.1) * 0.1); x = Math.cos(a) * m.needle; y = 0.5 + Math.sin(a) * m.needle; }
      if (m.kind === "model") { const a = u * Math.sin(t * 0.9) * 0.5, c = Math.cos(a), d = Math.sin(a), h = x; x = h * c + z * d; z = z * c - h * d; }
      // unbuilt parts are blueprint dots that fill in and fade again
      if (m.wire) { const on = Math.sin(t * 1.1 - y * 1.6 + m.r) > 0.72 - u * 0.35; s = on ? 0.95 : 0.45; for (let k = 0; k < 3; k++) o.C[j + k] = on ? C0[j + k] : plan[k]; }
      const g = m.kind === "tile" ? 1 : 1 + u * 0.28; o.P[j] = X + x * g; o.P[j + 1] = y * g + u * 0.7 - 1; o.P[j + 2] = Z + z * g; for (let k = 0; k < 3; k++) o.S[j + k] = S0[j + k] * s * g; } };
  return o;
}

/* ---------- The launch: six goals, one flight. `s` is set by the goal you've scrolled to. ---------- */
export function mission() {
  const rnd = seeded(2030), out = [], meta = [], add = (list, g) => list.forEach(b => { out.push(b.slice(0, 5)); meta.push({ g, x: b[0], y: b[1], z: b[2], s: b[3], a: rnd(), b: rnd(), c: rnd(), ...(b[5] || {}) }); });
  const tube = (y0, y1, r, col, st = 0.17) => { const l = []; for (let y = y0; y < y1; y += st) { const R = typeof r === "function" ? r(y) : r, n = Math.max(1, Math.round(TAU * R / st)); for (let a = 0; a < n; a++) { const g = a / n * TAU; l.push([Math.cos(g) * R, y, Math.sin(g) * R, st * 1.02, col(y, g, a)]); } } return l; };
  // booster, then the ship that carries on without it
  add([...tube(0, 3.5, 0.95, (y, g) => y > 1.4 && y < 1.75 ? RED : Math.floor(g / TAU * 4 + 0.5) % 2 && y < 0.7 ? INK : WHITE), ...tube(-0.5, 0, y => 0.62 - y * 0.5, () => 0x5b6178)], "boost");
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + TAU / 8, f = []; for (let i = 0; i < 6; i++) for (let y = 0; y < 9 - i; y++) f.push([Math.cos(a) * (1.02 + i * 0.16), -0.45 + y * 0.17, Math.sin(a) * (1.02 + i * 0.16), 0.18, RED]); add(f, "boost"); }
  add([...tube(3.5, 5.6, 0.95, (y, g) => { const w = Math.abs(((g - Math.PI / 2 + 3 * Math.PI) % TAU) - Math.PI); return Math.hypot(w * 0.95, y - 4.7) < 0.3 ? SKY : Math.hypot(w * 0.95, y - 4.7) < 0.47 ? INK : y < 3.7 ? INK : WHITE; }), ...tube(5.6, 7.5, y => 0.95 * Math.sqrt(Math.max(0.01, 1 - ((y - 5.6) / 1.95) ** 1.7)), y => y > 6.1 ? RED : WHITE)], "ship");
  // pad and tower
  add([...box(0, -4.9, 0, 7, 0.35, 5, (i, j, k) => (i + k) % 7 ? 0x6f7a99 : YELLOW, 0.25)], "pad");
  const tw = []; for (const x of [-2.9, -2]) for (const z of [-0.45, 0.45]) tw.push(...line([x, -4.5, z], [x, 3.4, z], 0.17, 0.18, ORANGE)); for (let k = 0; k < 9; k++) { const y = -4.3 + k * 0.88; tw.push(...line([-2.9, y, 0.45], [-2, y + 0.88, 0.45], 0.15, 0.12, WHITE), ...line([-2, y, -0.45], [-2.9, y + 0.88, -0.45], 0.15, 0.12, WHITE)); } for (const y of [-1.5, 1.4]) tw.push(...line([-2, y, 0], [-1, y, 0], 0.13, 0.26, ORANGE)); add(tw, "pad");
  add(Array.from({ length: 1150 }, () => [0, 0, 0, 0.25, WHITE]), "fire");
  add(Array.from({ length: 1100 }, (_, i) => [0, 0, 0, 0.3, i % 5 ? WHITE : 0xd5e6ff, { puff: i % 9 }]), "cloud");
  add(Array.from({ length: 420 }, () => [0, 0, 0, 0.1, WHITE]), "star");
  { const l = []; for (let i = 0; i < 1900; i++) { const y = 1 - 2 * (i + 0.5) / 1900, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r, land = Math.sin(x * 3.1 + 1) * Math.cos(y * 3.7) + Math.sin(z * 4.3 + x * 2) * 0.6 > 0.32; l.push([x, y, z, 0.2, Math.abs(y) > 0.9 ? WHITE : land ? 0x2fb463 : 0x2f7bff]); } add(l, "earth"); }
  { const l = []; for (let k = 0; k < 7; k++) for (let i = 0; i < 26; i++) l.push([0, 0, 0, 0.16, i < 8 ? WHITE : i < 24 ? 0x2f7bff : YELLOW, { sat: k, i }]); for (let i = 0; i < 260; i++) l.push([0, 0, 0, 0.07, YELLOW, { sat: Math.floor(i / 260 * 7), beam: (i % 37) / 37 }]); add(l, "sat"); }
  { const l = []; for (let i = 0; i < 1500; i++) { const u = (i + 0.5) / 1500, y = 1 - u * 0.62, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r; let d = 1, c = i % 4 ? 0xd9dde6 : 0xc3c9d6; for (const [X, Z, R] of [[0.35, 0.3, 0.17], [-0.42, 0.25, 0.2], [0.1, -0.45, 0.16], [-0.1, 0.62, 0.13], [0.62, -0.1, 0.12]]) { const e = Math.hypot(x - X, z - Z); if (e < R) { d = 0.965; c = 0x9aa1b3; } else if (e < R + 0.05) { d = 1.02; c = WHITE; } } l.push([x * d, y * d, z * d, 0.42, c]); } l.push(...line([1.9, 0, 0.6], [1.9, 2.3, 0.6], 0.1, 0.11, WHITE).map(b => [...b, { flag: 1 }])); for (let x = 0; x < 11; x++) for (let y = 0; y < 7; y++) l.push([2 + x * 0.13, 2.25 - y * 0.13, 0.6, 0.13, YELLOW, { flag: 2, k: x }]); add(l, "moon"); }
  const o = pack(out, 11.5, 13, { s: 0, push: 0.7 }), fire = [rgb(WHITE), rgb(YELLOW), rgb(ORANGE), rgb(RED)], grey = rgb(0xe6ebf5), body = rgb; if (out.length > N) console.info("mission blocks", out.length);
  const C0 = o.C.slice(); let s = 0;
  o.tick = (t, q, dt, idle, still) => {
    s += (o.s - s) * (still ? 1 : Math.min(1, dt * 5));
    const built = 0.42 + 0.7 * sm(0.05, 0.6, s), lift = sm(0.7, 1.25, s), fall = sm(0.85, 1.7, s), burn = sm(0.62, 0.85, s) * (1 - sm(3.3, 3.8, s) * 0.55) * (1 - sm(4.75, 4.95, s)), split = sm(2.5, 3.25, s), orbit = sm(3.35, 3.9, s) * (1 - sm(4.15, 4.6, s)), land = sm(4.2, 4.95, s), sky = sm(1.15, 1.6, s) * (1 - sm(2.7, 3.2, s)), dark = sm(2.2, 3, s), globe = sm(3.2, 3.9, s), away = sm(4.15, 4.8, s);
    // where the ship is, how big, and which way it points
    const oa = t * 0.5, size = lerp(lerp(1, 0.4, orbit), 0.72, land), fly = sm(1.2, 1.8, s) * (1 - land), shake = burn * (still ? 0 : 1) * 0.035 * (1 - orbit);
    let X = lerp(lerp(0, -0.4, fly), Math.cos(oa) * 4.5, orbit) + Math.sin(t * 53) * shake, Y = lerp(lerp(-4.1 + lift * 1.5 + Math.sin(t * 1.3) * 0.2 * fly - split * 1.6, Math.sin(oa) * 3.6 - 0.3, orbit), -6.25 + Math.max(0, 1 - sm(4.4, 4.98, s)) * 3.5, land), Z = Math.sin(oa * 1) * 1.6 * orbit;
    const tilt = lerp(lerp(-0.22 * fly + Math.sin(t * 0.9) * 0.03 * fly, oa, orbit), 0, land), ct = Math.cos(tilt), st = Math.sin(tilt), roll = t * 0.35 * fly, cr = Math.cos(roll), sr = Math.sin(roll);
    const place = (j, x, y, z, k = 1) => { const a = x * cr - z * sr, b = x * sr + z * cr; o.P[j] = X + (a * ct - y * st) * size * k; o.P[j + 1] = Y + (a * st + y * ct) * size * k; o.P[j + 2] = Z + b * size * k; };
    const nozzle = split > 0.35 ? 3.35 : -0.5;
    for (let i = 0; i < o.n; i++) { const m = meta[i], j = i * 3; let z = m.s.length ? 1 : m.s;
      if (m.g === "boost" || m.g === "ship") {
        const h = (m.y + 0.5) / 8, gone = h > built + (m.a - 0.5) * 0.06, dy = m.g === "ship" ? -split * 3.1 * 0.55 * 0 : 0;
        if (m.g === "boost" && split > 0) { const a = split * 2.4, y = m.y - 1.5, c = Math.cos(a), d = Math.sin(a), k = 1 - sm(0.8, 1, split); place(j, m.x * c - y * d + split * 2.6, m.x * d + y * c + 1.5 - split * 8.5, m.z); o.S[j] = o.S[j + 1] = o.S[j + 2] = z * k * size; continue; }
        place(j, m.x, m.y + dy, m.z);
        // parts still on their way: they circle the rocket, then drop into place
        if (gone) { const p = (t * 0.22 + m.a) % 1, e = sm(0, 0.8, 1 - p), a = m.b * TAU + t * 0.7, r = 2 + m.c * 2.2; o.P[j] = lerp(o.P[j], Math.cos(a) * r, e); o.P[j + 1] = lerp(o.P[j + 1], 1 + m.a * 5, e); o.P[j + 2] = lerp(o.P[j + 2], Math.sin(a) * r, e); }
        o.S[j] = o.S[j + 1] = o.S[j + 2] = z * size; continue; }
      if (m.g === "pad") { o.P[j] = m.x; o.P[j + 1] = m.y - fall * 15; o.P[j + 2] = m.z; const k = 1 - sm(0.75, 1, fall); for (let d = 0; d < 3; d++) o.S[j + d] = (m.s.length ? m.s[d] : m.s) * k; if (m.x < -1.6 && m.y > -4.4) { o.P[j] -= lift * 1.6; } continue; }
      if (m.g === "fire") { const p = (t * (1.5 + m.c) + m.a) % 1, near = 1 - sm(1, 1.5, s), smoke = near > 0.05 && m.b < 0.62;
        if (smoke) { const p2 = (t * 0.45 + m.a) % 1, a = m.c * TAU, r = 0.6 + p2 * 5; o.P[j] = Math.cos(a) * r; o.P[j + 1] = -4.5 + p2 * (0.5 + m.a * 1.4) - fall * 15; o.P[j + 2] = Math.sin(a) * r * 0.7; o.S[j] = o.S[j + 1] = o.S[j + 2] = burn * near * Math.sin(p2 * Math.PI) * 0.6; o.C.set(p2 < 0.12 ? fire[2] : grey, j); }
        else { const a = m.b * TAU * 7, r = (0.5 * (1 - p) + 0.12) * Math.sqrt(m.c), l = split > 0.35 ? 1.9 : 3.3; place(j, Math.cos(a) * r, nozzle - p * l * (0.6 + m.c * 0.5), Math.sin(a) * r); o.S[j] = o.S[j + 1] = o.S[j + 2] = burn * (1 - p) * 0.3 * size; o.C.set(fire[Math.min(3, Math.floor(p * 4.4))], j); } continue; }
      if (m.g === "cloud") { const k = m.puff, y = 8.5 - ((k * 1.9 + t * 3.2 + s * 6) % 17), a = m.a * TAU, r = Math.sqrt(m.b), cx = (k % 2 ? 1 : -1) * (2.4 + (k * 7 % 5) * 0.55); o.P[j] = cx + Math.cos(a) * r * 1.7; o.P[j + 1] = y + Math.abs(Math.sin(a * 1.5)) * r * 0.7 * m.c; o.P[j + 2] = (k % 3 - 1) * 2 + Math.sin(a) * r * 0.9; o.S[j] = o.S[j + 1] = o.S[j + 2] = sky * (0.24 + m.c * 0.16) * (1 - sm(6.5, 8, Math.abs(y))); continue; }
      if (m.g === "star") { const v = lerp(1.2, 0.12, sm(3, 3.8, s)); o.P[j] = (m.a - 0.5) * 17; o.P[j + 1] = 7 - ((m.b * 14 + t * v * (0.4 + m.c)) % 14); o.P[j + 2] = -5 - m.c * 2; o.S[j] = o.S[j + 2] = dark * (0.05 + m.c * 0.08); o.S[j + 1] = o.S[j] * (1 + v * 3 * (1 - globe)); continue; }
      if (m.g === "earth") { const r = lerp(2.5, 0.75, away), a = t * 0.25, c = Math.cos(a), d = Math.sin(a), k = globe * r; o.P[j] = (m.x * c - m.z * d) * k + away * 3.6; o.P[j + 1] = m.y * k - 0.3 - (1 - globe) * 9 + away * 5; o.P[j + 2] = (m.x * d + m.z * c) * k - away * 2; o.S[j] = o.S[j + 1] = o.S[j + 2] = globe * lerp(0.2, 0.07, away); continue; }
      if (m.g === "sat") { const at = (k, u) => { const a = k / 7 * TAU + t * (0.3 + 0), e = k * 0.9; return [Math.cos(a) * 3.55, Math.sin(a) * 3.55 * Math.cos(e) - 0.3, Math.sin(a) * 3.55 * Math.sin(e)]; }, k = orbit, [x, y, w] = at(m.sat);
        if (m.beam !== undefined) { const [a, b, c] = at((m.sat + 1) % 7), u = (m.beam + t * 0.25) % 1; o.P[j] = lerp(x, a, u); o.P[j + 1] = lerp(y, b, u); o.P[j + 2] = lerp(w, c, u); o.S[j] = o.S[j + 1] = o.S[j + 2] = k * 0.075; continue; }
        const n = m.i; o.P[j] = x + (n < 8 ? (n % 2 - 0.5) * 0.15 : n < 24 ? ((n - 8) % 8 < 4 ? -1 : 1) * (0.22 + ((n - 8) % 4) * 0.12) : 0); o.P[j + 1] = y + (n < 8 ? ((n >> 1) % 2 - 0.5) * 0.15 : n < 24 ? (n < 16 ? 0.07 : -0.07) : 0.2); o.P[j + 2] = w + (n < 8 ? (n >> 2) * 0.15 : 0); o.S[j] = o.S[j + 1] = o.S[j + 2] = k * 0.14; continue; }
      if (m.g === "moon") { const up = sm(4.1, 4.85, s), y0 = -9.75 - (1 - up) * 8; if (m.flag) { const k = sm(4.8, 4.98, s); o.P[j] = m.x + 0.2; o.P[j + 1] = -4 + m.y * k; o.P[j + 2] = m.z + (m.flag === 2 ? Math.sin(t * 3 - m.k * 0.6) * 0.16 : 0); o.S[j] = o.S[j + 1] = o.S[j + 2] = m.s * k; } else { o.P[j] = m.x * 6; o.P[j + 1] = y0 + m.y * 6; o.P[j + 2] = m.z * 6; o.S[j] = o.S[j + 1] = o.S[j + 2] = up > 0.01 ? 0.45 : 0; } }
    } };
  return o;
}
