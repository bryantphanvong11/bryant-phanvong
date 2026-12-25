// The real car's gearbox: Porsche's published ratios for the seven-speed PDK, the 4.27 rear axle, and 335/30 R21 tyres
export const RATIOS = [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], REVERSE = 3.42, FINAL = 4.27, ROLL = 2.24, IDLE = 950, LIMIT = 9000;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const revs = (v, gear) => Math.abs(v) / ROLL * 60 * FINAL * (gear < 0 ? REVERSE : RATIOS[gear - 1]);

// decides the gear and the revs from how fast the car is going and what the driver is doing
export function gearbox() {
  const g = { gear: 1, rpm: IDLE, load: 0, mood: 0, since: 9, shifted: 0 };
  // gas 0 to 1, held: standing still on the brake with the engine free to rev
  g.step = (v, gas, brake, dt, held = false) => {
    g.shifted = 0; g.since += dt; const s = Math.abs(v), want = Math.max(gas, brake * 0.75); g.mood += (want - g.mood) * Math.min(1, dt * (want > g.mood ? 6 : 0.55)); g.load += (gas - g.load) * Math.min(1, dt * 14);
    if (v < -0.5) g.gear = -1; else if (g.gear < 0) g.gear = 1;
    if (g.gear > 0 && g.since > 0.32) {
      const up = lerp(4300, 8850, g.mood), down = lerp(1900, 5100, g.mood), now = revs(s, g.gear);
      if (g.gear < 7 && now > up && gas > 0.02) { g.gear++; g.since = 0; g.shifted = 1; } else if (g.gear > 1 && now < down && revs(s, g.gear - 1) < 8300) { g.gear--; g.since = 0; g.shifted = -1; }
    }
    // below walking pace the clutch slips, so the engine can sit above what the wheels ask for
    const road = revs(s, g.gear), slip = clamp(1 - s / 13), free = held ? IDLE + gas * 5600 : IDLE + gas * 4300 * slip, aim = clamp(Math.max(road, free), IDLE, LIMIT + 20), rate = g.since < 0.10 ? 30 : aim > g.rpm ? (held ? 7 : 22) : (held ? 4 : 18);
    g.rpm += (aim - g.rpm) * Math.min(1, dt * rate); return g;
  };
  return g;
}
