// The detailed GT3 RS: a model made in Blender (see tools/gt3). The blocks build it first, then hand over.
import { studio } from "./model.js";
import { sm } from "./kit.js";
const HUB = { Front: [1.27, 0.35], Rear: [-1.187, 0.367] };

export function carView(gl, build, data) {
  const m = studio(gl, build, data, 2.45, 0.68), { parts, u, range } = m, STEPS = data.info.stages.length + 1;
  parts.forEach((p, i) => { p.wait = i % 5 * 0.07; const h = p.spin && HUB[p.name.split(" ")[0]]; p.hub = h ? [...h, 0] : [0, 0, 0]; p.spin = !!h; });
  // closed up, neighbours that move together are drawn in one go, and what nobody can see is left out
  const still = m.runs(p => !p.hid && p.name !== "DRS flap" && !p.spin);
  return {
    parts, pick: m.pick, ready: s => s.open > 0.02,
    draw({ vp, shift, eye, show, time, pick, s: { open: apart, shown: paint, trim: accent, rev, spin } }) {
      m.begin({ vp, shift, eye, show, paint, accent, lit: Math.max(rev, 0.35), shadow: show * (1 - sm(1, 5, apart * STEPS) * 0.6) * (1 - sm(8, 8.6, apart * STEPS) * (1 - sm(11.4, 12, apart * STEPS))) });
      const hum = Math.sin(time * 70) * 0.0018 * rev, REST = { now: [0, hum, 0], hub: [0, 0, 0], lit: 0, seen: 1 }, set = (p, i) => { gl.uniform3f(u.off, ...p.now); gl.uniform3f(u.hub, ...p.hub); gl.uniform1f(u.turn, p.spin ? spin : 0); gl.uniform1f(u.solo, p.lit); gl.uniform1f(u.show, show * p.seen); gl.uniform1f(u.up, i === pick ? 0.45 : 0); };
      // one layer lifts off per step. the layer before it clears away, and the last step brings everything back
      // the engine steps come closer: the car slides forward and the frame around the engine clears
      const at = apart * STEPS, near = sm(8.15, 8.9, at) * (1 - sm(11.1, 11.85, at)), aside = sm(9.15, 9.8, at) * (1 - sm(10.1, 10.7, at)), shut = apart < 0.002 && pick < 0; if (shut) { set(REST, -1); still.forEach(([f, n]) => range(f, n)); }
      parts.forEach((p, i) => { const s = p.stage, e = sm(s + p.wait, s + 0.7 + p.wait, at), gone = sm(s + 1.05, s + 1.55, at) * (1 - sm(STEPS - 0.9, STEPS - 0.2, at)), far = 1 + gone * 0.35; p.seen = (1 - gone) * (s === 11 ? 1 - near : s === 10 ? 1 - aside : 1); p.lit = Math.max(e, sm(s - 1.2, s, at) * 0.8);
        if (p.seen < 0.01) return; if (shut) { p.now.fill(0); p.now[1] = hum; if (!p.spin && p.name !== "DRS flap") return; } p.now[0] = p.off[0] * e * far + 1.62 * near; p.now[1] = p.off[1] * e * far + 0.16 * near + Math.sin(e * Math.PI) * 0.10 + (p.spin ? 0 : hum) - (p.name === "DRS flap" ? 0.02 * rev * (0.5 + Math.sin(time * 1.1) * 0.5) : 0); p.now[2] = p.off[2] * e * far; set(p, i); range(p.f0, p.nf); });
      m.glass(set); m.end();
    },
  };
}
