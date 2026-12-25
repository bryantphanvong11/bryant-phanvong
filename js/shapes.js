// Every formation the blocks can take. Each returns typed arrays: P position, S size, C colour.
import { N, TAU, INK, WHITE, RED, BLUE, YELLOW, GREEN, SKY, PINK, ORANGE, seeded, rgb, pack, vox, line, word } from "./kit.js";
import { globe, car, builds, mission } from "./scenes.js";
export { N, seeded };

export const SHAPES = {
  globe, car, builds, mission,
  pages() {
    const cols = 139, st = 0.15, rnd = seeded(8251), out = [];
    for (let i = 0; i < N; i++) out.push([(i % cols - cols / 2) * st, 0, (Math.floor(i / cols) - 36.5) * st, [st * 0.8, 0.12, st * 0.8], WHITE]);
    const rank = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rank[i], rank[j]] = [rank[j], rank[i]]; }
    // duplicates sit together: 210 pages in 54 groups
    const twins = new Uint8Array(N); for (let g = 0, left = 210; g < 54; g++) { const n = g < 48 ? 4 : 3, at = (Math.floor(g / 9) * 12 + 5) * cols + (g % 9) * 15 + 8; for (let k = 0; k < n && left; k++, left--) twins[at + (k % 2) * 2 + Math.floor(k / 2) * 2 * cols] = 1; }
    const o = pack(out, 21, 9), white = rgb(WHITE), hot = rgb(YELLOW), cold = rgb(0x5575ff);
    return Object.assign(o, { sort: { n: N }, tick(t) {
      const { n, groups } = o.sort;
      for (let i = 0; i < N; i++) {
        const x = o.P[i * 3], z = o.P[i * 3 + 2], wave = Math.sin(x * 0.55 + t * 1.1) * Math.cos(z * 0.6 - t * 0.7);
        const on = n === N ? 2 : groups ? twins[i] : rank[i] < n ? 1 : 0, h = on === 2 ? 0.45 + wave * 0.32 : on ? (groups ? 2.4 : 1) + wave * 0.25 : 0.06;
        o.S[i * 3 + 1] = h; o.P[i * 3 + 1] = h / 2 + (on === 2 ? wave * 0.5 : 0) - 0.4;
        if (groups && on) o.S[i * 3] = o.S[i * 3 + 2] = 0.26; else o.S[i * 3] = o.S[i * 3 + 2] = 0.12;
        const c = on === 2 ? white : on ? hot : cold; o.C[i * 3] = c[0]; o.C[i * 3 + 1] = c[1]; o.C[i * 3 + 2] = c[2];
      }
    } });
  },
  keyboard() {
    const F = { A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010", Z: "111001010100111" };
    const st = 0.17, out = [], owner = [], keys = {};
    const key = (name, x0, z0, w, face) => { keys[name] = 0; for (let x = 0; x < w; x++) for (let z = 0; z < 7; z++) { const mark = F[name] && x > 1 && x < 5 && z > 0 && z < 6 && F[name][(z - 1) * 3 + x - 2] === "1"; out.push([x0 + x * st, 0, z0 + z * st, [st * 0.96, 0.8, st * 0.96], mark ? INK : face]); owner.push(name); } };
    ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].forEach((row, r) => [...row].forEach((c, i) => key(c, -6.8 + r * 0.5 + i * 1.36, -2.7 + r * 1.36, 7, WHITE)));
    key("ENTER", -6.8 + 0.5 + 9 * 1.36, -1.34, 5, BLUE); key("ESCAPE", -6.8 + 1 + 7 * 1.36, 0.02, 14, RED); key(" ", -4.4, 1.38, 51, WHITE);
    for (let x = 0; x < 30; x++) for (let z = 0; z < 13; z++) { out.push([-7.25 + x * 0.5, -0.75, -3.1 + z * 0.5, [0.5, 0.5, 0.5], INK]); owner.push(""); }
    const o = pack(out, 15, 8, { press: k => { if (k in keys) keys[k] = 1; } }), show = "HELLO "; let beat = -1;
    o.tick = (t, q, dt, idle) => { const b = Math.floor(t * 2.2); if (b !== beat) { beat = b; if (idle > 3) o.press(show[((b % 6) + 6) % 6]); } for (const k in keys) keys[k] = Math.max(0, keys[k] - dt * 2.6); for (let i = 0; i < o.n; i++) if (owner[i]) o.P[i * 3 + 1] = -keys[owner[i]] * 0.55; };
    return o;
  },
  jarvis() {
    const out = [], n = 3400, ring = [[3.4, 0.5, 0.2, 900, YELLOW, 0.7], [4.2, -0.9, 0.5, 1100, WHITE, -0.5], [5, 1.35, -0.3, 1300, SKY, 0.35]], meta = [];
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.13, i % 7 ? BLUE : WHITE]); meta.push(-1); }
    ring.forEach(([r, , , c, col], k) => { for (let i = 0; i < c; i++) { out.push([r, 0, 0, (i % (c / 4 | 0)) < 40 ? 0.24 : 0.1, col]); meta.push(k); } });
    const base = Float32Array.from(out.flatMap(p => p.slice(0, 3))), at = [0, n, n + 900, n + 2000], o = pack(out, 10, 10);
    o.tick = t => { for (let i = 0; i < o.n; i++) {
      const k = meta[i], j = i * 3;
      if (k < 0) { const x = base[j], y = base[j + 1], z = base[j + 2], s = 2.1 + Math.sin(x * 4 + t * 2) * Math.sin(y * 5 - t * 1.6) * 0.28, c = Math.cos(t * 0.4), d = Math.sin(t * 0.4); o.P[j] = (x * c - z * d) * s; o.P[j + 1] = y * s; o.P[j + 2] = (x * d + z * c) * s; continue; }
      const [r, tx, tz, c, , v] = ring[k], m = i - at[k + 1], a = m / c * TAU + t * v, w = (m % 3 - 1) * 0.13; let x = Math.cos(a) * r, y = w, z = Math.sin(a) * r;
      const y1 = y * Math.cos(tx) - z * Math.sin(tx), z1 = y * Math.sin(tx) + z * Math.cos(tx); o.P[j] = x * Math.cos(tz) - y1 * Math.sin(tz); o.P[j + 1] = x * Math.sin(tz) + y1 * Math.cos(tz); o.P[j + 2] = z1;
    } };
    return o;
  },
  llm() {
    const out = [], L = 7, m = 22, rnd = seeded(77), seed = [];
    for (let k = 0; k < L; k++) for (let x = 0; x < m; x++) for (let z = 0; z < m; z++) { out.push([(x - 10.5) * 0.36, (k - 3) * 1.45, (z - 10.5) * 0.36, 0.2, INK]); seed.push(rnd()); }
    const o = pack(out, 9.5, 11, { fire: 0 }), a = rgb(INK), b = rgb(WHITE);
    o.tick = t => { const w = (t * 2.4) % (L + 3); for (let i = 0; i < o.n; i++) { const k = Math.floor(i / (m * m)), near = Math.max(0, 1 - Math.abs(k - w) * 0.75), on = near * (Math.sin(seed[i] * 50 + Math.floor(t * 2.4 / (L + 3)) * 9 * seed[i]) > 0.1 ? 1 : 0.1), s = 0.17 + on * 0.17; o.S[i * 3] = o.S[i * 3 + 1] = o.S[i * 3 + 2] = s; for (let c = 0; c < 3; c++) o.C[i * 3 + c] = a[c] + (b[c] - a[c]) * on; } };
    return o;
  },
  path() {
    const out = [], rnd = seeded(41), st = 0.23, tones = [BLUE, INK, WHITE, RED, BLUE, WHITE];
    for (let bx = 0; bx < 5; bx++) for (let bz = 0; bz < 5; bz++) {
      const h = Math.round(6 + rnd() * 10 + (bx === 2 && bz === 2 ? 20 : 0) + (4 - Math.hypot(bx - 2, bz - 2) * 2) * 3), c = tones[Math.floor(rnd() * 6)], x0 = (bx - 2) * 2.1, z0 = (bz - 2) * 2.1;
      for (let y = 0; y < h; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { if (Math.abs(x) < 3 && Math.abs(z) < 3 && y < h - 1) continue; const win = y % 2 && y < h - 1 && (Math.abs(x) === 3 ? z : x) % 2; out.push([x0 + x * st, y * st, z0 + z * st, st * 0.96, win ? (rnd() > 0.25 ? YELLOW : SKY) : c]); }
    }
    const o = pack(out, 13, 11), y0 = o.P.slice();
    o.tick = (t, q) => { for (let i = 0; i < N; i++) { const x = o.P[i * 3], z = o.P[i * 3 + 2], bx = Math.round(x / 2.1), bz = Math.round(z / 2.1), g = Math.min(1, 0.35 + q * 1.1 + Math.sin(t * 0.9 + bx * 1.7 + bz * 2.3) * 0.12); o.P[i * 3 + 1] = y0[i * 3 + 1] * g - 3.2; } };
    return o;
  },
  edstudy() {
    const book = [[0, 4.2, 2.8, RED, 0], [1, 3.7, 2.6, YELLOW, 0.5], [2, 4, 2.7, BLUE, -0.4], [3, 3.2, 2.4, PINK, 0.3]];
    return pack(vox([23, 15, 15], 0.2, (x, y, z) => { const k = Math.floor((y + 3.1) / 1.55); if (k < 0 || k > 3) return null; const [, w, d, c, o] = book[k], u = x - o, v = (y + 3.1) % 1.55; if (Math.abs(u) > w || Math.abs(z) > d) return null; if (v < 0.22 || v > 1.3 || u < -w + 0.25) return c; return Math.abs(z) > d - 0.35 || u > w - 0.35 ? null : WHITE; }), 10.5, 9);
  },
  slow() {
    const m = 100, st = 0.13, out = []; for (let i = 0; i < m * m; i++) out.push([(i % m - 50) * st, 0, (Math.floor(i / m) - 50) * st, [st, 1, st], WHITE]);
    const o = pack(out, 15, 10), dim = rgb(0x343a55), lit = [1, 1, 1];
    o.tick = t => { t *= 0.6; for (let i = 0; i < o.n; i++) { const x = o.P[i * 3], z = o.P[i * 3 + 2], h = 1.7 + Math.sin(x * 0.7 + t * 0.7) * Math.cos(z * 0.6 - t * 0.5) + 0.6 * Math.sin(x * 1.2 - z * 0.9 + t * 0.4) + 0.3 * Math.cos(z * 1.9 + x * 0.6), f = (h * 2.6) % 1, on = f > 0 && f < 0.3 ? 1 : 0; o.S[i * 3 + 1] = Math.max(0.1, h); o.P[i * 3 + 1] = h / 2 - 1.4; const c = on ? lit : dim; o.C[i * 3] = c[0]; o.C[i * 3 + 1] = c[1]; o.C[i * 3 + 2] = c[2]; } };
    return o;
  },
  trader() {
    const K = 26, L = 20, out = [], up = rgb(GREEN), down = rgb(0xe5261f), vol = K * 27;
    for (let k = 0; k < K; k++) { for (let y = 0; y < L; y++) for (let a = 0; a < 9; a++) out.push([0, 0, 0, 0.13, GREEN]); for (let y = 0; y < 14; y++) out.push([0, 0, 0, 0.06, INK]); }
    const per = L * 9 + 14, v0 = out.length;
    for (let k = 0; k < K; k++) for (let a = 0; a < 27; a++) out.push([0, 0, 0, [0.13, 0.1, 0.13], GREEN]);
    for (let x = 0; x < 58; x++) for (let z = 0; z < 26; z++) out.push([(x - 28.5) * 0.25, -4.1, (z - 12.5) * 0.25, [0.235, 0.12, 0.235], x % 8 === 0 || z % 5 === 0 ? BLUE : INK]);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 72; x++) out.push([(x - 35.5) * 0.2, -2.6 + y * 1.5, -3.1, [0.11, 0.05, 0.05], 0x9aa6c4]);
    const o = pack(out, 15, 10, { bias: 0 }); let base = 0, lift = 0;
    const price = i => Math.sin(i * 0.45) * 1.3 + Math.sin(i * 1.7 + 1) * 0.7 + Math.sin(i * 0.17) * 0.9;
    o.tick = (t, q, dt, idle, still) => { base += dt * 1.1; lift += (o.bias - lift) * (still ? 1 : Math.min(1, dt * 1.6)); const s = Math.floor(base), f = base - s;
      for (let k = 0; k < K; k++) { const tilt = i => 0.6 + price(s + i) + lift * Math.max(0, (i - K * 0.45)) * 0.28, a = tilt(k), b = tilt(k + 1), lo = Math.min(a, b), h = Math.max(0.2, Math.abs(a - b)), c = b >= a ? up : down, x = (k - f - K / 2) * 0.54, at = k * per, V = 0.35 + h * 0.75 + Math.abs(Math.sin((s + k) * 2.3)) * 0.4;
        for (let i = 0; i < per; i++) { const j = (at + i) * 3; if (i < L * 9) { o.P[j] = x + (i % 3 - 1) * 0.135; o.P[j + 2] = (Math.floor(i / 3) % 3 - 1) * 0.135; o.P[j + 1] = lo + (Math.floor(i / 9) + 0.5) / L * h; o.S[j + 1] = h / L; o.C[j] = c[0]; o.C[j + 1] = c[1]; o.C[j + 2] = c[2]; } else { o.P[j] = x; o.P[j + 2] = 0; o.P[j + 1] = lo - 0.5 + (i - L * 9) / 14 * (h + 1); o.S[j + 1] = (h + 1) / 14; } }
        for (let i = 0; i < 27; i++) { const j = (v0 + k * 27 + i) * 3; o.P[j] = x + (i % 3 - 1) * 0.135; o.P[j + 2] = 1.7 + (Math.floor(i / 3) % 3 - 1) * 0.135; o.P[j + 1] = -4 + (Math.floor(i / 9) + 0.5) / 3 * V; o.S[j + 1] = V / 3; o.C[j] = c[0]; o.C[j + 1] = c[1]; o.C[j + 2] = c[2]; } } };
    return o;
  },
  homes() {
    const st = 0.2, out = [], roofs = [RED, BLUE, INK, ORANGE, YELLOW, RED, INK, BLUE, RED];
    for (let i = 0; i < 9; i++) { const X = (i % 3 - 1) * 4.1, Z = (Math.floor(i / 3) - 1) * 4;
      for (const b of vox([7, 11, 6], st, (x, y, z, a, b, c) => { if (b < -10) return null; if (b < -2) return Math.abs(a) > 6 || Math.abs(c) > 5 ? null : c === 5 && a > 0 && a < 4 && b < -5 ? roofs[i] : c === 5 && a < -1 && a > -5 && b > -8 && b < -4 ? SKY : Math.abs(a) === 6 && Math.abs(c) < 2 && b > -8 && b < -4 ? SKY : WHITE; const w = 7 - (b + 2); return Math.abs(a) <= w && w >= 0 ? roofs[i] : a > 2 && a < 5 && c === -2 && b < 4 ? INK : null; })) out.push([b[0] + X, b[1], b[2] + Z, b[3], b[4]]);
      for (let k = 0; k < 16; k++) out.push([X + (k % 4 - 1.5) * 0.95, -2.2, Z + (Math.floor(k / 4) - 1.5) * 0.93, [0.95, 0.2, 0.93], GREEN]); }
    const o = pack(out, 13.5, 10), y0 = o.P.slice(); o.tick = t => { for (let i = 0; i < N; i++) { const k = Math.round(o.P[i * 3] / 4.1) * 1.9 + Math.round(o.P[i * 3 + 2] / 4) * 1.3; o.P[i * 3 + 1] = y0[i * 3 + 1] + Math.max(0, Math.sin(t * 1.6 + k)) ** 6 * 0.7; } };
    return o;
  },
  pho() {
    const rnd = seeded(9), r = y => 1.7 + 2.9 * Math.sqrt(Math.max(0, (y + 2.4) / 3.4));
    const out = vox([25, 14, 25], 0.19, (x, y, z) => { const d = Math.hypot(x, z); if (y < -2.8 || y > 1) return null; if (y < -2.4) return d < 1.7 ? WHITE : null; if (d > r(y)) return null; if (d > r(y) - 0.3) return y > 0.35 && y < 0.7 ? BLUE : WHITE; return y < 0.45 && y > 0.05 ? 0xe07b1a : y <= 0.05 && d > r(y) - 0.6 ? WHITE : null; });
    for (let k = 0; k < 16; k++) { const cx = (rnd() - 0.5) * 4, cz = (rnd() - 0.5) * 4, R = 0.6 + rnd() * 0.9; for (let a = 0; a < 34; a++) out.push([cx + Math.cos(a / 34 * TAU) * R, 0.62 + Math.sin(a * 0.6 + k) * 0.12, cz + Math.sin(a / 34 * TAU) * R, 0.15, 0xfff0c2]); }
    for (let k = 0; k < 4; k++) for (let a = 0; a < 40; a++) out.push([-2.2 + k * 0.8 + (a % 8) * 0.13, 0.85 + k * 0.05, -1.9 + Math.floor(a / 8) * 0.17, 0.17, k % 2 ? 0xb5533c : 0xd77a63]);
    for (let k = 0; k < 70; k++) out.push([0.8 + rnd() * 2, 0.85 + rnd() * 0.2, 0.2 + rnd() * 1.6, [0.3, 0.07, 0.18], GREEN]);
    for (const q of [0, 0.5]) out.push(...line([0.6, 0.6, -0.6 - q], [5, 4.6, 1.2 - q], 0.09, 0.17, YELLOW), ...line([0.6, 0.6, -0.6 - q], [5, 4.6, 1.2 - q], 0.09, 0.17, YELLOW));
    const from = out.length; for (let k = 0; k < 160; k++) out.push([0, 1, 0, 0.16, WHITE]);
    const drop = out.length - N; if (drop > 0) { const keep = out.filter((_, i) => i >= from - 1400 || i % Math.ceil((from - 1400) / drop)); out.length = 0; out.push(...keep); }
    const o = pack(out, 11.5, 9), s0 = o.n - 160; o.tick = t => { for (let k = 0; k < 160; k++) { const j = (s0 + k) * 3, p = (t * 0.16 + k / 160) % 1, lane = k % 3 - 1; o.P[j] = lane * 1.3 + Math.sin(p * 9 + lane) * 0.4; o.P[j + 1] = 1.1 + p * 4; o.P[j + 2] = Math.cos(p * 7 + lane) * 0.4; o.S[j] = o.S[j + 1] = o.S[j + 2] = 0.24 * Math.sin(p * Math.PI); } };
    return o;
  },
  momoya() {
    const out = [], fill = [ORANGE, 0xe5261f, YELLOW], at = [[-2.75, -1.3, 0], [2.75, -1.3, 0], [0, 2.1, -0.3]];
    at.forEach(([X, Y, Z], k) => { for (const b of vox([13, 13, 5], 0.19, (x, y, z) => { const d = Math.hypot(x, y); if (d > 2.4) return null; if (d > 2.12) return INK; if (Math.hypot(x + 0.25, y - 0.1) < 0.95) return fill[k]; if (Math.hypot(x - 0.95, y + 0.55) < 0.42) return GREEN; return WHITE; })) out.push([b[0] + X, b[1] + Y, b[2] + Z, b[3], b[4]]); });
    for (let k = 0; k < 220; k++) out.push([(k % 22 - 10.5) * 0.52, -3.95, (Math.floor(k / 22) - 4.5) * 0.42, [0.52, 0.3, 0.42], 0x8a4b2a]);
    const o = pack(out, 12, 10), p0 = o.P.slice(), own = Array.from(p0).filter((_, i) => i % 3 === 0).map((x, i) => p0[i * 3 + 1] < -3.8 ? -1 : p0[i * 3 + 1] > 0.9 && Math.abs(x) < 2.5 && Math.hypot(x, p0[i * 3 + 1] - 2.1) < 2.6 ? 2 : Math.hypot(x, p0[i * 3 + 1] - 2.1) < 2.45 ? 2 : x < 0 ? 0 : 1);
    o.tick = t => { for (let i = 0; i < N; i++) { const k = own[i]; if (k < 0) continue; const [X, Y] = at[k], x = p0[i * 3] - X, y = p0[i * 3 + 1] - Y, a = Math.sin(t * 0.8 + k * 2) * 0.5, c = Math.cos(a), s = Math.sin(a); o.P[i * 3] = X + x * c - y * s; o.P[i * 3 + 1] = Y + x * s + y * c; } };
    return o;
  },
  cap() {
    const out = vox([23, 14, 23], 0.2, (x, y, z) => y > 0.9 && y < 1.35 && Math.abs(x) < 4.4 && Math.abs(z) < 4.4 ? (Math.abs(x) > 4.1 || Math.abs(z) > 4.1 ? BLUE : INK) : y > -1.7 && y <= 0.9 && Math.hypot(x, z) < 2.7 ? (y < -1.3 ? BLUE : INK) : null);
    out.push(...line([0, 1.5, 0], [4.4, 1.5, 4.4], 0.08, 0.2, YELLOW), ...line([4.4, 1.5, 4.4], [4.5, -1.2, 4.5], 0.05, 0.2, YELLOW));
    for (let k = 0; k < 160; k++) out.push([4.5 + (k % 4 - 1.5) * 0.17, -1.3 - Math.floor(k / 16) * 0.17, 4.5 + (Math.floor(k / 4) % 4 - 1.5) * 0.17, 0.16, YELLOW]);
    const o = pack(out, 12.5, 9), y0 = o.P.slice(); o.tick = t => { const l = Math.sin(t * 1.1) * 0.35; for (let i = 0; i < N; i++) o.P[i * 3 + 1] = y0[i * 3 + 1] + l; }; return o;
  },
  million() {
    const out = []; for (let i = 0; i < N; i++) out.push([(i % 22 - 10.5) * 0.36, (Math.floor(i / 462) - 10.5) * 0.36, (Math.floor(i / 22) % 21 - 10) * 0.36, 0.34, YELLOW]);
    const o = pack(out, 11, 11, { filled: 0 }), on = rgb(YELLOW), off = rgb(0x4fae86); let f = 0;
    o.tick = (t, q, dt, idle, still) => { f += (o.filled - f) * (still ? 1 : Math.min(1, dt * 5)); for (let i = 0; i < N; i++) { const lit = i < f, s = lit ? 0.345 : 0.07, c = lit ? on : off; o.S[i * 3] = o.S[i * 3 + 1] = o.S[i * 3 + 2] = s; o.C[i * 3] = c[0]; o.C[i * 3 + 1] = c[1]; o.C[i * 3 + 2] = c[2]; } };
    return o;
  },
  hi() {
    const tones = [RED, BLUE, YELLOW, GREEN, SKY, PINK, ORANGE, WHITE], t = word(["HI!"], 42, 9, (x, y) => tones[(Math.floor(x * 12) * 3 + Math.floor(y * 7) * 5) % 8]);
    const o = pack(t.pts, t.w + 1, t.h + 1.5), z0 = o.P.slice(); o.tick = s => { for (let i = 0; i < N; i++) o.P[i * 3 + 2] = z0[i * 3 + 2] + Math.sin(z0[i * 3] * 1.1 + s * 2) * 0.45; }; return o;
  },
};
