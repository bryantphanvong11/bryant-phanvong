// Draws and moves the blocks: one instanced cube in plain WebGL2, no library.
import { N, SHAPES, seeded } from "./shapes.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 at; layout(location=3) in vec3 size; layout(location=4) in vec3 col; layout(location=5) in float spin;
uniform mat4 vp; uniform vec2 shift; out vec3 c; out vec3 q; out vec3 nn; flat out vec3 sz;
void main(){ float a=spin, s=sin(a), k=cos(a), s2=sin(a*.7), k2=cos(a*.7); mat3 r=mat3(k,0.,-s,0.,1.,0.,s,0.,k)*mat3(1.,0.,0.,0.,k2,s2,0.,-s2,k2);
  q=p; nn=n; sz=size; vec3 w=r*n; float l=.72+.28*w.y+.14*w.z-.1*w.x; c=col*l+vec3(.05)*max(0.,w.y+w.z*.6);
  gl_Position=vp*vec4(at+r*(p*size),1.); gl_Position.xy+=shift*gl_Position.w; }`;
const FS = `#version 300 es
precision mediump float; in vec3 c; in vec3 q; in vec3 nn; flat in vec3 sz; out vec4 o;
void main(){ vec3 e=(.5-abs(q))*sz+abs(nn)*9.; float d=min(e.x,min(e.y,e.z))/min(sz.x,min(sz.y,sz.z)); o=vec4(c*mix(.84,1.,smoothstep(.02,.1,d)),1.); }`;

export async function start({ canvas, chapters, photo, calm }) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 unavailable");
  const prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("Shader failed: " + gl.getProgramInfoLog(prog));
  gl.useProgram(prog); const uVP = gl.getUniformLocation(prog, "vp"), uShift = gl.getUniformLocation(prog, "shift");
  const cube = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s / 2; p[u] = i * s / 2; p[v] = j / 2; n[a] = s; cube.push(...p, ...n); } }
  const attr = (i, n, stride, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, div); };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW); attr(0, 3, 24, 0, 0); attr(1, 3, 24, 12, 0);
  const data = new Float32Array(N * 10); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); attr(2, 3, 40, 0, 1); attr(3, 3, 40, 12, 1); attr(4, 3, 40, 24, 1); attr(5, 1, 40, 36, 1);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

  const rnd = seeded(1234), R = Float32Array.from({ length: N * 3 }, () => rnd()), X = new Float32Array(N * 3), V = new Float32Array(N * 3), T = new Float32Array(3), loose = new Float32Array(N);
  let W = 1, H = 1, tall = false, shapes = {}, dpr = Math.min(devicePixelRatio || 1, 2), slow = 0;
  const shape = i => { const k = chapters[i].shape; return shapes[k] ??= SHAPES[k]({ tall, photo }); };
  const mouse = { x: 0, y: 0, on: false, sx: 0, sy: 0 }, blasts = [];
  let turn = 0, turnV = 0, grab = null, idle = 9, time = 0, prev = 0, raf = 0, first = true, stalled = false;

  function resize() {
    const t = innerWidth / innerHeight < 0.9; W = canvas.clientWidth; H = canvas.clientHeight; if (t !== tall) { tall = t; delete shapes.name; }
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); wake();
  }
  // Which two chapters are on screen, and how far the change between them has got
  function where() {
    let i = 0; while (i < chapters.length - 1 && chapters[i + 1].el.getBoundingClientRect().top < H * 0.98) i++;
    const r = chapters[i].el.getBoundingClientRect(), p = i ? clamp((H * 0.98 - r.top) / (H * 0.9)) : 1, q = j => { const b = chapters[j].el.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - H)); };
    return { a: Math.max(0, i - 1), b: i, p, qa: q(Math.max(0, i - 1)), qb: q(i) };
  }
  const FOV = 0.55, half = Math.tan(FOV / 2);
  function view(i, q) {
    const c = chapters[i], s = shape(i), full = c.side === "full", aw = tall ? 0.9 : full ? 0.88 : 0.5, ah = tall ? c.ahTall ?? (c.side === "full" ? 0.5 : 0.36) : full ? 0.62 : 0.74, asp = W / H;
    return { dist: Math.max(s.h / (2 * half * ah), s.w / (2 * half * asp * aw)) + 2, yaw: (c.yaw ?? 0) + (q - 0.5) * (c.swing ?? 0.7), pitch: c.pitch ?? 0.3, sx: tall || full ? 0 : c.side === "left" ? 0.42 : -0.42, sy: c.sy !== undefined && !tall ? c.sy : tall ? c.syTall ?? 0.42 : 0 };
  }
  const m = new Float32Array(16);
  function camera(v) {
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), r = [cy, 0, -sy], u = [-sy * sp, cp, -cy * sp], f = [sy * cp, sp, cy * cp], g = 1 / half, a = g / (W / H), n = 1, F = v.dist * 3 + 20;
    for (let k = 0; k < 3; k++) { m[k * 4] = r[k] * a; m[k * 4 + 1] = u[k] * g; m[k * 4 + 2] = f[k] * -(F + n) / (F - n); m[k * 4 + 3] = -f[k]; }
    m[12] = 0; m[13] = 0; m[14] = v.dist * (F + n) / (F - n) - 2 * F * n / (F - n); m[15] = v.dist; return { r, u, f };
  }

  function frame(now) {
    raf = 0; const gap = now - prev, dt = clamp(gap / 1000, 0.001, 1 / 30); prev = now;
    if (!calm && gap > 40 && gap < 400) { if (++slow > 30 && dpr > 0.75) { slow = 0; dpr = Math.max(0.75, dpr - 0.35); return resize(); } } else slow = Math.max(0, slow - 0.4);
    if (!calm) time += dt; idle += dt;
    const w = where(), A = shape(w.a), B = shape(w.b), p = calm ? (w.p > 0.5 ? 1 : 0) : w.p, move = chapters[w.b].move ?? "burst";
    if (p < 1 && A !== B) A.tick?.(time, w.qa, calm ? 0 : dt, idle, calm); if (p > 0) B.tick?.(time, w.qb, calm ? 0 : dt, idle, calm);
    const va = view(w.a, w.qa), vb = view(w.b, w.qb), e = ease(p), v = {}; for (const k in va) v[k] = mix(va[k], vb[k], e);
    mouse.sx += ((mouse.on ? mouse.x / W - 0.5 : 0) - mouse.sx) * 0.06; mouse.sy += ((mouse.on ? mouse.y / H - 0.5 : 0) - mouse.sy) * 0.06;
    if (!grab) { turn += turnV; turnV *= 0.94; turn *= 0.985; }
    v.yaw += turn + mouse.sx * 0.35; v.pitch = clamp(v.pitch + mouse.sy * 0.2, 0.02, 1.35);
    const ax = camera(v), pull = 1 - Math.exp(-dt * 9), hitR = Math.min(W, H) * 0.13, unit = v.dist * half * 2 / H, push = mouse.on && !calm && !grab;
    for (let i = 0; i < N; i++) {
      const j = i * 3, r0 = R[j], r1 = R[j + 1], r2 = R[j + 2], bx = B.P[j], by = B.P[j + 1];
      // each block leaves at its own moment, so the change travels through the shape
      const late = move === "sweep" ? clamp(bx / (B.w + 1) + 0.5) * 0.8 + r0 * 0.2 : move === "rain" ? clamp(by / (B.h + 1) + 0.5) * 0.7 + r0 * 0.3 : r0, k = p >= 1 ? 1 : p <= 0 ? 0 : ease(clamp(p * 1.75 - late * 0.75)), mid = Math.sin(k * Math.PI);
      let x = mix(A.P[j], bx, k), y = mix(A.P[j + 1], by, k), z = mix(A.P[j + 2], B.P[j + 2], k);
      if (mid > 0.001) {
        if (move === "swirl") { const g = mid * (1.6 + r1), c = Math.cos(g), s = Math.sin(g), ox = x; x = (x * c - z * s) * (1 + mid * 0.5); z = (ox * s + z * c) * (1 + mid * 0.5); y += (r2 - 0.5) * mid * 5; }
        else if (move === "rain") { y += mid * (3 + r1 * 8); x += (r2 - 0.5) * mid * 3; }
        else if (move === "sweep") { y += Math.sin(r1 * 6 + k * 5) * mid * 2.4; z += mid * (r2 * 7 - 1); }
        else { const g = 1 + mid * (0.5 + r1 * 1.3); x = x * g + (r0 - 0.5) * mid * 4; y = y * g + (r2 - 0.5) * mid * 4; z = z * g + (r1 - 0.3) * mid * 6; }
      }
      if (push) {
        const cw = m[3] * X[j] + m[7] * X[j + 1] + m[11] * X[j + 2] + m[15], dx = ((m[0] * X[j] + m[4] * X[j + 1] + m[8] * X[j + 2]) / cw + v.sx + 1) / 2 * W - mouse.x, dy = (1 - ((m[1] * X[j] + m[5] * X[j + 1] + m[9] * X[j + 2]) / cw + v.sy)) / 2 * H - mouse.y, d = Math.hypot(dx, dy);
        if (d < hitR) { const f = (1 - d / hitR) ** 2 * 60 * unit * (0.6 + r1), gx = dx / (d || 1) * f, gy = -dy / (d || 1) * f; x += ax.r[0] * gx + ax.u[0] * gy + ax.f[0] * f * 0.8; y += ax.r[1] * gx + ax.u[1] * gy + ax.f[1] * f * 0.8; z += ax.r[2] * gx + ax.u[2] * gy + ax.f[2] * f * 0.8; }
      }
      for (const b of blasts) {
        const cw = m[3] * X[j] + m[7] * X[j + 1] + m[11] * X[j + 2] + m[15], dx = ((m[0] * X[j] + m[4] * X[j + 1] + m[8] * X[j + 2]) / cw + v.sx + 1) / 2 * W - b.x, dy = (1 - ((m[1] * X[j] + m[5] * X[j + 1] + m[9] * X[j + 2]) / cw + v.sy)) / 2 * H - b.y, d = Math.hypot(dx, dy);
        if (d < b.r) { const f = (1 - d / b.r) * (8 + r1 * 16), a = r2 * 6.28, gx = dx / (d || 1) * f + Math.cos(a) * 5, gy = -dy / (d || 1) * f + Math.sin(a) * 5 + 4, gz = r0 * 12; loose[i] = 1.1 + r1 * 0.7; for (let k = 0; k < 3; k++) V[j + k] += ax.r[k] * gx + ax.u[k] * gy + ax.f[k] * gz; }
      }
      T[0] = x; T[1] = y; T[2] = z;
      // a block that has just been hit floats for a moment before the spring takes hold
      const held = loose[i] > 0 ? 1 - Math.min(1, loose[i]) * 0.93 : 1, damp = 3 + 11 * held; if (loose[i] > 0) loose[i] -= dt;
      const o = i * 10, go = k; let off = 0;
      for (let k = 0; k < 3; k++) {
        if (first || calm) { X[j + k] = T[k]; V[j + k] = 0; } else { V[j + k] += ((T[k] - X[j + k]) * 95 * held - V[j + k] * damp) * dt; X[j + k] += V[j + k] * dt; }
        off += Math.abs(T[k] - X[j + k]); data[o + k] = X[j + k];
        const s = mix(A.S[j + k], B.S[j + k], go), c = mix(A.C[j + k], B.C[j + k], go);
        data[o + 3 + k] = first || calm ? s : data[o + 3 + k] + (s - data[o + 3 + k]) * Math.min(1, pull * 1.6); data[o + 6 + k] = first || calm ? c : data[o + 6 + k] + (c - data[o + 6 + k]) * pull;
      }
      data[o + 9] = calm ? 0 : (mid > 0.001 ? mid * (r1 - 0.5) * 9 : 0) + Math.min(3, Math.max(0, off - 0.05)) * (r2 - 0.5) * 3;
    }
    blasts.length = 0; first = false;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.uniformMatrix4fv(uVP, false, m); gl.uniform2f(uShift, v.sx, v.sy);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
    if (!calm) wake();
  }
  const wake = () => { if (!raf && !stalled) raf = requestAnimationFrame(frame); };
  addEventListener("scroll", wake, { passive: true }); new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener("webglcontextlost", () => { stalled = true; document.documentElement.classList.add("flat"); });

  const free = e => !e.target.closest("a,button,input,textarea,label,.copy,.bar,.steps");
  addEventListener("pointermove", e => { if (e.pointerType === "touch") return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = free(e); idle = Math.min(idle, 9); if (grab) { turnV = (e.clientX - grab.x) * -0.006; turn += turnV; grab.far += Math.abs(e.clientX - grab.x); grab.x = e.clientX; } });
  document.documentElement.addEventListener("pointerleave", () => { mouse.on = false; });
  addEventListener("pointerdown", e => { if (free(e) && e.button === 0) { grab = { x: e.clientX, y: e.clientY, far: 0, touch: e.pointerType === "touch" }; if (!grab.touch) e.preventDefault(); } });
  addEventListener("pointerup", e => { if (grab && grab.far < 8 && Math.abs(e.clientY - grab.y) < 10) blast(e.clientX, e.clientY); grab = null; });
  addEventListener("pointercancel", () => { grab = null; });
  addEventListener("selectstart", e => { if (grab) e.preventDefault(); });
  addEventListener("keydown", e => { if (e.target.closest?.("input,textarea") || e.metaKey || e.ctrlKey) return; const k = e.key === " " ? " " : e.key.toUpperCase(); if (shapes.keyboard) { shapes.keyboard.press(k); if (k.length === 1) idle = 0; wake(); } });
  const blast = (x = W / 2, y = H / 2, r = Math.min(W, H) * 0.32) => { if (!calm) { blasts.push({ x, y, r }); wake(); } };
  resize();
  return { blast, wake, get: k => shapes[k] ??= SHAPES[k]({ tall, photo }) };
}
