// Ghost laps. A lap is where the car was four times a second: how far round, and how far from the middle of the road.
// That is small enough to fit in a link, so anyone can send their lap to a friend.
export const GRID = 14, RATE = 4;   // the race starts 14 metres before the line, from a standstill

// the lap everyone races first. replace it with the part after "#race=" of any challenge link
export const HOUSE = { name: "the ghost", code: "ARCYqwBtBG0LbhNxGXYheih8Ln00gDuBQIFGgkqCUINUglmCXINfgl-CX4JfgmCCX4Jfg1-DX4RfhV-HYIdfhl-FX4Zgh1-JYItgjl-SWZVWk1mRXI9fjmCNYIxhjV-PXpNZlFmSXZBgkGCRXJJWlVCXSZVFkkmRTZBRjFaJWYheh1-LX45djWCIXINYfVF1S2xIaEFpP2tGbkxwUHBTbk9rS2hHaUFtRG5Jb05yU3NXcldvU2xPaUtrTG9RdFR4WX1bgleKU5JPk0-QU49Xj1eSU5VNmEeYQZM-jkKNR49NjVCKVotajF2MYY1gjmCMYIpfiWCJX4lgiWCKX4tgi2CKYIpfimCKYItdjVmRUpVOmEeWR5NLkE6KU4VXf1V3Um5NakprS25QcVN1WHlbfV-DXYpbkFeQWY1ejGCNYI9fkVqTVJVPlUqUT5JSj1aMWopeiF-GX4RbhA" };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function encode({ time, s, d }) {
  const b = new Uint8Array(4 + s.length * 2), cs = Math.round(time * 100); b[0] = 1; b[1] = cs >> 8; b[2] = cs & 255; b[3] = s.length & 255; let at = 0;
  s.forEach((v, i) => { const step = clamp(Math.round((v - at) * 10), 0, 255); at += step / 10; b[4 + i * 2] = step; b[5 + i * 2] = clamp(Math.round(d[i] * 10), -128, 127) + 128; });
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// anything that isn't a sensible lap comes back as null
export function decode(code, L) {
  try {
    const b = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), time = (b[1] * 256 + b[2]) / 100, n = (b.length - 4) / 2; if (b[0] !== 1 || !Number.isInteger(n) || (n & 255) !== b[3] || time < 20 || Math.abs(n / RATE - time) > 1) return null;
    const s = [], d = []; let at = 0; for (let i = 0; i < n; i++) { at += b[4 + i * 2] / 10; s.push(at); d.push((b[5 + i * 2] - 128) / 10); } return Math.abs(at - L - GRID) < 40 ? { time, s, d } : null;
  } catch { return null; }
}
const curve = (a, k) => { const i = clamp(Math.floor(k), 0, a.length - 2), t = clamp(k - i, 0, 1), p = a[Math.max(0, i - 1)], q = a[i], r = a[i + 1], s = a[Math.min(a.length - 1, i + 2)]; return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t); };
function spot(lap, road, t) {
  const k = Math.max(0, t * RATE), s = curve(lap.s, k), d = curve(lap.d, k), i = road.L - GRID + s, f = i - Math.floor(i), a = road.at(Math.floor(i)), b = road.at(Math.floor(i) + 1), tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f; return { x: a.x + (b.x - a.x) * f - tz * d, z: a.z + (b.z - a.z) * f + tx * d, s };
}
export function where(lap, road, t) {
  const p = spot(lap, road, t), a = spot(lap, road, Math.max(0, t - 0.05)), b = spot(lap, road, Math.max(0.1, t + 0.05)), i = road.at(Math.floor(road.L - GRID + p.s)), far = Math.hypot(b.x - a.x, b.z - a.z); let e = Math.atan2(b.z - a.z, b.x - a.x) - i.h; e -= Math.round(e / (Math.PI * 2)) * Math.PI * 2;
  return { ...p, h: i.h + e * clamp((far * 10 - 2) / 6, 0, 1), v: far * 10 };   // barely moving: point along the road
}
// when the ghost was this far round
export function timeAt(lap, s) { const a = lap.s; let i = 0; while (i < a.length - 2 && a[i + 1] < s) i++; return (i + clamp((s - a[i]) / Math.max(0.01, a[i + 1] - a[i]), 0, 1)) / RATE; }

// one race against the clock. feed it the car after every small step
export function race(road, lap) {
  return {
    lap, t: -3, s: 0, S: [], D: [], cut: false, last: road.L - GRID, done: false,
    step(car, dt) {
      if (this.done) return; this.t += dt; if (this.t < 0) return; let m = car.i - this.last; if (m > road.L / 2) m -= road.L; if (m < -road.L / 2) m += road.L; if (Math.abs(m) > 45) this.cut = true; this.last = car.i; this.whole = (this.whole ?? 0) + m;
      const p = road.P[car.i], was = this.s, side = (car.x - p.x) * -p.tz + (car.z - p.z) * p.tx; this.s = this.whole + (car.x - p.x) * p.tx + (car.z - p.z) * p.tz; if (this.t * RATE >= this.S.length) { this.S.push(Math.max(this.s, this.S.at(-1) ?? 0)); this.D.push(side); }
      const goal = road.L + GRID; if (this.s >= goal) { this.t -= dt * clamp((this.s - goal) / Math.max(0.001, this.s - was), 0, 1); this.S.push(this.s); this.D.push(side); this.done = true; }
    },
    get result() { return { time: this.t, s: this.S, d: this.D }; },
  };
}
