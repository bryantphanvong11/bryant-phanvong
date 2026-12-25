// Everything you hear from the car. The engine itself is worked out in engine-worklet.js, on the browser's audio thread
import { gearbox, IDLE } from "./gearbox.js";

// one speaker for the whole site, made the first time somebody asks for sound
let made = null;
export function speaker() {
  if (made) return made;
  const A = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ latencyHint: "interactive" }), squash = A.createDynamicsCompressor(), out = A.createGain(); let node = null, last = {}, dead = false;
  squash.threshold.value = -12; squash.ratio.value = 4; squash.attack.value = 0.004; squash.release.value = 0.18; out.gain.value = 0.9; squash.connect(out); out.connect(A.destination);
  const ready = A.audioWorklet.addModule(new URL("./engine-worklet.js", import.meta.url)).then(() => { node = new AudioWorkletNode(A, "gt3-engine", { numberOfInputs: 0, outputChannelCount: [2] }); node.connect(squash); node.port.postMessage({ set: last, snap: true }); }).catch(e => { dead = true; console.info("No engine sound:", e.message); });
  // phones only let sound start from a tap or a key press
  const wake = () => { if (A.state !== "running") A.resume().catch(() => {}); }; for (const t of ["pointerup", "keydown"]) addEventListener(t, () => { if (last.on) wake(); }, { passive: true });
  return made = { A, squash, ready, wake, get dead() { return dead; }, set(s) { last = { ...last, ...s }; node?.port.postMessage({ set: s }); }, shift(ms) { node?.port.postMessage({ cut: ms }); }, thud(x) { node?.port.postMessage({ thud: x }); }, hush() { this.set({ on: 0, skid: 0, load: 0, starter: 0 }); } };
}

// turning the key: the starter spins it, it catches, flares and settles
export function ignition() {
  let t = 0; const k = { starter: 0, rpm: 0, busy: true };
  k.step = dt => { t += dt; if (t < 0.62) { k.starter = 1; k.rpm = 230 + Math.sin(t * 40) * 30; } else { k.starter = 0; const u = t - 0.62; k.rpm = u < 0.22 ? 230 + (2350 - 230) * (u / 0.22) : IDLE + (2350 - IDLE) * Math.exp(-(u - 0.22) / 0.42); k.load = u < 0.30 ? 0.55 : 0; if (u > 1.9) k.busy = false; } return k; };
  return k;
}

// the engine on the front page: it starts, idles, and revs while you hold the button
export function parked(live) {
  let on = false, gas = 0, raf = 0, prev = 0, box = null, key = null, fade = 0;
  const loop = now => {
    const s = speaker(), dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now; raf = 0;
    if (on) { if (live()) { if (key) { key.step(dt); s.set({ on: 0.8, rpm: key.rpm, starter: key.starter, load: key.load ?? 0 }); if (!key.busy || gas) { box.rpm = Math.max(IDLE, key.rpm); key = key.starter ? key : null; } } else { box.step(0, gas, 0, dt, true); s.set({ on: 0.8, rpm: box.rpm, load: gas ? Math.max(0.25, box.load * (box.rpm < 6200 ? 1 : 0.45)) : 0, starter: 0 }); } } else s.set({ on: 0, load: 0 }); raf = requestAnimationFrame(loop); }
    else if (fade > 0) { fade -= dt; s.set({ on: fade > 0.25 ? 0.8 : 0, rpm: Math.max(0, (fade - 0.15) * 1500), load: 0, starter: 0 }); raf = requestAnimationFrame(loop); if (fade <= 0) s.hush(); }
  };
  const run = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  return { start() { const s = speaker(); s.wake(); s.set({ inside: 0.15, speed: 0, skid: 0, grass: 0, whine: 0 }); box = gearbox(); key = ignition(); gas = 0; on = true; run(); }, stop() { if (!on) return; on = false; gas = 0; fade = 0.75; run(); }, gas(x) { gas = x; }, get on() { return on; } };
}
