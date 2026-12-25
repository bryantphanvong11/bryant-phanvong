// A 4.0-litre flat-six, made up as it goes. Nothing here is a recording: every bang in every cylinder is worked out
// from the crank angle, then sent through headers, mufflers and tailpipes, with the six throttles breathing in on top.
const FIRE = [1, 6, 2, 4, 3, 5];                                   // the order the cylinders fire, 120 degrees apart
const HEADER = { 1: 0.44, 2: 0.52, 3: 0.61, 4: 0.46, 5: 0.63, 6: 0.55 };   // metres of pipe to the collector. never quite equal, which is the grit in the note
const HEAT = 490;                                                  // speed of sound in hot exhaust, m/s. with 83 cm to the muffler the pipes ring at 440 Hz, right where six cylinders fire at the redline
// fitted against a real GT3 RS: how rough each bang is, how far the exhaust opens up
export const TUNE = { soft: 0.286, rag: 0.81, hiss: 0.041, life: 0.18, late: 8, rasp: 0.76, open: 2200 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// small building blocks: a delay line, a two-pole filter
class Pipe {
  constructor(n) { this.b = new Float32Array(1 << Math.ceil(Math.log2(n + 4))); this.m = this.b.length - 1; this.i = 0; }
  put(x) { this.i = (this.i + 1) & this.m; this.b[this.i] = x; }
  at(d) { const k = Math.floor(d), f = d - k, a = this.b[(this.i - k) & this.m]; return a + (this.b[(this.i - k - 1) & this.m] - a) * f; }
  add(d, x) { const k = Math.floor(d), f = d - k; this.b[(this.i + k) & this.m] += x * (1 - f); this.b[(this.i + k + 1) & this.m] += x * f; }
}
class Band {   // state-variable filter: low, band and high at once, safe to sweep
  constructor(fs, f, q) { this.fs = fs; this.a = this.b = 0; this.set(f, q); }
  set(f, q = this.q) { this.q = q; const g = this.g = Math.tan(Math.PI * Math.min(f, this.fs * 0.45) / this.fs); this.k = 1 / q; this.d = 1 / (1 + g * (g + this.k)); }
  run(x) { const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.low = v2; this.band = v1 * this.k; this.high = x - this.k * v1 - v2; return this; }
}

export class Engine {
  constructor(fs, seed = 7) {
    this.fs = fs; this.seed = seed; this.turn = 0; this.now = { rpm: 0, load: 0, on: 0, speed: 0, skid: 0, grass: 0, starter: 0, inside: 0.3, whine: 0 }; this.to = { ...this.now };
    this.cyl = FIRE.map((n, k) => ({ n, at: k / 6 + (this.rnd() - 0.5) * 0.004, bank: n > 3 ? 1 : 0, d: HEADER[n] / HEAT * fs, gain: (n > 3 ? 0.88 : 1) + (this.rnd() - 0.5) * 0.12, life: 1, pop: 0, off: 0 }));
    this.head = [new Pipe(fs * 0.02), new Pipe(fs * 0.02)]; this.back = [new Pipe(fs * 0.02), new Pipe(fs * 0.02)]; this.soft = [0, 0]; this.tail = [new Pipe(fs * 0.01), new Pipe(fs * 0.01)]; this.tsoft = [0, 0];
    this.muf = [new Band(fs, 900, 0.7), new Band(fs, 900, 0.7)]; this.boom = new Band(fs, 118, 1.1); this.bark = new Band(fs, 640, 1.2); this.rasp = new Band(fs, 2300, 0.9); this.dc = [0, 0]; this.px = [0, 0];
    this.runners = [[285, 2.6, 0.9], [560, 3.2, 1], [1040, 3.6, 0.75], [1750, 3, 0.42]].map(([f, q, g]) => ({ f: new Band(fs, f, q), g })); this.breath = new Band(fs, 1500, 0.7);
    this.click = new Band(fs, 5200, 2.2); this.wind = new Band(fs, 500, 0.6); this.road = new Band(fs, 120, 0.8); this.dirt = new Band(fs, 380, 0.8); this.sq = [780, 1190, 1820].map(f => new Band(fs, f, 26)); this.wob = 0; this.wobTo = 0; this.stick = 0; this.whirr = 0; this.gear = 0; this.cam = 0;
    this.cut = 0; this.kick = 0; this.lift = 9; this.was = 0; this.echo = new Pipe(fs * 0.2); this.esoft = 0; this.n = 0; this.bump = 0; this.rag = 0;
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  // cut: the gearbox stops the fuel for a moment, then the next gear bites
  shift(ms = 55) { this.cut = this.fs * ms / 1000; this.kick = 0; this.hit = true; }
  thud(x) { this.bump = Math.max(this.bump, x); }
  render(L, R) {
    const { fs, now: s, to } = this, slow = 1 - Math.exp(-1 / (fs * 0.05)), quick = 1 - Math.exp(-1 / (fs * 0.012));
    for (let i = 0; i < L.length; i++) {
      s.rpm += (to.rpm - s.rpm) * quick; s.load += (to.load - s.load) * quick; s.on += (to.on - s.on) * slow; s.speed += (to.speed - s.speed) * slow; s.skid += (to.skid - s.skid) * slow; s.grass += (to.grass - s.grass) * slow; s.inside += (to.inside - s.inside) * slow; s.starter += (to.starter - s.starter) * quick; s.whine += (to.whine - s.whine) * slow;
      if (this.n++ % 32 === 0) this.tune();
      if (s.on < 0.0005 && to.on === 0) { L[i] = R[i] = 0; continue; }
      const rpm = s.rpm, hi = this.hi, noise = this.rnd() * 2 - 1; let load = s.load;
      // the fuel cut at each shift and at the 9,000 rpm limit
      if (this.cut > 0) { this.cut--; load *= 0.05; if (this.cut <= 0 && this.hit) { this.kick = 1; this.hit = false; } } this.kick *= this.fall; if (rpm > 8960 && s.load > 0.5 && (this.n / fs * 21) % 1 < 0.42) load *= 0.08;
      if (load > 0.25) { this.was = Math.min(1, this.was + 3 / fs); this.lift = 0; } else { this.lift += 1 / fs; }

      /* six cylinders */
      this.turn += rpm / 120 / fs; if (this.turn >= 1) { this.turn -= 1; } let suck = 0, gas = 0;
      this.rag += (noise - this.rag) * TUNE.soft; const rough = this.rag * this.ragG, out = [0, 0], fuel = s.starter > 0.5 ? 0 : 1, power = (0.44 + 0.56 * load) * this.fill * fuel * (1 + this.kick * 0.55) + 0.035;
      for (const c of this.cyl) {
        let a = this.turn - c.at; if (a < 0) a += 1; else if (a >= 1) a -= 1; a *= 720;     // degrees since this exhaust valve opened
        if (a < this.last(c)) { c.life = 1 + (this.rnd() + this.rnd() - 1) * lerp(0.42, TUNE.life, sm(900, 4500, rpm)); c.off = (this.rnd() + this.rnd() - 1) * TUNE.late; c.pop = load < 0.12 && rpm > 3000 && this.lift < 1.5 && this.was > 0.2 && this.rnd() < 0.20 * Math.exp(-this.lift / 0.5) ? 1.1 + this.rnd() * 1.9 : 0; } c.seen = a;
        const g = a - 5 - c.off; if (g > 0 && g < 270) { let p = (Math.exp(-g / this.long) - Math.exp(-g / this.sharp)) * power * c.gain * c.life * (1 + rough) + 0.10 * power * Math.sin(Math.PI * g / 270) * (1 + rough * 2); if (c.pop && a > 50 && a < 130) p += c.pop * Math.exp(-(a - 50) / 9) * (0.55 + 0.45 * noise); out[c.bank] += p; this.head[c.bank].add(c.d, p); gas += p; }
        let b = a - 345; if (b < 0) b += 720; if (b < 235) suck += Math.sin(Math.PI * b / 235) ** 2 * (b < 60 ? 1.25 : 1) * c.gain * (1 - 0.5 * (b / 235)) - 0.42;   // the inlet opens just before the exhaust shuts
      }

      /* exhaust: collector, muffler, tailpipe. each pipe throws part of the wave back at itself */
      let xl = 0, xr = 0;
      for (let k = 0; k < 2; k++) {
        const h = this.head[k], x = h.b[h.i]; h.b[h.i] = 0; h.i = (h.i + 1) & h.m; const r = this.back[k].at(this.d1); this.soft[k] += (r - this.soft[k]) * 0.42; const y = x - 0.52 * this.soft[k]; this.back[k].put(y); this.px[k] = y;
      }
      const cross = 0.36, bl = this.px[0] * (1 - cross) + this.px[1] * cross, br = this.px[1] * (1 - cross) + this.px[0] * cross;
      for (let k = 0; k < 2; k++) {
        const m = this.muf[k].run(k ? br : bl), t = this.tail[k].at(this.d2); this.tsoft[k] += (t - this.tsoft[k]) * 0.5; const y = m.low + m.band * 0.25 - 0.38 * this.tsoft[k]; this.tail[k].put(y); const o = y - this.dc[k]; this.dc[k] += o * this.hp; if (k) xr = o; else xl = o;
      }
      const mid = (xl + xr) * 0.5, body = this.boom.run(mid).band * this.boomG + this.bark.run(mid).band * this.barkG + this.rasp.run(mid + gas * noise * TUNE.hiss).band * this.raspG, dr = this.drive;
      xl = Math.tanh((xl * 0.8 + body) * dr) / this.level; xr = Math.tanh((xr * 0.8 + body) * dr) / this.level;

      /* intake: the pulses ring the runners and trumpets, louder the wider the throttles */
      const pull = suck * this.open, hiss = this.breath.run(noise * Math.max(0, suck + 0.6)).band * this.open * 0.16; let ind = hiss; for (const r of this.runners) ind += r.f.run(pull).band * r.g; ind = Math.tanh(ind * 1.3) * this.indG;

      /* the busy little sounds: valves, chains, gears */
      this.cam += rpm / 120 * 12 / fs; let tick = 0; if (this.cam >= 1) { this.cam -= 1; tick = 0.6 + this.rnd() * 0.8; } const mech = this.click.run(tick * 3 + noise * 0.02).band * this.mechG;
      this.gear += s.whine / fs; if (this.gear > 1) this.gear -= 1; const whine = Math.sin(6.2832 * this.gear) * (0.7 + 0.3 * Math.sin(12.566 * this.gear)) * this.whineG;
      this.whirr += (175 + 60 * Math.sin(this.turn * 6.2832 * 3)) / fs; if (this.whirr > 1) this.whirr -= 1; const start = s.starter * ((this.whirr * 2 - 1) * 0.10 + Math.sin(this.whirr * 6.2832 * 5) * 0.05 + noise * 0.02) * (0.65 + 0.35 * Math.sin(this.turn * 6.2832 * 6));

      /* tyres, wind and road */
      this.wob += (this.wobTo - this.wob) * 0.0006; const sk = s.skid; let sq = 0;
      if (sk > 0.01) { this.stick += (560 + 210 * sk + this.wob * 90) / fs; if (this.stick > 1) this.stick -= 1; const saw = (this.stick * 2 - 1) ** 3 * 0.7 + noise * 0.9; for (const f of this.sq) sq += f.run(saw).band; sq = Math.tanh(sq * 0.9) * sk * 0.16 + this.dirt.run(noise).band * sk * 0.05; } else if (s.grass > 0.01) this.dirt.run(noise);
      const v = clamp(s.speed / 60), air = this.wind.run(noise).low * v * v * 0.34 + this.road.run(noise).low * v * 0.5 * (1 + s.grass * 3) + (s.grass > 0.01 ? this.dirt.band * s.grass * clamp(v * 4) * 0.16 * (0.5 + this.rnd()) : 0);

      let knock = 0; if (this.bump > 0.001) { this.bump *= 1 - 11 / fs; this.boing = (this.boing ?? 0) + 6.2832 * (52 + 90 * this.bump) / fs; knock = (Math.sin(this.boing) + noise * 0.35 * this.bump) * this.bump * 0.5; }

      const ex = lerp(1, 0.62, s.inside), bay = lerp(0.55, 1.15, s.inside), all = ind * bay + mech * bay + whine * bay + start; let l = xl * ex + all, r = xr * ex + all;
      const e = this.echo; this.esoft += (e.at(fs * 0.041) * 0.6 + e.at(fs * 0.067) * 0.4 - this.esoft) * 0.18; e.put((l + r) * 0.5); l += this.esoft * 0.17; r += this.esoft * 0.17;
      L[i] = Math.tanh((l + sq + air + knock) * 0.95) * s.on; R[i] = Math.tanh((r + sq * 0.92 + air + knock) * 0.95) * s.on;
    }
  }
  last(c) { return c.seen ?? 720; }
  // everything that changes slowly is worked out once every 32 samples
  tune() {
    const { rpm, load, inside, speed } = this.now, fs = this.fs, x = clamp(rpm / 9000), hi = this.hi = sm(3800, 7200, rpm), flap = clamp(0.25 + load * 0.5 + hi * 0.6);   // the exhaust flaps open with revs and throttle
    this.fill = 0.62 + 0.38 * Math.sin(Math.PI * clamp((rpm - 200) / 13000)) + 0.20 * Math.exp(-(((rpm - 6300) / 1700) ** 2)); this.sharp = lerp(5, 11, x); this.long = lerp(30, 48, x);
    this.ragG = lerp(TUNE.rag * 0.5, TUNE.rag, x); this.d1 = 2 * 0.835 / HEAT * fs; this.d2 = 2 * 0.36 / 430 * fs; for (const m of this.muf) m.set(lerp(700, TUNE.open, flap * flap)); this.hp = 6.2832 * 45 / fs; this.fall = Math.exp(-1 / (fs * 0.05));
    this.boomG = lerp(1.3, 0.2, x); this.barkG = 0.55 + 0.8 * hi * (0.3 + load); this.raspG = 0.25 + TUNE.rasp * hi * (0.25 + 0.75 * load); this.bark.set(lerp(420, 980, x)); this.rasp.set(lerp(1500, 3100, x)); this.drive = lerp(1.5, 2.6, load) * (1 + hi * 0.5);
    const db = lerp(-10, 0, clamp(0.10 + 0.42 * load + 0.48 * Math.pow(x, 1.1))) + 8 * (1 - sm(1100, 3000, rpm)) * (1 - load); this.level = 1 / (0.62 * Math.pow(10, db / 20));
    this.open = 0.05 + 0.95 * Math.pow(load, 1.2); this.indG = 0.34 * (0.25 + 0.75 * sm(2500, 8200, rpm)) * (0.3 + 0.7 * load); this.runners[1].f.set(lerp(480, 640, hi)); this.mechG = 0.03 + 0.06 * x; this.whineG = 0.0028 * clamp(speed / 12) * (1.3 - load * 0.7);
    this.wind.set(260 + speed * 11); if (this.n % 1600 < 33) this.wobTo = this.rnd() * 2 - 1; this.sq[0].set(760 + this.wob * 60); this.sq[1].set(1170 + this.wob * 95); this.sq[2].set(1790 - this.wob * 120);
  }
}

if (typeof registerProcessor === "function") registerProcessor("gt3-engine", class extends AudioWorkletProcessor {
  constructor() { super(); this.e = new Engine(sampleRate); this.port.onmessage = ({ data }) => { if (data.cut) this.e.shift(data.cut); if (data.thud) this.e.thud(data.thud); if (data.set) Object.assign(this.e.to, data.set); if (data.snap) Object.assign(this.e.now, data.set); if (data.end) this.over = true; }; }
  process(_, [o]) { this.e.render(o[0], o[1] ?? new Float32Array(o[0].length)); return !this.over; }
});
