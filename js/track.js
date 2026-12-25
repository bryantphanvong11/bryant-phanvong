// The circuit: where the road goes, where each project stands beside it, and how the car behaves on it.
import { seeded, TAU } from "./kit.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const HALF = 6;   // half the road's width, in metres
const LINE = [[-90, -110], [0, -118], [95, -110], [168, -72], [184, 8], [138, 62], [72, 42], [18, -4], [-36, 22], [-24, 86], [42, 124], [58, 182], [-6, 214], [-92, 196], [-150, 136], [-136, 62], [-174, -10], [-164, -80]];

export function layout(count) {
  // a smooth loop through the points, sampled every metre
  const n = LINE.length, raw = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => LINE[(i + k + n) % n]); for (let t = 0; t < 60; t++) { const u = t / 60, u2 = u * u, u3 = u2 * u; raw.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u3))); } }
  const len = [0]; for (let i = 1; i <= raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i % raw.length][0] - raw[i - 1][0], raw[i % raw.length][1] - raw[i - 1][1]));
  const L = Math.round(len.at(-1)), P = []; for (let i = 0, j = 0; i < L; i++) { const s = i * len.at(-1) / L; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j]), a = raw[j], b = raw[(j + 1) % raw.length]; P.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f }); }
  const at = i => P[((i % L) + L) % L]; P.forEach((p, i) => { const a = at(i - 1), b = at(i + 1), d = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / d; p.tz = (b.z - a.z) / d; p.h = Math.atan2(p.tz, p.tx); });
  P.forEach((p, i) => { const a = at(i - 5), b = at(i + 5); let t = b.h - a.h; t -= Math.round(t / TAU) * TAU; p.k = t / 10; });
  const smooth = P.map((_, i) => { let s = 0; for (let k = -8; k <= 8; k++) s += at(i + k).k; return s / 17; }); P.forEach((p, i) => { p.k = smooth[i]; });
  // nearest point on the road. a hint from last time keeps the search short
  const near = (x, z, hint = -1) => { let best = 0, d = Infinity; const test = i => { const p = at(i), e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) { d = e; best = ((i % L) + L) % L; } }; if (hint >= 0) for (let k = -14; k <= 14; k++) test(hint + k); if (hint < 0 || d > 1600) for (let i = 0; i < L; i += 1) test(i); const p = P[best]; return { i: best, d: (x - p.x) * -p.tz + (z - p.z) * p.tx, far: Math.sqrt(d) }; };
  // every project gets a stand on whichever side has more room
  const stops = Array.from({ length: count }, (_, k) => { const s = Math.round(L * (k + 0.62) / count) % L, p = P[s], away = (x, z) => { let m = Infinity; for (let i = 0; i < L; i += 3) { const q = Math.abs(i - s), g = Math.min(q, L - q); if (g > 45) m = Math.min(m, Math.hypot(P[i].x - x, P[i].z - z)); } return m; }; const spot = [1, -1].map(side => { const x = p.x - p.tz * 21 * side, z = p.z + p.tx * 21 * side; return { x, z, side, room: Math.min(away(x, z), 60) - (p.k * side > 0 ? 6 : 0) }; }).sort((a, b) => b.room - a.room)[0]; const from = at(s - 20); return { ...spot, s, face: Math.atan2(from.x - spot.x, from.z - spot.z) }; });
  const rnd = seeded(97), trees = []; for (let i = 0; i < 2600 && trees.length < 330; i++) { const a = rnd() * TAU, r = 40 + rnd() * 250, x = Math.cos(a) * r, z = 45 + Math.sin(a) * r, q = near(x, z); if (q.far < 17 || stops.some(t => Math.hypot(t.x - x, t.z - z) < 17) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 4.2)) continue; trees.push({ x, z, h: 6 + rnd() * 8, t: rnd() }); }
  return { P, L, at, near, stops, trees };
}

// Everything solid you can bump into: a list of circles
export function solids({ P, stops, trees }) {
  const out = trees.map(t => [t.x, t.z, 0.9]); for (const t of stops) { out.push([t.x, t.z, 9.4]); const p = P[t.s]; for (const k of [1, -1]) out.push([p.x - p.tz * 9 * k, p.z + p.tx * 9 * k, 0.8]); } for (const k of [1, -1]) out.push([P[0].x - P[0].tz * 9 * k, P[0].z + P[0].tx * 9 * k, 0.8]); return out;
}

export function newCar(road) { const p = road.at(-14); return { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, steer: 0, yaw: 0, spin: 0, i: road.L - 14, d: 0, v: 0, slip: 0, roll: 0, pitch: 0, grass: false, hit: 0, gas: 0, brake: 0 }; }

// how fast you can go here and still make every bend ahead
function pace(road, i, side, brake, most) { let top = most; for (let k = 0; k < 88; k += 4) { const b = side / Math.max(0.0015, Math.abs(road.at(i + k).k)); top = Math.min(top, Math.sqrt(b + 2 * brake * k)); } return top; }

