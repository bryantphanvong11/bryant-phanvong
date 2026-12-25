// The 3D block: twelve lots, one per project, and a sedan that drives between them.
// Build with: npm run build  (bundles this file and three.js into assets/block.js)
import * as THREE from "three";

const PITCH = 17, LOT = 12.4, SLAB = 0.3;
const INK = "#221c28", CURB = "#e3b021";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function start({ canvas, labels, ids, calm, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
  const rnd = seeded(4211);

  /* ---------- materials ---------- */
  const mats = new Map(), lamps = [];
  const M = (color, o = {}) => {
    const key = color + JSON.stringify(o);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o }));
    return mats.get(key);
  };
  // anything that lights up after dark: [intensity by day, by night]
  const G = (color, day = 0.35, night = 1.7, base = "#2a2530") => {
    const key = `glow${color}${day}${night}${base}`;
    if (!mats.has(key)) {
      const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, roughness: 0.6 });
      m.userData.glow = [day, night]; lamps.push(m); mats.set(key, m);
    }
    return mats.get(key);
  };
  const paint = (w, h, draw) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const sign = (w, h, draw, day = 0.75, night = 1.25) => {
    const map = paint(w, h, draw);
    const m = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#fff", emissiveMap: map, roughness: 0.7 });
    m.userData.glow = [day, night]; lamps.push(m);
    return m;
  };
  const words = (text, { bg = INK, fg = "#fff", font = "700 80px Archivo, sans-serif", y = 0.54 } = {}) => (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = fg; c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h * y);
  };

  /* ---------- shapes ---------- */
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const cyl = {}, tube = (rt, rb, seg) => (cyl[`${rt}|${rb}|${seg}`] ??= new THREE.CylinderGeometry(rt, rb, 1, seg));
  const put = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true;
    parent.add(m); return m;
  };
  // boxes stand on y, so a wall is placed by its foot
  const box = (p, mat, x, y, z, w, h, d) => put(p, unit, mat, x, y + h / 2, z, w, h, d);
  const rod = (p, mat, x, y, z, r, h, seg = 14, top = 1) => put(p, tube(top, 1, seg), mat, x, y + h / 2, z, r, h, r);
  const face = (p, mat, x, y, z, w, h, ry = 0) => { const m = put(p, new THREE.PlaneGeometry(1, 1), mat, x, y, z, w, h, 1); m.rotation.y = ry; m.castShadow = false; return m; };
  const live = o => { o.userData.live = true; return o; };       // keep out of the merged city mesh
  const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const slabGeo = (w, d, r, h) => {
    const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return g;
  };
  const windows = (p, w, h, cols, rows, x, y, z, ry = 0, warm = "#ffd593") => {
    const cw = w / cols, ch = h / rows, g = group(p, x, y, z); g.rotation.y = ry;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const lit = rnd() > 0.35;
      box(g, lit ? G(warm, 0.3, 1.5) : M("#2b3040", { roughness: 0.25, metalness: 0.4 }), (i + 0.5) * cw - w / 2, j * ch + ch * 0.2, 0, cw * 0.66, ch * 0.62, 0.08);
      box(g, M("#e8e4ea"), (i + 0.5) * cw - w / 2, j * ch + ch * 0.13, 0.03, cw * 0.78, 0.06, 0.14);
    }
    return g;
  };

  /* ---------- ground ---------- */
  const world = group(scene), ticks = [];
  const SEAT = [0, 1, 2, 7, 4, 5, 6, 3, 8, 9, 10, 11];     // the tower stands at the back so it hides nobody
  const lotAt = i => [((SEAT[i] % 4) - 1.5) * PITCH, (Math.floor(SEAT[i] / 4) - 1) * PITCH];
  const SPANX = 4 * PITCH + 5.4, SPANZ = 3 * PITCH + 5.4;
  put(world, slabGeo(SPANX + 5, SPANZ + 5, 4, 1.6), M("#3d3345"), 0, -1.72, 0);
  put(world, slabGeo(SPANX + 5, SPANZ + 5, 4, 0.06), M("#5d7a55"), 0, -0.12, 0);
  put(world, slabGeo(SPANX, SPANZ, 3, 0.06), M("#4d4755", { roughness: 0.95 }), 0, -0.05, 0);
  const white = M("#e9e6ec"), yellow = M(CURB);
  for (let r = 0; r <= 3; r++) for (let x = -SPANX / 2 + 3; x < SPANX / 2 - 3; x += 2.2) {
    if (Math.abs(((x + 2.5 * PITCH + 0.5) % PITCH + PITCH) % PITCH - PITCH / 2) > 5.6) continue;
    box(world, white, x + 0.5, 0.01, (r - 1.5) * PITCH, 1.1, 0.02, 0.12);
  }
  for (let c = 0; c <= 4; c++) for (let z = -SPANZ / 2 + 3; z < SPANZ / 2 - 3; z += 2.2) {
    if (Math.abs(((z + 2 * PITCH) % PITCH + PITCH) % PITCH - PITCH / 2) > 5.6) continue;
    box(world, white, (c - 2) * PITCH, 0.01, z + 0.5, 0.12, 0.02, 1.1);
  }
  for (let c = 1; c <= 3; c++) for (let r = 1; r <= 2; r++) for (let k = -3; k <= 3; k++) {      // crosswalks
    const x = (c - 2) * PITCH, z = (r - 1.5) * PITCH;
    for (const s of [-1, 1]) { box(world, white, x + k * 0.6, 0.01, z + s * 2.9, 0.32, 0.02, 1); box(world, white, x + s * 2.9, 0.01, z + k * 0.6, 1, 0.02, 0.32); }
  }
  const slab = slabGeo(LOT, LOT, 1, SLAB), rim = slabGeo(LOT + 0.36, LOT + 0.36, 1.1, SLAB - 0.05);

  const tree = (p, x, z, s = 1) => {
    rod(p, M("#5a4136"), x, 0, z, 0.1 * s, 0.7 * s, 6);
    const c = rnd() > 0.5 ? "#2f5a45" : "#3b6b4e";
    for (let k = 0; k < 3; k++) rod(p, M(c), x, (0.45 + k * 0.62) * s, z, (0.78 - k * 0.2) * s, 1.05 * s, 8, 0);
  };
  const lampPost = (p, x, z, dir = 1) => {
    rod(p, M("#2b2731"), x, 0, z, 0.06, 2.9, 8);
    box(p, M("#2b2731"), x + dir * 0.35, 2.86, z, 0.8, 0.07, 0.07);
    rod(p, M("#2b2731"), x + dir * 0.7, 2.66, z, 0.26, 0.2, 10, 0.3);
    put(p, new THREE.SphereGeometry(0.15, 10, 8), G("#ffdf9e", 0.5, 4), x + dir * 0.7, 2.62, z);
    halos.push([p.position.x + x + dir * 0.7, 2.6, p.position.z + z, 2.4, "#ffcf85"]);
  };
  const bench = (p, x, z, ry = 0) => {
    const g = group(p, x, 0, z); g.rotation.y = ry;
    box(g, M("#8a5a3c"), 0, 0.3, 0, 1.2, 0.07, 0.38); box(g, M("#8a5a3c"), 0, 0.42, -0.2, 1.2, 0.34, 0.06);
    for (const s of [-0.5, 0.5]) box(g, M("#2b2731"), s, 0, 0, 0.07, 0.3, 0.34);
  };
  const bush = (p, x, z, s = 0.35) => put(p, new THREE.IcosahedronGeometry(1, 1), M("#4c7a50"), x, s * 0.7, z, s * 1.2, s, s);
  const halos = [];

  /* ---------- the buildings ---------- */
  const T = {};
  const keyMeshes = {};
  let typeAt = -9, typed = null;

  T.keyboard = g => {
    box(g, M("#4a4157"), 0, 0, -3.6, 8.6, 5.2, 1.3);
    box(g, M("#2a2433"), 0, 0.5, -2.94, 7.9, 4.3, 0.08);
    const scr = sign(1024, 540, (c, w, h) => {
      c.fillStyle = "#f7f5fa"; c.fillRect(0, 0, w, h);
      c.fillStyle = INK; c.fillRect(0, 0, w, 74);
      c.fillStyle = "#b9b2c4"; for (let i = 0; i < 4; i++) c.fillRect(430 + i * 142, 28, 104, 18);
      c.fillStyle = INK; c.font = "800 96px Archivo, sans-serif"; c.fillText("No mouse", 60, 210); c.fillText("allowed", 60, 306);
      c.fillStyle = "#cfc9d8"; c.fillRect(60, 350, 380, 18); c.fillRect(60, 384, 300, 18);
      c.fillStyle = "#1d6340"; c.beginPath(); c.roundRect(60, 432, 210, 66, 12); c.fill();
      c.fillStyle = "#cfc9d8"; c.beginPath(); c.roundRect(560, 130, 400, 360, 18); c.fill();
    });
    face(g, scr, 0, 2.75, -2.88, 7.5, 3.95);
    const spots = [[-2.52, 1.24, 1.75, 0.68], [-0.45, 4.42, 0.95, 0.3], [0.6, 4.42, 0.95, 0.3], [1.65, 4.42, 0.95, 0.3], [1.82, 2.45, 3.1, 2.8]];
    const ring = live(group(g, 0, 0, -2.78)), bar = [0, 1, 2, 3].map(() => live(box(ring, G(CURB, 1.4, 2.4, "#e3b021"), 0, 0, 0, 1, 1, 0.08)));
    let ringBox = [...spots[0]];
    // the keyboard itself: a sloped roof you can type on
    const deck = group(g, 0, 0.35, 1.55); deck.rotation.x = 0.2;
    box(deck, M("#cdc8d6"), 0, 0, 0, 10.6, 0.7, 6);
    box(deck, M("#2a2433"), 0, 0.7, 0, 10.1, 0.04, 5.6);
    const rows = [["`", 1], ..."1234567890".split("").map(k => [k, 1])], R = [
      rows,
      [["Tab", 1.5], ..."QWERTYUIOP".split("").map(k => [k, 1])].slice(0, 11),
      [["Esc", 1.8], ..."ASDFGHJKL".split("").map(k => [k, 1])],
      [["Shift", 2.2], ..."ZXCVBNM".split("").map(k => [k, 1]), ["Enter", 1.7]],
      [["Ctrl", 1.4], ["Alt", 1.3], [" ", 5.4], ["←", 1], ["→", 1]],
    ];
    R.forEach((row, r) => {
      const sum = row.reduce((a, k) => a + k[1], 0), u = 9.9 / sum; let x = -4.95;
      row.forEach(([k, w]) => {
        const special = w !== 1 || k === "←" || k === "→", hot = k === "Tab" || k === "Esc" || k === "Enter";
        const cap = live(group(deck, x + w * u / 2, 0.74, -2.2 + r * 1.1));
        const col = hot ? CURB : special ? "#8f86a0" : "#f4f2f7";
        live(box(cap, M(col), 0, 0, 0, w * u - 0.1, 0.42, 0.98));
        const wpx = Math.round(w * 128);
        const top = live(put(cap, new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7, map: paint(wpx, 128, (c, W, H) => {
          c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.font = `650 ${k.length > 1 ? 42 : 66}px Archivo, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(k, W / 2, H / 2 + 4);
        }) }), 0, 0.425, 0, w * u - 0.16, 0.9, 1)); top.rotation.x = -Math.PI / 2;
        const glow = live(put(cap, unit, new THREE.MeshBasicMaterial({ color: "#ffd24a", transparent: true, opacity: 0 }), 0, 0.24, 0, w * u - 0.06, 0.5, 1.02)); glow.castShadow = false;
        keyMeshes[k.toUpperCase()] = { cap, glow, hit: -9 };
        x += w * u;
      });
    });
    const demo = ["TAB", "TAB", "ENTER", "ESC", "TAB", "TAB"];
    ticks.push((t, on) => {
      const beat = Math.floor(t / 0.9);
      if (on && beat !== typeAt) { typeAt = beat; if (!typed || t - typed > 3) keyMeshes[demo[beat % demo.length]].hit = t; }
      const goal = spots[(on ? beat : 0) % spots.length];
      ringBox = ringBox.map((v, i) => v + (goal[i] - v) * 0.2);
      const [x, y, w, h] = ringBox;
      bar[0].position.set(x, y + h / 2, 0); bar[1].position.set(x, y - h / 2, 0); bar[2].position.set(x - w / 2, y, 0); bar[3].position.set(x + w / 2, y, 0);
      bar[0].scale.set(w + 0.1, 0.09, 0.08); bar[1].scale.set(w + 0.1, 0.09, 0.08); bar[2].scale.set(0.09, h, 0.08); bar[3].scale.set(0.09, h, 0.08);
      for (const k in keyMeshes) { const m = keyMeshes[k], p = clamp(1 - (t - m.hit) / 0.45); m.cap.position.y = 0.74 - 0.26 * p; m.glow.material.opacity = p * 0.8; m.glow.visible = p > 0.01; }
    });
  };

  T.jarvis = g => {
    const steel = M("#3a3547", { metalness: 0.5, roughness: 0.4 }), blue = G("#9fc0ff", 0.9, 2.8);
    rod(g, M("#cfcad8"), 0, 0, 0, 4.4, 0.35, 8); rod(g, steel, 0, 0.35, 0, 3.7, 0.4, 8);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 3, z = Math.sin(a) * 3;
      const fin = box(g, steel, x, 0.7, z, 0.5, 2.6 + (k % 2) * 0.9, 0.9); fin.rotation.y = -a;
      const strip = box(g, blue, x * 1.09, 0.9, z * 1.09, 0.06, 2.1, 0.3); strip.rotation.y = -a;
    }
    rod(g, steel, 0, 0.75, 0, 1.1, 2.1, 12, 0.55); rod(g, blue, 0, 2.85, 0, 0.62, 0.12, 20);
    const core = live(group(g, 0, 5.1, 0));
    const orb = live(put(core, new THREE.IcosahedronGeometry(1.05, 1), G("#b9d0ff", 1.3, 2.6), 0, 0, 0)); orb.material.flatShading = true;
    const rings = [1.7, 2.15, 2.6].map((r, i) => { const m = live(put(core, new THREE.TorusGeometry(r, 0.055, 8, 72), i === 1 ? G(CURB, 0.9, 2.2) : blue, 0, 0, 0)); m.rotation.set(i * 1.1 + 0.6, i * 0.8, 0); return m; });
    const nodes = [0, 1, 2, 3, 4].map(k => {
      const a = k / 5 * Math.PI * 2 + 0.3, x = Math.cos(a) * 5, z = Math.sin(a) * 5;
      box(g, M("#e9e6ec"), x, 0, z, 1.1, 0.8, 1.1); box(g, steel, x, 0.8, z, 0.8, 0.5, 0.8); box(g, blue, x, 1.02, z, 0.84, 0.08, 0.84);
      const from = new THREE.Vector3(x, 1.3, z), mid = new THREE.Vector3(x * 0.75, 4.6, z * 0.75), to = new THREE.Vector3(0, 5.1, 0);
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      put(g, new THREE.TubeGeometry(curve, 24, 0.025, 5), blue, 0, 0, 0).castShadow = false;
      return { curve, dot: live(put(g, new THREE.SphereGeometry(0.13, 10, 8), G("#ffffff", 2, 3), 0, 0, 0)) };
    });
    halos.push([g.position.x, 5.3, g.position.z, 9, "#7fa4ff"]);
    ticks.push(t => {
      orb.rotation.y = t * 0.5; orb.scale.setScalar(1 + Math.sin(t * 2.1) * 0.04);
      rings.forEach((r, i) => { r.rotation.x += 0; r.rotation.z = t * (0.5 + i * 0.22) * (i % 2 ? -1 : 1); r.rotation.y = i * 0.8 + t * 0.25; });
      nodes.forEach((n, k) => { const p = (t * 0.28 + k * 0.2) % 2; n.dot.position.copy(n.curve.getPoint(p > 1 ? 2 - p : p)); });
    });
  };

  T.llm = g => {
    box(g, M("#cfcad8"), 0, 0, 0, 8.6, 0.4, 8.6);
    const layers = 6, glass = new THREE.MeshStandardMaterial({ color: "#a99bd0", transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.1 });
    const colors = ["#ff8f6b", "#ffb84d", "#ffe08a", "#9ee6b8", "#8fc5ff", "#c7a6ff"];
    for (let k = 0; k < layers; k++) {
      const y = 1 + k * 1.55;
      const pane = live(box(g, glass, 0, y, 0, 6.4, 0.95, 6.4)); pane.castShadow = false;
      box(g, M("#453c55"), 0, y - 0.14, 0, 6.7, 0.14, 6.7);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, M("#2b2731"), sx * 3.1, y - (k ? 0.62 : 0.6), sz * 3.1, 0.1, 1.5, 8);
    }
    box(g, M("#453c55"), 0, 1 + layers * 1.55 - 0.3, 0, 6.7, 0.25, 6.7);
    const per = 36, inst = live(new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial(), layers * per));
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < layers; k++) for (let j = 0; j < per; j++) {
      o.position.set((j % 6 - 2.5) * 0.98, 1.48 + k * 1.55, (Math.floor(j / 6) - 2.5) * 0.98); o.updateMatrix(); inst.setMatrixAt(k * per + j, o.matrix); inst.setColorAt(k * per + j, c.set(colors[k]));
    }
    g.add(inst);
    // letters climb through the layers and come out the top as the next one
    const text = "HELLO WORLD ".split(""), tok = {};
    const cube = ch => (tok[ch] ??= new THREE.MeshStandardMaterial({ roughness: 0.6, map: paint(128, 128, words(ch, { bg: "#f4f2f7", fg: INK, font: "800 92px Archivo, sans-serif" })) }));
    const cubes = Array.from({ length: 5 }, () => live(box(g, cube("H"), 0, 0, 0, 0.85, 0.85, 0.85)));
    const noise = Float32Array.from({ length: layers * per }, () => rnd());
    ticks.push(t => {
      const wave = (t * 1.1) % (layers + 2);
      for (let i = 0; i < layers * per; i++) {
        const near = clamp(1 - Math.abs(Math.floor(i / per) - wave) * 0.8), on = Math.sin(noise[i] * 40 + t * (1 + noise[i])) * 0.5 + 0.5;
        inst.setColorAt(i, c.set(colors[Math.floor(i / per)]).multiplyScalar(0.16 + near * on * 1.5));
      }
      inst.instanceColor.needsUpdate = true;
      cubes.forEach((m, k) => {
        const p = (t * 0.11 + k / cubes.length) % 1, n = Math.floor(t * 0.11 + k / cubes.length);
        m.material = cube(text[(n * cubes.length - k + 600) % text.length]); m.visible = m.material !== tok[" "];
        m.position.set(Math.sin(p * 20) * 0.1, 0.6 + p * 12.4, 4.05 - clamp(p * 5 - 3.9) * 4); m.rotation.y = Math.sin(t + k) * 0.35;
        m.scale.setScalar(0.85 * clamp(p * 8) * clamp((1 - p) * 10));
      });
    });
  };

  T.path = g => {
    put(g, slabGeo(10.6, 10.6, 1.2, 0.5), M("#7fb0bd"), 0, 0, 0); put(g, slabGeo(9.8, 9.8, 1, 0.2), M("#8fb58a"), 0, 0.5, 0);
    const days = "MTWTFSS".split(""), hrs = [2.4, 3.6, 1.7, 4.6, 3, 5.4, 1.2];
    const bars = days.map((d, i) => {
      const x = (i - 3) * 1.32, tw = live(group(g, x, 0.7, 2.3));
      live(box(tw, M(i === 5 ? "#2f7ed3" : "#69a7b9", { roughness: 0.35 }), 0, 0, 0, 1, 1, 1));
      const f = live(face(tw, sign(64, 256, (c, w, h) => { c.fillStyle = i === 5 ? "#1f5da3" : "#4b8496"; c.fillRect(0, 0, w, h); for (let r = 0; r < 14; r++) for (let q = 0; q < 3; q++) { c.fillStyle = rnd() > 0.4 ? "#ffe7a8" : "#2c4c5c"; c.fillRect(8 + q * 18, 8 + r * 18, 11, 10); } }, 0.8, 1.1), 0, 0.5, 0.505, 0.94, 0.97));
      const tag = face(g, sign(96, 96, words(d, { bg: "#f4f2f7", fg: INK, font: "800 70px Archivo, sans-serif" }), 0.8, 0.8), x, 0.74, 3.7, 0.8, 0.8); tag.rotation.x = -Math.PI / 2;
      return { tw, h: hrs[i], f };
    });
    box(g, M("#5c85c5", { roughness: 0.3 }), -2.6, 0.7, -2, 2.2, 6.4, 2.2); windows(g, 2, 6, 4, 10, -2.6, 0.8, -0.88);
    box(g, M("#f4f2f7"), -2.6, 7.1, -2, 1.6, 0.3, 1.6); rod(g, M("#f4f2f7"), -2.6, 7.4, -2, 0.06, 1.6, 6);
    box(g, M("#514a78", { roughness: 0.3 }), 1.2, 0.7, -2.4, 1.7, 4, 1.7); windows(g, 1.5, 3.6, 3, 6, 1.2, 0.8, -1.52);
    // GitHub-style contribution wall
    const wall = sign(420, 160, (c, w, h) => { c.fillStyle = "#13201a"; c.fillRect(0, 0, w, h); for (let x = 0; x < 20; x++) for (let y = 0; y < 7; y++) { c.fillStyle = ["#1d3328", "#1d6340", "#2fa766", "#7fe0a5"][Math.floor(rnd() ** 1.4 * 4)]; c.fillRect(10 + x * 20.2, 9 + y * 20.6, 16, 16); } });
    box(g, M("#13201a"), 3.4, 1.1, -0.4, 2.7, 1.3, 0.12); face(g, wall, 3.4, 1.76, -0.32, 2.6, 1.1); rod(g, M("#2b2731"), 3.4, 0.7, -0.4, 0.08, 0.5, 6);
    for (const [x, z] of [[-4.2, -3.8], [-4.3, 0.2], [3.6, -3.9], [4.2, -2.3], [-0.6, -4.1], [0.1, 0.2]]) { const q = group(g, x, 0.7, z); tree(q, 0, 0, 0.7); }
    ticks.push((t, on, k) => bars.forEach((b, i) => { b.tw.scale.y = Math.max(0.05, b.h * (0.82 + 0.18 * Math.sin(t * 0.8 + i * 1.3)) * k); }));
  };

  T.edstudy = g => {
    const cover = ["#b3403f", "#2f6db0", "#2f8a62", "#e0922f"], W = [7.4, 6.6, 7, 5.6];
    let y = 0;
    cover.forEach((c, k) => {
      const b = group(g, (k % 2) * 0.3 - 0.2, y, 0); b.rotation.y = [0.08, -0.12, 0.05, -0.2][k];
      const w = W[k], d = w * 0.72, h = [1.3, 1.1, 1.35, 0.95][k];
      box(b, M(c), 0, 0, 0, w, 0.13, d); box(b, M(c), 0, h - 0.13, 0, w, 0.13, d); box(b, M(c), -w / 2 + 0.07, 0, 0, 0.14, h, d);
      for (let q = 0; q < 5; q++) box(b, M(q % 2 ? "#f4f0e6" : "#e6e0d2"), 0.04, 0.13 + q * (h - 0.26) / 5, 0, w - 0.28, (h - 0.26) / 5, d - 0.24);
      box(b, G("#ffd593", 0.3, 1.5), -w / 2 + 1, 0.28, d / 2 - 0.1, 0.7, h - 0.45, 0.04); box(b, M(CURB), w / 2 - 1.3, 0.05, d / 2 - 0.08, 0.32, 0.03, 0.9);
      y += h;
    });
    const cap = live(group(g, 0.2, y + 0.25, 0)); live(rod(cap, M(INK), 0, 0, 0, 1, 0.55, 20, 0.9)); const brd = live(box(cap, M(INK), 0, 0.55, 0, 2.9, 0.12, 2.9)); brd.rotation.y = 0.7;
    live(rod(cap, M(CURB), 1.35, -0.35, 0.8, 0.05, 1, 6)); live(put(cap, new THREE.SphereGeometry(0.12, 8, 6), M(CURB), 0, 0.7, 0));
    const pen = group(g, 4.2, 0.35, 2.8); pen.rotation.set(0, 0.5, Math.PI / 2); rod(pen, M(CURB), 0, -2, 0, 0.26, 4, 6); rod(pen, M("#f0d9b8"), 0, 2, 0, 0.26, 0.6, 6, 0.1); rod(pen, M("#e08a94"), 0, -2.5, 0, 0.27, 0.5, 6);
    // the repetitive clicks, folded into one
    const tabs = [0, 1, 2].map(k => { const m = live(group(g, 0, 0, 0)); live(box(m, M("#f4f2f7"), 0, 0, 0, 1.7, 1.2, 0.1)); live(box(m, M(["#ff6b5e", "#ffbf3f", "#4cc26a"][k]), -0.65, 1, 0.06, 0.14, 0.1, 0.02)); live(box(m, M("#b9b2c4"), 0, 0.5, 0.06, 1.2, 0.12, 0.02)); return m; });
    ticks.push(t => { cap.position.y = y + 0.25 + Math.sin(t * 1.3) * 0.12; tabs.forEach((m, k) => { const a = t * 0.5 + k * 2.09, r = 3.9; m.position.set(Math.cos(a) * r, y + 0.4 + Math.sin(t + k) * 0.3, Math.sin(a) * r * 0.8); m.rotation.y = -a + Math.PI / 2; }); });
  };

  T.slow = g => {
    box(g, M("#17131b"), 0, 0, 0, 11, 0.9, 11);
    const topo = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: `uniform float t; varying float h; varying vec2 q;
        float hill(vec2 p){ return sin(p.x*.75+t*.22)*cos(p.y*.62-t*.17)+.55*sin(p.x*1.3-p.y*.9+t*.13)+.35*cos(p.y*1.9+p.x*.6-t*.2); }
        void main(){ q=uv; vec2 p=position.xy; float edge=smoothstep(0.,.12,uv.x)*smoothstep(1.,.88,uv.x)*smoothstep(0.,.12,uv.y)*smoothstep(1.,.88,uv.y);
          h=(hill(p)+1.9)*.62*edge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,h*1.25,1.); }`,
      fragmentShader: `varying float h; varying vec2 q;
        void main(){ float v=h*5.5; float w=fwidth(v); float l=(1.-smoothstep(w*.5,w*1.4,abs(fract(v)-.5)))*min(1.,.2/w); gl_FragColor=vec4(mix(vec3(.018,.016,.022),vec3(.95),l*.92)+vec3(.05,.04,.07)*h,1.); }`,
    });
    const land = live(put(g, new THREE.PlaneGeometry(10.4, 10.4, 90, 90), topo, 0, 0.92, 0)); land.rotation.x = -Math.PI / 2; land.castShadow = land.receiveShadow = false;
    // a real clock and search bar, floating over the hills like the page itself
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 512; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const pane = live(put(g, new THREE.PlaneGeometry(7.6, 3.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false }), 0, 5.5, 0)); pane.castShadow = false;
    let last = "";
    const clock = () => {
      const n = new Date(), s = `${n.getHours() % 12 || 12}:${String(n.getMinutes()).padStart(2, "0")}`; if (s === last) return; last = s;
      const c = cv.getContext("2d"); c.clearRect(0, 0, 1024, 512); c.fillStyle = "#15111aee"; c.beginPath(); c.roundRect(8, 8, 1008, 496, 48); c.fill();
      c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "500 36px Archivo, sans-serif"; c.fillText(n.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), 512, 84);
      c.font = "300 240px Archivo, sans-serif"; c.fillText(s, 512, 300); c.strokeStyle = "#ffffff88"; c.lineWidth = 3; c.beginPath(); c.roundRect(212, 368, 600, 84, 42); c.stroke();
      c.textAlign = "left"; c.font = "400 34px Archivo, sans-serif"; c.fillText("Search Google", 300, 422); c.beginPath(); c.arc(256, 406, 13, 0, 7); c.moveTo(266, 416); c.lineTo(278, 428); c.stroke(); tex.needsUpdate = true;
    };
    ticks.push(t => { topo.uniforms.t.value = t; clock(); pane.position.y = 5.5 + Math.sin(t * 0.7) * 0.12; pane.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), camera.userData.yaw); });
  };

  T.trader = g => {
    box(g, M("#8a5a3c"), 0, 0, 0.6, 10.4, 0.35, 8.4); box(g, M("#74492f"), 0, 0.35, 0.6, 10, 0.12, 8);
    const alu = M("#d9d8de", { metalness: 0.55, roughness: 0.35 });
    put(g, slabGeo(5.4, 5.4, 1.1, 2.7), alu, -1.9, 0.55, 1); put(g, slabGeo(4.9, 4.9, 1, 0.12), M("#1d1a22"), -1.9, 0.47, 1);
    for (const x of [-3.4, -2.75]) box(g, M("#1d1a22"), x, 1.3, 3.68, 0.38, 0.13, 0.06);
    box(g, M("#1d1a22"), -1.7, 1.3, 3.68, 0.95, 0.09, 0.06); box(g, G("#ffffff", 1, 3), -0.1, 1.33, 3.7, 0.09, 0.09, 0.05);
    const label = sign(512, 200, words("70B", { bg: "#d9d8de", fg: "#3a3344", font: "800 170px Archivo, sans-serif" }), 0.55, 0.5); const lt = face(g, label, -1.9, 3.27, 1, 3, 1.2); lt.rotation.x = -Math.PI / 2;
    // candles
    const up = G("#4fd18b", 0.5, 1.5, "#2c8a5c"), dn = G("#ff6470", 0.5, 1.5, "#a83440"), N = 13;
    const candles = Array.from({ length: N }, (_, i) => { const c = live(group(g, (i - 6) * 0.78, 0.6, -3.7)); return { c, body: live(box(c, up, 0, 0, 0, 0.52, 1, 0.52)), wick: live(box(c, M("#e9e6ec"), 0, 0, 0, 0.08, 1, 0.08)) }; });
    const price = i => 3.4 + Math.sin(i * 0.55) * 1.1 + Math.sin(i * 1.7 + 1) * 0.6 + Math.sin(i * 0.17) * 0.9;
    const tape = sign(2048, 128, (c, w, h) => { c.fillStyle = "#17131b"; c.fillRect(0, 0, w, h); c.font = "700 74px Archivo, sans-serif"; c.textBaseline = "middle"; let x = 20; for (const [s, k] of [["READ", 0], ["SCORE", 0], ["TRADE", 1], ["READ", 0], ["SCORE", 0], ["WAIT", 2]]) { c.fillStyle = ["#ffe08a", "#7fe0a5", "#ff9aa2"][k]; c.fillText(s, x, h / 2 + 4); x += 341; } });
    tape.emissiveMap.wrapS = THREE.RepeatWrapping; tape.emissiveMap.repeat.set(0.62, 1);
    box(g, M("#17131b"), 2.9, 0.47, 3.4, 4, 1, 0.5); face(g, tape, 2.9, 0.97, 3.66, 3.9, 0.8);
    // the news feed: paper after paper
    const sheets = [0, 1, 2, 3].map(k => { const s = live(group(g, 0, 0, 0)); live(box(s, M("#f4f0e6"), 0, 0, 0, 1.5, 0.05, 1.9)); for (let q = 0; q < 4; q++) live(box(s, M(q ? "#a49cae" : INK), 0, 0.05, -0.65 + q * 0.36, 1.15, 0.01, q ? 0.1 : 0.2)); return s; });
    ticks.push(t => {
      const s = t * 0.8, f = s % 1;
      candles.forEach((k, i) => { const a = price(Math.floor(s) + i), b = price(Math.floor(s) + i + 1), lo = Math.min(a, b), h = Math.max(0.12, Math.abs(a - b)); k.c.position.x = (i - 6 - f) * 0.78 + 0.4; k.body.material = b > a ? up : dn; k.body.scale.y = h; k.body.position.y = lo + h / 2; k.wick.scale.y = h + 0.9; k.wick.position.y = lo + h / 2; });
      tape.emissiveMap.offset.x = t * 0.05;
      sheets.forEach((p, k) => { const e = (t * 0.22 + k / 4) % 1; p.position.set(4.3 - e * 6.2, 1.2 + Math.sin(e * Math.PI) * 3.6 + e * 2, 0.4 + (1 - e) * 0.6); p.rotation.set(0.3 * Math.sin(e * 9), 0.3, 0.5 * Math.sin(e * 7)); p.scale.setScalar(clamp(e * 8) * clamp((1 - e) * 5)); });
    });
  };

  T.crawler = g => {
    box(g, M("#d8d2dc"), 0, 0, 0, 9, 0.5, 9); for (let k = 0; k < 4; k++) box(g, M("#e9e6ec"), 0, 0, 4.7 - k * 0.0 + (0.3 * k), 5 - k * 0.5, 0.42 - k * 0.12, 0.5);
    for (const x of [-3.3, -2, 2, 3.3]) rod(g, M("#efebf2"), x, 0.5, 3.6, 0.24, 2.6, 14);
    box(g, M("#e9e6ec"), 0, 3.1, 3.1, 7.6, 0.4, 1.9);
    const side = 5.6, H = 19.6; box(g, M("#29243a", { roughness: 0.5 }), 0, 0.5, 0, side, H, side);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(g, M("#453c55"), x * side / 2, 0.5, z * side / 2, 0.3, H + 0.2, 0.3);
    box(g, M("#453c55"), 0, H + 0.5, 0, side + 0.3, 0.4, side + 0.3); box(g, M("#453c55"), 0, H + 0.9, 0, 3, 1, 3); rod(g, M("#e9e6ec"), 0, H + 1.9, 0, 0.07, 2.6, 6); put(g, new THREE.SphereGeometry(0.2, 10, 8), G("#ff5560", 1, 4), 0, H + 4.5, 0);
    // one window for every page the crawler found
    const COUNT = 10187, cols = 26, rows = Math.ceil(COUNT / (cols * 4)), sx = (side - 0.5) / cols, sy = (H - 0.6) / rows;
    const win = live(new THREE.InstancedMesh(new THREE.PlaneGeometry(sx * 0.6, sy * 0.6), new THREE.MeshBasicMaterial(), COUNT)), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const f = i % 4, col = Math.floor(i / 4) % cols, row = Math.floor(i / (4 * cols)), u = (col + 0.5) * sx - (side - 0.5) / 2, d = side / 2 + 0.015, a = f * Math.PI / 2;
      o.position.set(Math.cos(a) * u + Math.sin(a) * d, 0.85 + (row + 0.5) * sy, -Math.sin(a) * u + Math.cos(a) * d); o.rotation.y = a; o.updateMatrix(); win.setMatrixAt(i, o.matrix);
      win.setColorAt(i, c.set(rnd() < 0.06 ? "#dfe6ff" : rnd() < 0.5 ? "#ffd98a" : "#ffc05a").multiplyScalar(rnd() < 0.3 ? 0.22 : 0.65 + rnd() * 0.6));
    }
    g.add(win);
    const scan = live(group(g)); for (const [x, z, w, d] of [[0, side / 2 + 0.2, side + 0.5, 0.1], [0, -side / 2 - 0.2, side + 0.5, 0.1], [side / 2 + 0.2, 0, 0.1, side + 0.5], [-side / 2 - 0.2, 0, 0.1, side + 0.5]]) live(box(scan, G(CURB, 1.6, 3), x, 0, z, w, 0.14, d));
    ticks.push(t => { scan.position.y = 1 + (Math.sin(t * 0.5) * 0.5 + 0.5) * (H - 1); });
  };

  T.homes = g => {
    put(g, slabGeo(11.4, 11.4, 1.2, 0.18), M("#76a06b"), 0, 0, 0);
    const wall = ["#e8dcc8", "#c9d6d8", "#dcc3b2", "#d6d2e2", "#efe7dc"], roof = ["#5a3f3f", "#3f4a5a", "#6b4a3a", "#3e5548"];
    const pins = [];
    for (let i = 0; i < 9; i++) {
      const h = group(g, (i % 3 - 1) * 3.6, 0.18, (Math.floor(i / 3) - 1) * 3.5), w = 2, d = 1.8, ht = 1.05 + (i * 7 % 4) * 0.24; h.rotation.y = (i % 2 ? 0.08 : -0.06);
      box(h, M(wall[i % 5]), 0, 0, 0, w, ht, d);
      const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.2, 0); s.lineTo(w / 2 + 0.2, 0); s.lineTo(0, 0.95); const r = new THREE.ExtrudeGeometry(s, { depth: d + 0.35, bevelEnabled: false }); r.translate(0, 0, -(d + 0.35) / 2); put(h, r, M(roof[i % 4]), 0, ht, 0);
      box(h, M("#8a4b3c"), 0.55, ht + 0.35, -0.3, 0.28, 0.8, 0.28); box(h, M(["#b3403f", "#2f6db0", "#2f8a62"][i % 3]), 0.45, 0, d / 2 + 0.02, 0.38, 0.72, 0.06);
      box(h, G("#ffd593", 0.35, 2), -0.4, 0.42, d / 2 + 0.02, 0.62, 0.44, 0.06); box(h, G("#ffd593", 0.35, 2), w / 2 + 0.01, 0.42, 0, 0.05, 0.42, 0.6);
      box(h, M("#cfcad8"), 0.45, 0, d / 2 + 0.55, 0.4, 0.03, 1); bush(h, -0.8, d / 2 + 0.3, 0.2);
      const pin = live(group(g, h.position.x, 0, h.position.z)); live(put(pin, new THREE.SphereGeometry(0.34, 16, 12), G(i === 4 ? CURB : "#ff6470", 0.9, 1.7, i === 4 ? CURB : "#d8414e"), 0, 0.55, 0)); live(rod(pin, G(i === 4 ? CURB : "#ff6470", 0.9, 1.7, i === 4 ? CURB : "#d8414e"), 0, 0, 0, 0.3, 0.5, 12)).rotation.x = Math.PI; pin.children[1].geometry = tube(0, 1, 12);
      pins.push([pin, ht + 1.4, i]);
    }
    ticks.push(t => pins.forEach(([p, y, i]) => { p.position.y = y + Math.abs(Math.sin(t * 1.4 + i * 0.7)) * 0.35; p.scale.setScalar(i === 4 ? 1.35 : 0.85); }));
  };

  const shop = (g, wall, trim, name, opts) => {
    box(g, M(wall), 0, 0, -0.8, 9, 3.6, 6.4); box(g, M(trim), 0, 3.6, -0.8, 9.4, 0.3, 6.8);
    box(g, M("#2b2731"), 0, 0, 2.43, 8.6, 0.35, 0.12);
    box(g, G("#ffcf8a", 0.4, 1.9), -2.35, 0.55, 2.42, 3.6, 1.75, 0.08); box(g, G("#ffcf8a", 0.4, 1.9), 2.95, 0.55, 2.42, 2.4, 1.75, 0.08);
    for (const x of [-3.5, -2.35, -1.2, 2.35, 3.55]) box(g, M(trim), x, 0.5, 2.48, 0.09, 1.85, 0.08);
    box(g, M(opts.door), 0.75, 0, 2.45, 1.1, 2.3, 0.12); box(g, G("#ffcf8a", 0.4, 1.7), 0.75, 0.9, 2.5, 0.7, 1.1, 0.08);
    for (let k = 0; k < 12; k++) { const a = box(g, M(k % 2 ? "#f4f0e6" : opts.awning), -4.13 + k * 0.75, 2.4, 2.95, 0.75, 0.09, 1.25); a.rotation.x = 0.42; }
    const s = sign(1024, 190, words(name, { bg: opts.signBg, fg: opts.signFg, font: opts.font ?? "800 118px Archivo, sans-serif" }), 0.85, 1.5); const sz = opts.signZ ?? 2.5; box(g, M(trim), 0, 2.85, sz, 6.2, 1.2, 0.14); face(g, s, 0, 3.45, sz + 0.1, 5.9, 1.08);
    for (const x of [-3.4, 3.6]) { rod(g, M("#8a5a3c"), x, 0, 4.4, 0.06, 0.8, 6); rod(g, M("#f4f0e6"), x, 0.8, 4.4, 0.62, 0.07, 18); for (const q of [-0.95, 0.95]) rod(g, M("#8a5a3c"), x + q, 0, 4.4, 0.24, 0.45, 10); }
    halos.push([g.position.x, 1.6, g.position.z + 3.4, 8, "#ffb35c"]);
  };

  T.pho = g => {
    shop(g, "#e9dcc3", "#2e4a35", "PHO ASIA", { door: "#2e4a35", awning: "#3f6b48", signBg: "#1f3325", signFg: "#f3d9a0" });
    const bowl = group(g, 0, 3.9, -1), pts = [[0.9, 0], [1.1, 0.15], [1.05, 0.35], [2, 0.9], [2.55, 1.75], [2.62, 1.95], [2.45, 1.95], [2.2, 1.5]].map(p => new THREE.Vector2(...p));
    put(bowl, new THREE.LatheGeometry(pts, 40), M("#f7f3ea", { roughness: 0.3, side: THREE.DoubleSide }), 0, 0, 0); const band = put(bowl, new THREE.TorusGeometry(2.36, 0.07, 8, 48), M("#2f6db0"), 0, 1.42, 0); band.rotation.x = Math.PI / 2;
    rod(bowl, M("#b8742f", { roughness: 0.25 }), 0, 1.5, 0, 2.28, 0.08, 40);
    for (let k = 0; k < 16; k++) { const n = put(bowl, new THREE.TorusGeometry(0.45 + rnd() * 0.7, 0.06, 6, 24), M("#f7ecd0"), (rnd() - 0.5) * 1.7, 1.6 + rnd() * 0.1, (rnd() - 0.5) * 1.7); n.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4, 0); }
    for (let k = 0; k < 5; k++) { const b = rod(bowl, M(k % 2 ? "#a4503f" : "#8a3b31"), -1 + k * 0.32, 1.63 + k * 0.03, -0.9 + k * 0.1, 0.55, 0.06, 16); b.rotation.x = 0.25; }
    for (let k = 0; k < 7; k++) { const l = put(bowl, new THREE.SphereGeometry(1, 8, 6), M("#3f8a4a"), 0.9 + rnd() * 0.8, 1.75 + rnd() * 0.15, (rnd() - 0.5) * 1.5, 0.34, 0.05, 0.17); l.rotation.y = rnd() * 6; }
    for (const q of [0, 0.32]) { const s = rod(bowl, M("#6b2f22"), 1.5 + q, 1.2, 0.8, 0.07, 4.6, 8, 1.3); s.rotation.set(0.35, 0, -0.75); }
    const puff = new THREE.SpriteMaterial({ map: dot(), transparent: true, opacity: 0.3, depthWrite: false }), steam = Array.from({ length: 9 }, () => { const s = live(new THREE.Sprite(puff.clone())); bowl.add(s); return s; });
    ticks.push(t => steam.forEach((s, k) => { const p = (t * 0.16 + k / 9) % 1; s.position.set(Math.sin(k * 2.2 + p * 4) * 0.8, 1.9 + p * 4.2, Math.cos(k * 1.7 + p * 3) * 0.7); s.scale.setScalar(1 + p * 2.6); s.material.opacity = 0.34 * Math.sin(p * Math.PI); }));
  };

  T.momoya = g => {
    shop(g, "#f1ebdf", "#2a2126", "MOMOYA", { door: "#8a5a3c", awning: "#d8001e", signBg: "#d8001e", signFg: "#fff", signZ: 3.6 });
    const tile = M("#2a2730", { roughness: 0.5 });
    for (const s of [-1, 1]) { const r = box(g, tile, 0, 4.35, -0.8 + s * 1.95, 10.2, 0.22, 4.6); r.rotation.x = s * 0.36; for (let k = 0; k < 16; k++) { const q = box(g, M("#3a3642"), -4.8 + k * 0.64, 4.45, -0.8 + s * 1.95, 0.12, 0.2, 4.6); q.rotation.x = s * 0.36; } }
    box(g, tile, 0, 5.05, -0.8, 10.4, 0.42, 0.6); for (const x of [-5.1, 5.1]) box(g, M(CURB), x, 5.1, -0.8, 0.18, 0.55, 0.75);
    const cut = [["#ff8a5c", -2.6], ["#f0566b", 0], ["#f7d35c", 2.6]];
    const roll = live(group(g, 0, 7.1, -0.8)); cut.forEach(([c, x]) => { const r = live(group(roll, x, 0, 0)); r.rotation.x = Math.PI / 2 - 0.25; live(rod(r, M("#1f2f26"), 0, -0.5, 0, 1.05, 1, 28)); live(rod(r, M("#fbf8f1"), 0, -0.53, 0, 0.93, 1.06, 28)); live(rod(r, M(c), 0, -0.56, 0, 0.42, 1.12, 14)); live(box(r, M("#6fae5b"), 0.38, -0.56, 0.2, 0.28, 1.12, 0.28)); });
    const lan = [-4.2, -1.4, 2, 4.2].map(x => { const l = live(group(g, x, 2.95, 3.95)); live(put(l, new THREE.SphereGeometry(0.36, 14, 10), G("#ff4a3d", 0.7, 2.6, "#c82a20"), 0, -0.45, 0, 1, 1.25, 1)); live(rod(l, M(INK), 0, -0.05, 0, 0.17, 0.1, 10)); live(rod(l, M(INK), 0, -0.95, 0, 0.17, 0.1, 10)); return l; });
    ticks.push(t => { lan.forEach((l, k) => { l.rotation.z = Math.sin(t * 1.3 + k) * 0.12; }); roll.position.y = 7.1 + Math.sin(t) * 0.1; roll.children.forEach((r, k) => { r.rotation.z = t * 0.5 + k; }); });
  };

  T.next = g => {
    put(g, slabGeo(10.8, 10.8, 1, 0.1), M("#8a6a50", { roughness: 1 }), 0, 0, 0);
    box(g, M("#6d5340"), -0.6, 0.02, 0.4, 6, 0.14, 5); for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) { rod(g, M("#b8b2c0"), -3.1 + x * 1.7, 0.1, -1.5 + z * 1.9, 0.12, x < 2 ? 2.6 : 1.1, 8); }
    for (let z = 0; z < 3; z++) box(g, M("#c9c3d0"), -2.25, 2.7, -1.5 + z * 1.9, 2.1, 0.16, 0.3); for (const x of [-3.1, -1.4]) box(g, M("#c9c3d0"), x, 2.7, 0.4, 0.3, 0.16, 4.2);
    const cy = M(CURB), leg = (p, x, y, z, w, h, d) => box(p, cy, x, y, z, w, h, d);
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) leg(g, 3.6 + a, 0, -3.4 + b, 0.12, 11, 0.12);
    for (let k = 0; k < 11; k++) { const r = leg(g, 3.6, k + 0.45, -2.98, 0.08, 1.25, 0.08); r.rotation.z = k % 2 ? 0.7 : -0.7; const q = leg(g, 4.02, k + 0.45, -3.4, 0.08, 1.25, 0.08); q.rotation.x = k % 2 ? 0.7 : -0.7; }
    const jib = live(group(g, 3.6, 11, -3.4)); live(box(jib, cy, -3.2, 0.1, 0, 9.6, 0.14, 0.14)); live(box(jib, cy, -2.6, 0.8, 0, 8, 0.1, 0.1)); live(box(jib, cy, 0, 0, 0, 0.9, 1.3, 0.9)); live(box(jib, M("#4a4157"), 2.4, -0.4, 0, 1.3, 1, 1)); live(box(jib, cy, 1.4, 0.1, 0, 2.6, 0.14, 0.14));
    for (let k = 0; k < 9; k++) { const r = live(box(jib, cy, -6.2 + k * 0.85, 0.1, 0, 0.07, 0.95, 0.07)); r.rotation.z = k % 2 ? 0.6 : -0.6; }
    const line = live(rod(jib, M(INK), -5.6, -5, 0, 0.025, 5, 5)), load = live(box(jib, sign(256, 256, words("?", { bg: "#0a5c3c", fg: "#fff", font: "800 200px Archivo, sans-serif", y: 0.56 })), -5.6, -6.6, 0, 1.6, 1.6, 1.6));
    const brd = sign(900, 360, (c, w, h) => { c.fillStyle = "#0a5c3c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#fff"; c.lineWidth = 12; c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 30); c.stroke(); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "800 104px Archivo, sans-serif"; c.fillText("Space for", w / 2, 160); c.fillText("your project", w / 2, 276); }, 0.8, 1.1);
    for (const x of [-1.9, 1.9]) rod(g, M("#b8b2c0"), x, 0, 4.6, 0.08, 2.6, 8); box(g, M("#0a5c3c"), 0, 1.1, 4.65, 4.7, 1.95, 0.1); face(g, brd, 0, 2.07, 4.72, 4.6, 1.84);
    for (let k = 0; k < 7; k++) { rod(g, M("#ff7a2f"), -5 + k * 0.62 + (k > 2 ? 5.7 : 0), 0.05, 5.3, 0.22, 0.6, 10, 0.2); }
    for (let k = 0; k < 5; k++) box(g, M("#a4704a"), 3.4, 0.1 + k * 0.17, 2.4, 2.4, 0.15, 1.1 - (k % 2) * 0.1);
    ticks.push(t => { const a = Math.sin(t * 0.22) * 0.55 + 0.35; jib.rotation.y = a; line.rotation.z = Math.sin(t) * 0.02; load.rotation.y = t * 0.4; });
  };

  function dot() { return dot.t ??= paint(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, "#fff"); g.addColorStop(0.4, "#ffffff66"); g.addColorStop(1, "#ffffff00"); c.fillStyle = g; c.fillRect(0, 0, w, w); }); }

  /* ---------- put a building on every lot ---------- */
  const hits = [], tags = [];
  const heights = { keyboard: 6.4, jarvis: 8.6, llm: 11.6, path: 9.6, edstudy: 7.6, slow: 8.4, trader: 6.8, crawler: 25.4, homes: 5.2, pho: 9.8, momoya: 9, next: 12.8 };
  ids.forEach((id, i) => {
    const [x, z] = lotAt(i), g = group(world, x, SLAB, z);
    put(world, rim, SEAT[i] % 2 ? M("#bfb9c6") : yellow, x, -0.01, z); put(world, slab, M("#aaa4b2", { roughness: 0.95 }), x, 0, z);
    T[id](g);
    for (const [cx, cz] of [[-5.6, 5.6], [5.6, -5.6]]) lampPost(g, cx, cz, cx < 0 ? 1 : -1);
    if (!["path", "homes", "next", "slow"].includes(id)) { tree(g, -5.5, -5.5, 1.15); tree(g, 5.5, 5.4, 0.85); bench(g, -5.5, 0.8, Math.PI / 2); bush(g, 5.6, 1.4); bush(g, 5.6, 2.2, 0.26); }
    const hit = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, heights[id] / 2, z); hit.scale.set(LOT, heights[id], LOT); hit.userData = { i, live: true }; scene.add(hit); hits.push(hit);
    tags.push(new THREE.Vector3(x, heights[id] + 1, z));
  });
  for (let k = 0; k < 34; k++) { const side = k % 4, u = (rnd() - 0.5) * (side < 2 ? SPANX : SPANZ), e = 1.3 + rnd() * 0.5; const q = group(world, side < 2 ? u : (side === 2 ? 1 : -1) * (SPANX / 2 + e), 0, side < 2 ? (side ? 1 : -1) * (SPANZ / 2 + e) : u); tree(q, 0, 0, 0.8 + rnd() * 0.7); }

  /* ---------- cars ---------- */
  const profile = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new THREE.Vector2(...p))); return s; };
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20); wheelGeo.rotateX(Math.PI / 2);
  const makeCar = (color, hero) => {
    const c = new THREE.Group(), bodyM = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.25 }), glass = M("#171a26", { roughness: 0.12, metalness: 0.5 });
    const ext = (s, d, m, y = 0) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -d / 2); return live(put(c, g, m, 0, y, 0)); };
    const b = new THREE.Shape(); b.moveTo(-2.1, 0.3); b.lineTo(-2.16, 0.78); b.quadraticCurveTo(-2.1, 0.95, -1.5, 0.96); b.lineTo(0.9, 0.94); b.quadraticCurveTo(1.9, 0.86, 2.18, 0.62); b.lineTo(2.2, 0.3); b.lineTo(1.72, 0.26); b.absarc(1.32, 0.3, 0.42, 0, Math.PI, false); b.lineTo(-0.9, 0.24); b.absarc(-1.32, 0.3, 0.42, 0, Math.PI, false); b.lineTo(-2.1, 0.3);
    ext(b, 1.58, bodyM);
    const cab = new THREE.Shape(); cab.moveTo(-1.62, 0.95); cab.quadraticCurveTo(-1.1, 1.42, -0.55, 1.46); cab.lineTo(0.05, 1.45); cab.quadraticCurveTo(0.5, 1.4, 1.05, 0.95); ext(cab, 1.3, glass);
    const top = new THREE.Shape(); top.moveTo(-1.15, 1.4); top.quadraticCurveTo(-0.6, 1.54, 0, 1.5); top.quadraticCurveTo(0.3, 1.47, 0.42, 1.4); top.lineTo(-1.15, 1.4); ext(top, 1.2, bodyM);
    for (const x of [-1.32, 1.32]) for (const s of [-1, 1]) { live(put(c, wheelGeo, M("#17151b"), x, 0.34, s * 0.8)); live(rod(c, M("#c9c6d0", { metalness: 0.7, roughness: 0.3 }), x, 0.34 - 0.13, s * 0.86, 0.2, 0.26, 10)).rotation.x = Math.PI / 2; }
    const hl = G("#eef2ff", 1.4, 5, "#fff"), tl = G("#ff2a35", 0.8, 3, "#7a0f16");
    for (const s of [-1, 1]) { live(box(c, hl, 2.17, 0.63, s * 0.62, 0.12, 0.11, 0.44)).rotation.y = -s * 0.25; live(box(c, tl, -2.2, 0.7, s * 0.6, 0.08, 0.12, 0.46)); live(box(c, bodyM, 0.72, 0.95, s * 0.98, 0.16, 0.14, 0.26)); live(box(c, M("#17151b"), -0.2, 0.62, s * 0.885, 0.02, 0.02, 0.02)); }
    if (hero) { const gr = new THREE.Shape(); gr.moveTo(-0.42, 0); gr.lineTo(0.42, 0); gr.lineTo(0.26, 0.24); gr.lineTo(0.46, 0.5); gr.lineTo(-0.46, 0.5); gr.lineTo(-0.26, 0.24); const m = live(put(c, new THREE.ShapeGeometry(gr), M("#131118", { side: THREE.DoubleSide }), 2.3, 0.28, 0)); m.rotation.y = Math.PI / 2; m.castShadow = false; }
    c.scale.setScalar(0.78); scene.add(c); return c;
  };
  const car = makeCar("#f6f5f9", true);
  const beam = new THREE.SpotLight("#eaf0ff", 0, 22, 0.42, 0.7, 1.4); beam.position.set(2.2, 0.8, 0); beam.target.position.set(9, 0, 0); car.add(beam, beam.target);
  const glowA = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: "#dfe8ff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glowA.position.set(2.5, 0.65, 0); glowA.scale.set(2.2, 1.4, 1); car.add(glowA);
  // traffic circles the outside of the block
  const loopX = 2 * PITCH, loopZ = 1.5 * PITCH, others = ["#b3403f", "#2f6db0", "#4a4157"].map((c, k) => ({ c: makeCar(c), k }));
  const around = (o, d) => {
    const w = 2 * loopX - 4, h = 2 * loopZ - 4, turn = Math.PI, L = 2 * (w + h) + 4 * turn; d = ((d % L) + L) % L;
    const legs = [[w, 0], [turn, 1], [h, 2], [turn, 3], [w, 4], [turn, 5], [h, 6], [turn, 7]]; let i = 0; while (d > legs[i][0]) d -= legs[i++][0];
    const p = d, a = d / 2, X = loopX, Z = loopZ, off = 1;
    const r = [[-X + 2 + p, Z, 0], [X - 2 + Math.sin(a) * 2, Z - 2 + Math.cos(a) * 2, a], [X, Z - 2 - p, Math.PI / 2], [X - 2 + Math.cos(a) * 2, -Z + 2 - Math.sin(a) * 2, Math.PI / 2 + a], [X - 2 - p, -Z, Math.PI], [-X + 2 - Math.sin(a) * 2, -Z + 2 - Math.cos(a) * 2, Math.PI + a], [-X, -Z + 2 + p, 1.5 * Math.PI], [-X + 2 - Math.cos(a) * 2, Z - 2 + Math.sin(a) * 2, 1.5 * Math.PI + a]][i];
    const k = r[2]; o.position.set(r[0] + Math.sin(k) * off, 0, r[1] + Math.cos(k) * off); o.rotation.y = k;
  };

  /* ---------- merge everything that never moves, one mesh per material ---------- */
  scene.updateMatrixWorld(true);
  const bins = new Map(), gone = [];
  world.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.live) return;
    for (let p = o.parent; p; p = p.parent) if (p.userData.live) return;
    const key = o.material.uuid + o.castShadow; if (!bins.has(key)) bins.set(key, { mat: o.material, cast: o.castShadow, list: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    bins.get(key).list.push(g); gone.push(o);
  });
  gone.forEach(o => o.removeFromParent());
  for (const { mat, cast, list } of bins.values()) {
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) {
      const all = new Float32Array(list.reduce((n, g) => n + g.attributes.position.count, 0) * size); let at = 0;
      for (const g of list) { all.set(g.attributes[name].array, at); at += g.attributes.position.count * size; }
      out.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    const m = new THREE.Mesh(out, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); list.forEach(g => g.dispose());
  }
  const haloMats = {}, haloAll = halos.map(([x, y, z, s, color]) => {
    const m = (haloMats[color] ??= new THREE.SpriteMaterial({ map: dot(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const h = new THREE.Sprite(m); h.position.set(x, y, z); h.scale.setScalar(s); scene.add(h); return h;
  });

  /* ---------- light follows the page's time of day ---------- */
  const sky = new THREE.HemisphereLight("#cfd6ee", "#6b5560", 1.5), sun = new THREE.DirectionalLight("#ffd3a0", 3);
  sun.position.set(-46, 40, 34); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 46, bottom: -46, near: 10, far: 150 }); scene.add(sky, sun);
  const A = [new THREE.Color("#cfd6ee"), new THREE.Color("#8288c4")], B = [new THREE.Color("#ffd3a0"), new THREE.Color("#8fa4ff")];
  let dark = 0;
  function light(t) {
    dark = t; sky.color.lerpColors(A[0], A[1], t); sky.intensity = 2.3 - t * 0.9; sun.color.lerpColors(B[0], B[1], t); sun.intensity = 3.2 - t * 1.9;
    lamps.forEach(m => { const [d, n] = m.userData.glow; m.emissiveIntensity = d + (n - d) * t; });
    Object.values(haloMats).forEach(m => { m.opacity = 0.04 + t * 0.36; }); beam.intensity = t * 260; glowA.material.opacity = 0.15 + t * 0.65;
    dirty = true;
  }

  /* ---------- driving: along the streets, never through a building ---------- */
  const stop = i => { const [x, z] = lotAt(i); return [x + 2.4, z + PITCH / 2]; };
  let route = null, gas = 0, long = 1, here = 0, dirty = true;
  function drive(i) {
    const [x1, z1] = [car.position.x, car.position.z], [x2, z2] = stop(i), pts = [[x1, z1]];
    if (Math.abs(z1 - z2) > 0.1) {
      const lanes = [-2, -1, 0, 1, 2].map(k => k * PITCH), ave = lanes.reduce((a, b) => Math.abs(b - x1) + Math.abs(b - x2) < Math.abs(a - x1) + Math.abs(a - x2) ? b : a);
      pts.push([ave, z1], [ave, z2]);
    }
    pts.push([x2, z2]);
    const path = new THREE.CurvePath(); let from = new THREE.Vector3(pts[0][0], 0, pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      const p = new THREE.Vector3(pts[k][0], 0, pts[k][1]), n = pts[k + 1] && new THREE.Vector3(pts[k + 1][0], 0, pts[k + 1][1]);
      if (!n) { if (from.distanceTo(p) > 0.01) path.add(new THREE.LineCurve3(from, p)); break; }
      const r = Math.min(2.4, from.distanceTo(p) / 2, p.distanceTo(n) / 2), a = p.clone().add(from.clone().sub(p).setLength(r)), b = p.clone().add(n.clone().sub(p).setLength(r));
      if (from.distanceTo(p) < 0.01) { from = p; continue; }
      path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, p, b)); from = b;
    }
    long = path.curves.length ? path.getLength() : 0; gas = 0; here = i;
    if (!long || calm) { car.position.set(x2, 0, z2); car.rotation.y = 0; route = null; } else route = path;
  }
  const s0 = stop(0); car.position.set(s0[0], 0, s0[1]);

  /* ---------- camera ---------- */
  const WIDE = { x: 0, y: 0, z: 1, yaw: 0.52, pitch: 0.62, dist: 128 };
  // phones look down the long side of the block so it fills the screen
  const shape = () => Object.assign(WIDE, W / H < 0.85 ? { yaw: 1.12, pitch: 0.8 } : { yaw: 0.52, pitch: 0.62 });
  const cam = { ...WIDE, dist: 175 }, goal = { ...WIDE };
  let picked = -1, W = 1, H = 1, fit = 1;
  const off = { x: 0, y: 0 };                 // slides the view clear of the text panel
  function select(i) {
    picked = i;
    if (i < 0) Object.assign(goal, WIDE);
    else { const [x, z] = lotAt(i), h = heights[ids[i]]; Object.assign(goal, { x, z: z + 1, y: h * 0.4, yaw: SEAT[i] % 4 < 2 ? 0.42 : -0.42, pitch: 0.36, dist: 26 + h * 1.5 }); drive(i); }
    if (calm) Object.assign(cam, goal);
    dirty = true; wake();
  }
  let grab = null, far = 0;
  const ray = new THREE.Raycaster(), at = new THREE.Vector2();
  const under = e => { const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera); return ray.intersectObjects(hits)[0]?.object.userData.i ?? -1; };
  canvas.addEventListener("pointerdown", e => { grab = [e.clientX, e.clientY]; far = 0; });
  addEventListener("pointermove", e => {
    if (!grab) { if (e.target === canvas) { const i = under(e); canvas.style.cursor = i >= 0 ? "pointer" : "grab"; if (i !== hover) { hover = i; dirty = true; wake(); } } return; }
    const dx = e.clientX - grab[0], dy = e.clientY - grab[1]; far += Math.abs(dx) + Math.abs(dy); grab = [e.clientX, e.clientY];
    goal.yaw -= dx * 0.006; if (e.pointerType !== "touch") goal.pitch = clamp(goal.pitch + dy * 0.004, 0.14, 1.3); canvas.style.cursor = "grabbing"; dirty = true; wake();
  });
  addEventListener("pointerup", e => { if (grab && far < 7 && e.target === canvas) { const i = under(e); if (i >= 0) onPick(i); } grab = null; });
  addEventListener("pointercancel", () => { grab = null; });
  let hover = -1;

  addEventListener("keydown", e => {
    if (ids[picked] !== "keyboard") return;
    const k = keyMeshes[({ ESCAPE: "ESC", CONTROL: "CTRL", ARROWLEFT: "←", ARROWRIGHT: "→" })[e.key.toUpperCase()] ?? e.key.toUpperCase()];
    if (k) { k.hit = clock; typed = clock; dirty = true; wake(); }
  });

  /* ---------- loop ---------- */
  let clock = 0, tick = 0, prev = 0, raf = 0, seen = false, slow = 0, cap = Math.min(devicePixelRatio || 1, 2);
  const v = new THREE.Vector3();
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(cap); renderer.setSize(W, H, false); camera.aspect = W / H;
    fit = Math.max(1, (camera.aspect < 0.85 ? 1.22 : 1.45) / camera.aspect);
    shape(); if (picked < 0) { Object.assign(goal, WIDE); if (calm || !clock) Object.assign(cam, goal, calm ? {} : { dist: 175 }); } camera.updateProjectionMatrix(); dirty = true; wake();
  }
  function frame(now) {
    raf = 0; if (!seen) return;
    const dt = clamp((now - prev) / 1000, 0, 0.05); 
    // step the resolution down on machines that can't keep up
    if (now - prev > 42 && now - prev < 400) { if (++slow > 25 && cap > 0.8) { slow = 0; cap = Math.max(0.8, cap - 0.4); resize(); } } else slow = Math.max(0, slow - 0.5);
    prev = now; clock += calm ? 0 : dt;
    const k = 1 - Math.exp(-dt * 3.2);
    for (const key in goal) cam[key] += (goal[key] - cam[key]) * (calm ? 1 : k);
    if (route) {
      const speed = Math.min(1, gas / 3 + 0.25, (long - gas) / 3 + 0.12); gas = Math.min(long, gas + dt * 17 * speed);
      const p = route.getPointAt(gas / long), d = route.getTangentAt(gas / long); car.position.copy(p); car.rotation.y = Math.atan2(-d.z, d.x);
      if (gas >= long) route = null;
    }
    others.forEach(({ c, k }) => around(c, clock * 5 + k * 58));
    const on = !calm; ticks.forEach(f => f(clock, on, clamp(clock / 1.5 + (calm ? 1 : 0))));
    // on narrow screens step further back; the wide shot needs it most
    const dist = cam.dist * (picked < 0 ? fit : 1 + (fit - 1) * 0.75);
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist, cam.y + Math.sin(cam.pitch) * dist, cam.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist);
    camera.lookAt(cam.x, cam.y, cam.z);
    const wide = W > 860 || W > H, want = picked < 0 ? [wide ? -W * 0.06 : 0, wide ? H * 0.02 : -H * 0.05] : wide ? [-W * 0.16, -H * 0.02] : [0, H * 0.2];
    off.x += (want[0] - off.x) * (calm ? 1 : k); off.y += (want[1] - off.y) * (calm ? 1 : k);
    camera.setViewOffset(W, H, off.x, off.y, W, H); camera.userData.yaw = cam.yaw;
    renderer.shadowMap.needsUpdate = calm || tick++ % 3 === 0;
    renderer.render(scene, camera);
    const taken = [];
    tags.forEach((p, i) => {
      v.copy(p).project(camera); const el = labels[i];
      // when two names would collide, the first one keeps its place
      const lw = (el.offsetWidth || 90) / 2 + 3, lh = (el.offsetHeight || 24) + 3, lx = (v.x + 1) / 2 * W, ly = (1 - v.y) / 2 * H;
      const free = hover === i || !taken.some(b => Math.abs(b[0] - lx) < b[2] + lw && Math.abs(b[1] - ly) < lh); if (free) taken.push([lx, ly, lw]);
      el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,-100%)`;
      el.classList.toggle("up", (picked < 0 && free) || hover === i); el.classList.toggle("hot", hover === i);
    });
    dirty = false;
    if (!calm) wake();
  }
  const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; prev = performance.now(); wake(); }).observe(canvas);
  light(window.daylight ?? 0);
  document.addEventListener("daylight", e => { light(e.detail); wake(); });
  resize();
  return { select, info: renderer.info };
}