// one small step of driving. go and turn run from -1 to 1
export function step(car, { go, turn, hand }, road, walls, dt) {
  const c = Math.cos(car.h), s = Math.sin(car.h); let f = car.vx * c + car.vz * s, r = -car.vx * s + car.vz * c; const v = Math.abs(f), grip = car.grass ? 8 : 21;
  car.gas = Math.max(0, go); car.brake = go < 0 && f > 0.5 ? -go : 0; let a = 0;
  if (go > 0) a = f < -0.3 ? 18 : go * 12.5 * (1 - (v / 66) ** 2); else if (go < 0) a = f > 0.5 ? go * 22 : go * 6 * (1 - v / 9); if (hand) a -= Math.sign(f) * 9;
  // a light hand on the brakes before a bend, so holding the gas is enough to get round
  if (go > 0 && !hand && !car.grass && f > 14) { const top = pace(road, car.i, 15.5, 11, 56) * 1.06; if (f > top) a = Math.max(-17, (top - f) * 3); }
  a -= f * 0.055 + Math.sign(f) * Math.min(0.5, v) * (go ? 0.6 : 1.8); if (car.grass && v > 11) a -= Math.sign(f) * (v - 11) * 0.95; const was = f; f += a * dt; if (!go && Math.abs(f) < 0.12) f = 0;
  car.steer += (turn * 0.58 / (1 + v * 0.05) - car.steer) * Math.min(1, dt * 9);
  let want = f * Math.tan(car.steer) / 2.457; const most = (hand ? 24 : grip) / Math.max(v, 5); want = clamp(want, -most, most); car.yaw += (want - car.yaw) * Math.min(1, dt * 11);
  // let go of the wheel and the car straightens up along the road
  const p = road.at(car.i); if (!turn && v > 6 && Math.abs(car.d) < HALF + 1) { let e = p.h - car.h; e -= Math.round(e / TAU) * TAU; if (Math.abs(e) < 0.6) car.h += e * dt * 1.1; }
  car.h += car.yaw * dt; r *= Math.exp(-dt * (hand ? 1.7 : car.grass ? 3.2 : 7.5)); r -= car.yaw * f * dt * (hand ? 0.75 : 0.22);
  const C = Math.cos(car.h), S = Math.sin(car.h); car.vx = f * C - r * S; car.vz = f * S + r * C; car.x += car.vx * dt; car.z += car.vz * dt;
  const q = road.near(car.x, car.z, car.i); car.i = q.i; car.d = q.d; car.grass = Math.abs(q.d) > HALF + 1.3 || q.far > HALF + 6;
  if (q.far > 62) { const b = road.P[q.i], k = (q.far - 62) / q.far; car.x += (b.x - car.x) * k; car.z += (b.z - car.z) * k; car.vx *= 0.96; car.vz *= 0.96; }
  car.hit = Math.max(0, car.hit - dt * 3); for (const [x, z, R] of walls) { const dx = car.x - x, dz = car.z - z, m = R + 1.35; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz); if (d >= m) continue; const nx = dx / (d || 1), nz = dz / (d || 1), into = car.vx * nx + car.vz * nz; car.x = x + nx * m; car.z = z + nz * m; if (into < 0) { car.vx -= into * 1.35 * nx; car.vz -= into * 1.35 * nz; car.hit = Math.min(1, -into / 14); } }
  car.v = f; car.slip = Math.abs(r) + (hand && v > 5 ? 2 : 0); car.spin -= (hand && f > 3 ? f * 0.25 : f) * dt / 0.355;
  car.roll += (clamp(-car.yaw * f * 0.0021, -0.045, 0.045) - car.roll) * Math.min(1, dt * 7); car.pitch += (clamp((f - was) / dt * 0.0014, -0.032, 0.02) - car.pitch) * Math.min(1, dt * 7);
}

// the driver you can hand over to: looks up the road, brakes for bends, stops at the next stand
export function chauffeur(car, road, stopAt) {
  const v = Math.max(0, car.v), aim = road.at(car.i + Math.round(7 + v * 0.42)); let e = Math.atan2(aim.z - car.z, aim.x - car.x) - car.h; e -= Math.round(e / TAU) * TAU;
  let top = pace(road, car.i, 13.5, 10, 50);
  if (stopAt !== null) { const gap = ((stopAt - car.i) % road.L + road.L) % road.L; if (gap < 200) top = Math.min(top, Math.sqrt(Math.max(0, 2 * 7.5 * (gap - 3)))); if (gap <= 4 || gap > road.L - 12) return { go: v > 0.6 ? -1 : 0, turn: 0, hand: false, done: v <= 0.6 }; }
  return { go: clamp((top - v) * 0.55, -1, 1), turn: clamp(e * 3.2, -1, 1), hand: false, done: false };
}
