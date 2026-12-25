// Drive the GT3 RS. A circuit with one stand per project, loaded only when somebody asks for it.
import { studio, loadModel, lin } from "./model.js";
import { SHAPES } from "./shapes.js";
import { SUN, AIR, OUTDOORS, SKY_VS, SKY_FS } from "./sky.js";
import { layout, solids, newCar, step, chauffeur, HALF } from "./track.js";
import { HOUSE, GRID, encode, decode, where, timeAt, race } from "./ghost.js";
import { rgb, seeded, TAU, lerp } from "./kit.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), $ = s => document.querySelector(s);

/* ---------- Shaders for the world ---------- */
const GROUND_VS = `#version 300 es
in vec2 p; uniform mat4 vp; uniform vec3 eye; out vec3 w; void main(){ w=vec3(p.x*1500.+eye.x,0.,p.y*1500.+eye.z); gl_Position=vp*vec4(w,1.); }`;
const GROUND_FS = n => `#version 300 es
precision highp float; in vec3 w; uniform vec3 eye; uniform sampler2D road; uniform vec4 box; uniform vec3 pads[${n}]; uniform vec4 line; out vec4 o;${AIR}
void main(){ vec2 g=w.xz; vec4 t=vec4(60.,1.,0.,0.); vec2 q=(g-box.xy)/box.zw; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) t=texture(road,q); float d=t.r, a=abs(d), px=max(length(fwidth(g)),.004), far=clamp(px*.9,0.,1.);
  float mow=smoothstep(-.12,.12,sin((g.x*.8+g.y*.6)*.32)), n=noise(g*.35), fine=mix(noise(g*9.),.5,far); vec3 grass=mix(vec3(.050,.105,.022),vec3(.082,.150,.034),mow*.6+n*.4)*(.72+.56*fine); grass=mix(grass,vec3(.16,.15,.05),smoothstep(.62,.95,noise(g*.045))*.35);
  float grit=mix(noise(g*34.),.5,clamp(px*3.,0.,1.)); vec3 tar=vec3(.050,.056,.070)*(.74+.42*grit+.26*noise(g*.6)); tar*=1.-.30*exp(-pow((a-1.15)*1.1,2.)); tar=mix(tar,tar*1.35,smoothstep(3.8,5.4,a)*.5);
  vec3 c=mix(tar,grass,smoothstep(${HALF.toFixed(1)}-px,${HALF.toFixed(1)}+px,a));
  float stripe=smoothstep(-px*.9,px*.9,t.g), curb=smoothstep(.32,.5,t.a)*smoothstep(${HALF.toFixed(1)}-px,${HALF.toFixed(1)}+px,a)*smoothstep(7.25+px,7.25-px,a); c=mix(c,mix(vec3(.62,.035,.025),vec3(.80,.79,.76),stripe),curb);
  c=mix(c,vec3(.78,.78,.75),smoothstep(.085+px*.6,.085,abs(a-5.72))*min(1.,.12/px+.25));
  vec2 z=g-line.xy; float al=dot(z,line.zw), ac=dot(z,vec2(-line.w,line.z)); if(abs(ac)<6.&&abs(al)<1.2){ vec2 k=floor(vec2(al,ac)/.6); c=mix(vec3(.04),vec3(.85),mod(k.x+k.y,2.)); }
  float sh=1.; for(int i=0;i<${n};i++){ vec2 e=(g-pads[i].xy+vec2(${(SUN[0] * 4).toFixed(2)},${(SUN[2] * 4).toFixed(2)}))/pads[i].z; sh*=1.-.62*smoothstep(1.25,.45,length(e)); }
  c*=(vec3(.40,.44,.56)*.9+WARM*${(SUN[1] * 1.5).toFixed(2)}*sh); float r=length(w-eye); vec3 v=normalize(w-eye); float fr=pow(1.-abs(v.y),7.); if(a<6.) c+=heaven(reflect(v,vec3(0.,1.,0.)),.5)*fr*.16*(1.-far*.5);
  c=mix(c,mix(HAZE,heaven(normalize(vec3(v.x,.04,v.z)),1.),.4)*.92,1.-exp(-pow(r*.0031,1.35))); o=vec4(film(c),1.); }`;
const CUBE_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 at; layout(location=3) in vec3 sz; layout(location=4) in vec3 col;
uniform mat4 vp, put; out vec3 c, w, nn, q, s; void main(){ s=sz; q=p*2.; mat3 r=mat3(put); w=(put*vec4(at+p*sz,1.)).xyz; nn=normalize(r*n); c=col; gl_Position=vp*vec4(w,1.); }`;
const CUBE_FS = `#version 300 es
precision highp float; in vec3 c, w, nn, q, s; uniform vec3 eye; uniform float glow; out vec4 o;${AIR}
void main(){ vec3 N=normalize(nn), b=pow(c,vec3(2.2)); vec3 edge=(1.-abs(q))*s+abs(q)*0.; float e=min(min(edge.x+step(.999,abs(q.x))*9.,edge.y+step(.999,abs(q.y))*9.),edge.z+step(.999,abs(q.z))*9.)/min(s.x,min(s.y,s.z)); float low=smoothstep(-.2,3.5,w.y);
  vec3 l=mix(vec3(.16,.15,.13),vec3(.42,.49,.64),N.y*.5+.5)*mix(.62,1.,low)*.9+WARM*max(dot(N,SUN),0.)*.70; vec3 k=b*l*mix(.80,1.,smoothstep(.0,.07,e)); k+=b*glow;
  float r=length(w-eye); vec3 v=(w-eye)/r; k=mix(k,HAZE*.80,1.-exp(-pow(r*.0027,1.4))); o=vec4(film(k),1.); }`;
const SIGN_VS = `#version 300 es
in vec3 p; in vec2 t; uniform mat4 vp; out vec2 uv; out vec3 w; void main(){ uv=t; w=p; gl_Position=vp*vec4(p,1.); }`;
const SIGN_FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 w; uniform vec3 eye; uniform sampler2D pic; out vec4 o;${AIR}
void main(){ vec3 c=pow(texture(pic,uv).rgb,vec3(2.2))*.95; float r=length(w-eye); c=mix(c,HAZE*.92,1.-exp(-pow(r*.0031,1.35))); o=vec4(film(c),1.); }`;
const MARK_VS = `#version 300 es
in vec4 p; uniform mat4 vp; out float a; void main(){ a=p.w; gl_Position=vp*vec4(p.xyz,1.); }`;
const MARK_FS = `#version 300 es
precision highp float; in float a; out vec4 o; void main(){ o=vec4(vec3(.012)*a,a); }`;

// the ghost: the same car, but only its outline catches the light
const GHOST_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=2) in vec2 oct; uniform mat4 vp; uniform vec3 lo; uniform float span; out vec3 q, nn;
void main(){ q=lo+p*span; vec3 n=vec3(oct,1.-abs(oct.x)-abs(oct.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); nn=n; gl_Position=vp*vec4(q,1.); }`;
const GHOST_FS = `#version 300 es
precision highp float; in vec3 q, nn; uniform vec3 eye; uniform float a; out vec4 o; void main(){ float k=pow(1.-abs(dot(normalize(nn),normalize(eye-q))),1.6), v=(.28+.72*k)*a; o=vec4(mix(vec3(.30,.72,1.),vec3(.92,.98,1.),k)*v,v*.82); }`;

/* ---------- Small matrix helpers (column major) ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function lens(eye, look, fov, asp) {
  const f = norm(eye.map((v, k) => v - look[k])), r = norm(cross([0, 1, 0], f)), u = cross(f, r), g = 1 / Math.tan(fov / 2), n = 0.25, F = 2200;
  const V = new Float32Array([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -dot(r, eye), -dot(u, eye), -dot(f, eye), 1]), P = new Float32Array([g / asp, 0, 0, 0, 0, g, 0, 0, 0, 0, -(F + n) / (F - n), -1, 0, 0, -2 * F * n / (F - n), 0]);
  return { vp: mul(P, V), r, u, f, k: [asp / g, 1 / g] };
}

/* ---------- The engine note: three pulses a turn, like a flat-six ---------- */
function motor() {
  const A = new AudioContext(), out = A.createGain(), low = A.createBiquadFilter(), hiss = A.createGain(); out.gain.value = 0; low.type = "lowpass"; low.Q.value = 1.4; low.connect(out); out.connect(A.destination); hiss.gain.value = 0;
  const parts = [["sawtooth", 1, 0.30], ["square", 0.5, 0.16], ["sawtooth", 2.01, 0.12], ["triangle", 0.25, 0.22]].map(([type, x, g]) => { const o = A.createOscillator(), v = A.createGain(); o.type = type; v.gain.value = g; o.connect(v); v.connect(low); o.start(); return [o, x]; });
  const buf = A.createBuffer(1, A.sampleRate, A.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = A.createBufferSource(), band = A.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 900; n.buffer = buf; n.loop = true; n.connect(band); band.connect(hiss); hiss.connect(A.destination); n.start();
  return { set(rpm, gas, skid, on) { const t = A.currentTime, f = rpm / 20; for (const [o, x] of parts) o.frequency.setTargetAtTime(f * x, t, 0.03); low.frequency.setTargetAtTime(500 + gas * 2600 + rpm * 0.22, t, 0.05); out.gain.setTargetAtTime(on ? 0.05 + gas * 0.07 : 0, t, 0.06); hiss.gain.setTargetAtTime(on ? skid * 0.10 : 0, t, 0.06); }, stop() { A.close(); }, wake() { A.resume(); } };
}

/* ---------- The game ---------- */
let game = null;
export async function open(stops, { paint, trim, calm, onclose, challenge }) {
  const box = $("#drive"); if (!box.open) box.showModal(); if (game) { game.start(paint, challenge, trim); return game; }
  const say = t => { $("#drive-wait").textContent = t; $("#drive-wait").hidden = !t; }; say("Bringing the car to the track…");
  try { game = await make(box, stops, calm, onclose, say); game.start(paint, challenge, trim); } catch (e) { console.info("No track:", e.message); say("The track needs 3D graphics, and this browser couldn’t start them."); }
  return game;
}

async function make(box, stops, calm, onclose, say) {
  const canvas = $("#drive-view"), gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("WebGL2 unavailable");
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Shader failed: " + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join()); return p; };
  const names = p => new Proxy({}, { get: (c, k) => c[k] ??= gl.getUniformLocation(p, k) }), prog = (v, f) => { const p = build(v, f); return { p, u: names(p) }; };
  const data = await loadModel("gt3"), road = layout(stops.length), walls = solids(road), car = newCar(road), m = studio(gl, build, data, 1, 0, OUTDOORS); await document.fonts.load("900 40px Rubik");
  const sky = prog(SKY_VS, SKY_FS), ground = prog(GROUND_VS, GROUND_FS(stops.length)), cube = prog(CUBE_VS, CUBE_FS), sign = prog(SIGN_VS, SIGN_FS), mark = prog(MARK_VS, MARK_FS), spook = prog(GHOST_VS, GHOST_FS);
  const vao = (p, arr, list, stride) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); for (const [name, n, off] of list) { const l = gl.getAttribLocation(p, name); if (l < 0) continue; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, off * 4); } return { v, b }; };
  const skyQuad = vao(sky.p, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [["p", 2, 0]], 2), groundQuad = vao(ground.p, new Float32Array([-1, -1, -1, 1, 1, -1, 1, 1]), [["p", 2, 0]], 2);

  // the road as a picture: distance from the middle, curb stripes, how sharp the bend is
  const B = [-262, -196, 524, 524], R = 1024, tex = new Float32Array(R * R * 4); for (let i = 0; i < R * R; i++) { tex[i * 4] = 40; tex[i * 4 + 1] = 1; }
  { const px = B[2] / R, best = new Float32Array(R * R).fill(1e9), reach = 13, n = Math.round(road.L / 5) * 1; for (let i = 0; i < road.L; i++) for (const f of [0, 0.5]) { const a = road.at(i), b = road.at(i + 1), x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f), cx = (x - B[0]) / px, cz = (z - B[1]) / px, r = Math.ceil(reach / px); for (let v = Math.floor(cz - r); v <= cz + r; v++) for (let u = Math.floor(cx - r); u <= cx + r; u++) { if (u < 0 || v < 0 || u >= R || v >= R) continue; const wx = B[0] + (u + 0.5) * px - x, wz = B[1] + (v + 0.5) * px - z, e = wx * wx + wz * wz, j = v * R + u; if (e >= best[j] || e > reach * reach) continue; best[j] = e; const along = wx * a.tx + wz * a.tz, s = (i + f + along) / road.L * n * TAU; tex[j * 4] = wx * -a.tz + wz * a.tx; tex[j * 4 + 1] = Math.cos(s) * 0.8; tex[j * 4 + 2] = Math.sin(s); tex[j * 4 + 3] = clamp(Math.abs(a.k) * 55); } } }
  const roadTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, roadTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, R, R, 0, gl.RGBA, gl.FLOAT, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // blocks: one shared cube, many buffers of places
  const faces = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s / 2; p[u] = i * s / 2; p[v] = j / 2; n[a] = s; faces.push(...p, ...n); } }
  const cubeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(faces), gl.STATIC_DRAW);
  const heap = max => { const v = gl.createVertexArray(), b = gl.createBuffer(), a = new Float32Array(max * 9); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); for (const [l, o] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); } gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); for (const l of [2, 3, 4]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, (l - 2) * 12); gl.vertexAttribDivisor(l, 1); } return { v, b, a, n: 0, send(n) { this.n = n; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 9); } }; };
  const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), place = (x, y, z, turn, tip, k) => { const c = Math.cos(turn), s = Math.sin(turn), p = Math.cos(tip), q = Math.sin(tip); return new Float32Array([c * k, 0, -s * k, 0, s * q * k, p * k, c * q * k, 0, s * p * k, -q * k, c * p * k, 0, x, y, z, 1]); };

  // trees, tyre walls, arches, the start line and a small crowd
  const set = [], add = (x, y, z, sx, sy, sz, c) => set.push(x, y, z, sx, sy, sz, ...(typeof c === "number" ? rgb(c) : c)), rnd = seeded(5);
  for (const t of road.trees) { const g = [0x2f6b3c, 0x3b7d45, 0x28593a, 0x4b8a48, 0xb9742e, 0xc9922f][t.t > 0.93 ? 5 : t.t > 0.86 ? 4 : Math.floor(t.t * 4.6)], k = t.h / 9; add(t.x, k * 0.9, t.z, 0.6 * k, 1.8 * k, 0.6 * k, 0x5a3d28); for (let i = 0; i < 6; i++) { const w = (4.3 - i * 0.68) * k; add(t.x, (2.1 + i * 1.25) * k, t.z, w, 1.02 * k, w, rgb(g).map(v => v * (0.82 + i * 0.05 + (rnd() - 0.5) * 0.08))); } }
  road.P.forEach((p, i) => { if (Math.abs(p.k) < 0.016 || i % 2) return; const o = -Math.sign(p.k), x = p.x - p.tz * 13.2 * o, z = p.z + p.tx * 13.2 * o; if (road.near(x, z).far < 12.4 || road.stops.some(s => Math.hypot(s.x - x, s.z - z) < 11)) return; for (let y = 0; y < 2; y++) add(x, 0.36 + y * 0.72, z, 1.3, 0.68, 1.3, (Math.floor(i / 8) + y) % 2 ? 0xf2f0ea : 0xd8261c); });
  const tris = [], arch = (i, color, k) => { const p = road.at(i), n = [-p.tz, p.tx]; for (const s of [1, -1]) for (let y = 0; y < 9; y++) add(p.x + n[0] * 9 * s, 0.5 + y, p.z + n[1] * 9 * s, 0.96, 0.96, 0.96, y % 2 ? 0xffffff : color);
    const e = (s, y, t) => [p.x + n[0] * 8.6 * s - p.tx * t, y, p.z + n[1] * 8.6 * s - p.tz * t], v0 = k / (stops.length + 1), v1 = (k + 1) / (stops.length + 1), quad = (a, b, c, d) => tris.push(...a, 0, v1, ...b, 1, v1, ...c, 1, v0, ...a, 0, v1, ...c, 1, v0, ...d, 0, v0); quad(e(-1, 6.6, 0.3), e(1, 6.6, 0.3), e(1, 9.0, 0.3), e(-1, 9.0, 0.3)); quad(e(1, 6.6, -0.3), e(-1, 6.6, -0.3), e(-1, 9.0, -0.3), e(1, 9.0, -0.3)); };
  road.stops.forEach((s, k) => { arch(s.s - 12, parseInt(stops[k].bg.slice(1), 16), k); }); arch(0, 0xff3b2f, stops.length);
  { const p0 = road.at(8), n = [-p0.tz, p0.tx], tone = [0xff3b2f, 0x1f4bff, 0xffc800, 0xffffff, 0x00a35e, 0xff7fb0]; for (let row = 0; row < 6; row++) for (let k = -16; k <= 16; k++) { const a = 14.5 + row * 1.7, x = p0.x + n[0] * -a + p0.tx * k * 1.5, z = p0.z + n[1] * -a + p0.tz * k * 1.5; add(x, 0.4 + row * 0.45, z, 1.75, 0.8 + row * 0.9, 1.75, 0x9aa3b2); if (rnd() < 0.72) { const h = 0.9 + row * 0.9; add(x, h + 0.35, z, 0.55, 0.8, 0.42, tone[Math.floor(rnd() * 6)]); add(x, h + 0.95, z, 0.34, 0.36, 0.34, [0xe8b98f, 0x8d5a3a, 0xf1cfae, 0x5f3b26][Math.floor(rnd() * 4)]); } } }
  const props = heap(set.length / 9); props.a.set(set); props.send(set.length / 9);

  // the signs over the road
  const cv = document.createElement("canvas"), cx = cv.getContext("2d"), rows = stops.length + 1; cv.width = 1024; cv.height = rows * 144; [...stops, { name: "Start", bg: "#ff3b2f", fg: "#ffffff" }].forEach((s, i) => { cx.fillStyle = s.bg; cx.fillRect(0, i * 144, 1024, 144); cx.fillStyle = s.fg; cx.textAlign = "center"; cx.textBaseline = "middle"; let px = 96; do cx.font = `900 ${px -= 4}px Rubik, sans-serif`; while (cx.measureText(s.name).width > 940); cx.fillText(s.name, 512, i * 144 + 76); });
  const pic = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pic); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); { const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  const signs = vao(sign.p, new Float32Array(tris), [["p", 3, 0], ["t", 2, 3]], 5);

  // each project's sculpture is made the first time you come near it
  const stands = road.stops.map((s, k) => ({ ...s, ...stops[k], k, seen: false, ready: null }));
  const raise = t => { const o = SHAPES[t.shape](); o.tick?.(1.4, 0.5, 0, 9, true); let low = 1e9; for (let i = 0; i < o.n; i++) low = Math.min(low, o.P[i * 3 + 1] - o.S[i * 3 + 1] / 2); const k = (t.size ?? 15) / Math.max(o.w, o.h * 1.05), h = heap(o.n); t.o = o; t.h = h; t.put = place(t.x, 0.7 - low * k * Math.cos(t.tip ?? 0) + (t.up ?? 0), t.z, t.face, t.tip ?? 0, k); t.ready = true; fill(t); const b = rgb(parseInt(t.bg.slice(1), 16)); t.base = heap(3); [[0, 0.3, 0, 17, 0.6, 17, ...b.map(v => v * 0.9)], [0, 0.1, 0, 18.4, 0.2, 18.4, 0.93, 0.93, 0.95]].forEach((r, i) => t.base.a.set(r, i * 9)); t.base.send(2); t.stand = place(t.x, 0, t.z, t.face, 0, 1); };
  const fill = t => { const { P, S, C, n } = t.o, a = t.h.a; for (let i = 0, j = 0, q = 0; i < n; i++, j += 3, q += 9) { a[q] = P[j]; a[q + 1] = P[j + 1]; a[q + 2] = P[j + 2]; a[q + 3] = S[j]; a[q + 4] = S[j + 1]; a[q + 5] = S[j + 2]; a[q + 6] = C[j]; a[q + 7] = C[j + 1]; a[q + 8] = C[j + 2]; } t.h.send(n); };

  // loose blocks: tyre smoke, and a burst when you reach a new stop
  const bits = heap(420), pool = Array.from({ length: 420 }, () => ({ life: 0 })); let nextBit = 0;
  const throw_ = (x, y, z, vx, vy, vz, size, life, c, g) => { Object.assign(pool[nextBit], { x, y, z, vx, vy, vz, size, life, full: life, c, g }); nextBit = (nextBit + 1) % pool.length; };
  // black lines where the tyres slide
  const MARKS = 700, skid = new Float32Array(MARKS * 2 * 24), skids = vao(mark.p, skid, [["p", 4, 0]], 4); let nextMark = 0, lastWheel = null;
  const pads = new Float32Array(stands.flatMap(t => [t.x, t.z, 9.6]));

  const parts = m.parts.map(p => { const front = p.name.startsWith("Front"), wheel = !!p.spin; return { p, wheel, front, hub: wheel ? (front ? [1.27, 0.35, 0] : [-1.187, 0.367, 0]) : [0, 0, 0], side: Math.sign(p.off[2]) * 0.8, held: !!p.steer && front }; });

  // parts that move together and sit next to each other in the file are drawn in one go. hidden ones are skipped
  const batch = skip => { const out = []; parts.forEach((q, i) => { if (q.p.hid || skip?.test(q.p.name) || !q.p.nf) return; const b = out.at(-1), a = b && parts[b.i]; if (b && b.f + b.n === q.p.f0 && a.wheel === q.wheel && a.held === q.held && a.p.name !== "DRS flap" && q.p.name !== "DRS flap" && (!(q.wheel || q.held) || (a.front === q.front && a.side === q.side))) b.n += q.p.nf; else out.push({ i, f: q.p.f0, n: q.p.nf }); }); return out; };
  const whole = batch(), hood = batch(/^(Windshield|Rear-view|Roof panel|Steering|Dash|Instrument|Airbag|Shift paddles|Left wiper|Right wiper|Center screen)/), husk = m.runs(p => p.stage < 5 && !p.hid, true);   // the ghost only needs the outside

  /* controls */
  const keys = new Set(), touch = { go: 0, turn: 0, hand: false }, KEY = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "hand" };
  let running = false, raf = 0, prev = 0, time = 0, auto = null, viewKind = 0, sound = null, loud = false, near = null, moved = false, paint = [0.83, 0.85, 0.87], trim = [0.72, 0.04, 0.08], show = [...paint], scale = Math.min(devicePixelRatio || 1, 1.6), slow = 0, lap = null, best = +(localStorage.getItem("gt3-lap") || 0), lastI = car.i, passed = 0, cam = { x: 0, y: 3, z: 0, h: car.h, fov: 0.95 }, shown = "", gear = 1, W = 1, H = 1, spare = 0, finished = false, orbit = 0;
  // racing: against a friend's link if there is one, then the house ghost, then your own best lap once that is quicker
  const house = decode(HOUSE.code, road.L), mine = () => decode(localStorage.getItem("gt3-race") || "", road.L); let duel = null, dared = null, shade = 0, haunt = null, fresh = false;
  const rival = () => { const own = mine(); if (dared) return { lap: dared, name: "the challenger" }; return own && own.time < house.time ? { lap: own, name: "your best lap" } : { lap: house, name: HOUSE.name }; };
  function line() { const { lap, name } = rival(), p = road.at(-GRID); auto = null; moved = true; steerButton(); Object.assign(car, newCar(road), { x: p.x - p.tz * 1.9, z: p.z + p.tx * 1.9 }); lastI = car.i; lastWheel = null; spare = 0; cam.snap = true; keys.clear(); duel = { run: race(road, lap), name, over: null }; $("#drive-note").textContent = ""; $("#drive-race").textContent = "Stop racing"; canvas.focus({ preventScroll: true }); }
  function quit() { duel = null; haunt = null; $("#drive-go").textContent = ""; $("#drive-note").textContent = ""; $("#drive-race").textContent = "Race the ghost"; lap = null; lastI = car.i; }
  function flag() { const { run, name } = duel, t = run.t, by = run.lap.time - t; let kept = false; if (!run.cut) { const own = mine(); if (!own || t < own.time) { kept = true; try { localStorage.setItem("gt3-race", encode(run.result)); } catch { /* private window */ } } } duel.over = { t, by, cut: run.cut, code: run.cut ? "" : encode(run.result), kept }; if (dared && by > 0 && !run.cut) { dared = null; } $("#drive-note").textContent = ""; }
  const input = () => { if (duel && duel.run.t < 0) return { go: 0, turn: 0, hand: true }; const h = auto !== null ? null : { go: (keys.has("up") ? 1 : 0) - (keys.has("down") ? 1 : 0) || touch.go, turn: (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0) || touch.turn, hand: keys.has("hand") || touch.hand }; if (h) return h; const c = chauffeur(car, road, stands[auto].s); if (c.done) { auto = null; steerButton(); } return c; };
  const steerButton = () => { const left = stands.filter(t => !t.seen).length; $("#drive-next").textContent = auto !== null ? "I’ll drive" : left ? "Drive me to the next stop" : "Drive me around"; };
  const nextStop = () => { if (duel) quit(); let pick = -1, gap = Infinity; const any = stands.every(t => t.seen); stands.forEach((t, i) => { if (t.seen && !any) return; const g = ((t.s - car.i) % road.L + road.L) % road.L; if (g > 9 && g < gap) { gap = g; pick = i; } }); if (pick < 0) pick = stands.findIndex(t => !t.seen); auto = pick; moved = true; steerButton(); };
  const reset = () => { if (duel && duel.run.t < 0) return; const p = road.at(car.i); Object.assign(car, { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, yaw: 0, steer: 0 }); };
  const down = e => { if (!box.open) return; const on = e.type === "keydown", k = KEY[e.code]; const button = e.target.closest?.("button,a"); if (k === "hand" && button) return; if (k) { e.preventDefault(); if (on) { keys.add(k); if (auto !== null) { auto = null; steerButton(); } moved = true; } else keys.delete(k); return; } if (on && !e.repeat && !e.metaKey && !e.ctrlKey) { if (e.code === "KeyC") view(); if (e.code === "KeyR") reset(); if (e.code === "KeyG") $("#drive-race").click(); if (e.code === "KeyN") $("#drive-next").click(); if (e.code === "KeyM") $("#drive-sound").click(); } };
  addEventListener("keydown", down); addEventListener("keyup", down); addEventListener("blur", () => keys.clear());
  const VIEWS = ["Behind the car", "Close up", "From the hood", "From the front"], view = () => { viewKind = (viewKind + 1) % VIEWS.length; cam.snap = true; $("#drive-cam").setAttribute("aria-label", "Change view. Now: " + VIEWS[viewKind].toLowerCase()); };
  $("#drive-cam").addEventListener("click", view); $("#drive-next").addEventListener("click", () => { if (auto !== null) { auto = null; steerButton(); } else nextStop(); }); $("#drive-reset").addEventListener("click", reset);
  $("#drive-race").addEventListener("click", () => duel ? quit() : line());
  $("#drive-sound").addEventListener("click", e => { loud = !loud; if (loud) { try { sound ??= motor(); sound.wake(); } catch { loud = false; } } e.currentTarget.textContent = loud ? "Sound: on" : "Sound: off"; e.currentTarget.setAttribute("aria-pressed", loud); });
  box.querySelectorAll("[data-hold]").forEach(b => { const [k, v] = b.dataset.hold.split(":"), val = k === "hand" ? true : +v, off = k === "hand" ? false : 0; b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touch[k] = val; b.classList.add("held"); moved = true; if (auto !== null) { auto = null; steerButton(); } }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, () => { if (touch[k] === val) touch[k] = off; b.classList.remove("held"); }); b.addEventListener("contextmenu", e => e.preventDefault()); });
  box.addEventListener("close", () => { if (duel) quit(); dared = null; running = false; cancelAnimationFrame(raf); raf = 0; keys.clear(); Object.assign(touch, { go: 0, turn: 0, hand: false }); sound?.set(900, 0, 0, false); const go = box.returnValue; box.returnValue = ""; onclose?.(go); });
  // after a mouse click the keys belong to the car again
  box.addEventListener("click", e => { if (e.detail && e.target.closest(".d-top button")) canvas.focus({ preventScroll: true }); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { keys.clear(); sound?.set(900, 0, 0, false); } });

  /* what you see around the edges */
  const map = $("#drive-map"), mx = map.getContext("2d"), toMap = (x, z) => [(x + 205) / 420 * 200, (z + 140) / 380 * 181];
  const drawMap = () => { const d = map.width / 200; mx.setTransform(d, 0, 0, d, 0, 0); mx.clearRect(0, 0, 200, 181); mx.lineJoin = "round"; for (const [w, c] of [[9, "#0b0d14"], [5, "#ffffff"]]) { mx.lineWidth = w; mx.strokeStyle = c; mx.beginPath(); for (let i = 0; i <= road.L; i += 6) mx.lineTo(...toMap(road.at(i).x, road.at(i).z)); mx.closePath(); mx.stroke(); } for (const t of stands) { mx.beginPath(); mx.arc(...toMap(road.at(t.s).x, road.at(t.s).z), 5.5, 0, 7); mx.fillStyle = t.seen ? "#35d399" : "#0b0d14"; mx.fill(); mx.lineWidth = 2; mx.strokeStyle = "#fff"; mx.stroke(); } if (haunt) { mx.beginPath(); mx.arc(...toMap(haunt.x, haunt.z), 5.5, 0, 7); mx.fillStyle = "#7cc6ff"; mx.fill(); mx.lineWidth = 2; mx.strokeStyle = "#0b0d14"; mx.stroke(); } mx.beginPath(); mx.arc(...toMap(car.x, car.z), 6.5, 0, 7); mx.fillStyle = "#ff3b2f"; mx.fill(); mx.lineWidth = 2.5; mx.strokeStyle = "#fff"; mx.stroke(); };
  const clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const card = (key, make) => { if (shown === key) return; shown = key; const c = $("#drive-card"); c.replaceChildren(...make()); }, el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
  const clock2 = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
  async function dare(code, note) { const url = `${location.origin}${location.pathname}#race=${code}`; if (matchMedia("(hover:none)").matches && navigator.share) { try { await navigator.share({ title: "Beat my lap", text: "Race my ghost around Bryant’s track.", url }); return; } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(url); note.textContent = "Link copied. Send it to someone, and they’ll race this lap."; } catch { const i = el("input"); i.value = url; i.readOnly = true; i.setAttribute("aria-label", "Link to this lap"); note.replaceChildren("Copy this link:", i); i.select(); } }
  const link = (text, url, go) => { const e = el(url ? "a" : "button", "btn", text); if (url) { e.href = url; e.target = "_blank"; e.rel = "noopener"; } else { e.type = "button"; e.addEventListener("click", () => box.close(go)); } return e; };
  function talk() {
    const t = near, done = stands.filter(s => s.seen).length; $("#drive-count").textContent = `${done} of ${stands.length} stops`;
    const press = (text, f, cls = "btn") => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", f); return b; };
    if (duel?.over) { const o = duel.over, w = Math.abs(o.by).toFixed(1), who = duel.name; return card("r" + o.t, () => { const b = el("div", "btns"), note = el("p", "fine"); b.append(press("Race again", line, "btn go")); if (o.code) b.append(press("Challenge a friend", () => dare(o.code, note))); b.append(press("Just drive", quit)); return [el("h2", "", o.cut ? "That one doesn’t count" : o.by > 0 ? `You beat ${who}` : "The ghost got you"), el("p", "", o.cut ? "Part of the track was skipped. Stay near the road and go again." : `${clock2(o.t)}, ${w} seconds ${o.by > 0 ? "faster" : "slower"} than ${who}.${o.kept ? " It’s your best so far." : ""}`), b, note]; }); }
    if (duel) return card("", () => []);
    if (dared && fresh) return card("dare", () => { const b = el("div", "btns"); b.append(press("Start the race", () => { fresh = false; line(); }, "btn go"), press("Look around first", () => { fresh = false; })); return [el("h2", "", `Beat ${clock2(dared.time)}`), el("p", "", "Somebody sent you their lap. Their ghost will race you around the track. Hold the gas and steer, the car slows for bends by itself."), b]; });
    if (t) card("s" + t.k, () => { const b = el("div", "btns"); b.append(link("Read more", null, t.id)); if (t.link) b.append(link(t.linkText, t.link)); return [el("h2", "", t.name), el("p", "", t.about), b]; });
    else if (finished) card("end", () => { const b = el("div", "btns"); b.append(link("Get in touch", null, "contact"), link("Back to the site", null, "")); return [el("h2", "", "You’ve seen it all"), el("p", "", `All ${stands.length} stops. Keep driving if you like, the lap clock is still running.`), b]; });
    else if (!moved) card("hi", () => { const k = el("p", "mouse", "Arrow keys or WASD to drive, Space for the handbrake. Each arch is something I built."), h = el("p", "touch", "Hold Gas and steer with the arrows. Each arch is something I built."); const b = el("div", "btns"); b.append(press("Race the ghost", line, "btn go")); return [el("h2", "", "It’s your turn to drive"), k, h, b]; });
    else card("", () => []);
  }

  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0; const gap = Math.min(0.1, (now - prev) / 1000 || 0.016); prev = now; tick(gap); draw();
    if (gap > 0.03 && gap < 0.1) { if (++slow > 24 && scale > 0.6) { slow = 0; scale = Math.max(0.6, scale - 0.25); size(); } } else slow = Math.max(0, slow - 0.5);
  }
  function tick(gap) {
    time += gap; spare += gap; const cmd = input(); while (spare > 0) { const h = Math.min(spare, 1 / 100); if (!duel || duel.run.t >= 0) step(car, cmd, road, walls, h); if (duel && !duel.over) { duel.run.step(car, h); if (duel.run.done) flag(); } spare -= h; if (spare < 1e-5) spare = 0; }
    for (let k = 0; k < 3; k++) show[k] += (paint[k] - show[k]) * Math.min(1, gap * 5);
    // the race: countdown, the gap to the ghost, and where the ghost is now
    if (duel) { const { run, name, over } = duel, t = run.t; $("#drive-go").textContent = t < 0 ? String(Math.ceil(-t)) : t < 0.9 ? "Go!" : ""; const g = where(run.lap, road, Math.max(0, Math.min(t, run.lap.time))); let dh = g.h - (haunt?.h ?? g.h); dh -= Math.round(dh / TAU) * TAU; haunt = { ...g, h: (haunt?.h ?? g.h) + dh * Math.min(1, gap * 14) }; const far = Math.hypot(haunt.x - car.x, haunt.z - car.z), to = (over || t > run.lap.time ? 0 : 1) * (0.25 + 0.75 * clamp((far - 1.5) / 5)); shade += (to - shade) * Math.min(1, gap * 5); if (t > 1.5 && !over) { const d = t - timeAt(run.lap, run.s); $("#drive-note").textContent = Math.abs(d) < 0.05 ? "Level" : `${Math.abs(d).toFixed(1)}s ${d > 0 ? "behind" : "ahead"}`; } $("#drive-note").dataset.lead = t > 1.5 && t < timeAt(run.lap, run.s) ? "yes" : "no"; if (over) lap = null; }
    // laps
    let move = car.i - lastI; if (move > road.L / 2) move -= road.L; if (move < -road.L / 2) move += road.L; passed += move; if (lap !== null) lap += gap; if (!duel && move > 0 && move < 60 && car.i < 40 && lastI > road.L - 40) { if (lap !== null && passed > road.L * 0.92 && lap > 15) { const rec = !best || lap < best; if (rec) { best = lap; try { localStorage.setItem("gt3-lap", lap.toFixed(2)); } catch { /* private window */ } } $("#drive-note").textContent = rec ? `New best lap: ${clock(lap)}` : `Lap: ${clock(lap)}`; } lap = 0; passed = 0; } lastI = car.i;
    // stops
    near = null; for (const t of stands) { let g = car.i - t.s; g -= Math.round(g / road.L) * road.L; const d = Math.hypot(t.x - car.x, t.z - car.z); if (g > -30 && g < 16 && d < 46) near = t; if (Math.abs(g) < 9 && Math.abs(car.d) < 14 && !t.seen) { t.seen = true; const c = rgb(parseInt(t.bg.slice(1), 16)), r = seeded(t.k + 3); if (!calm) for (let i = 0; i < 90; i++) { const a = r() * TAU, v = 2 + r() * 8; throw_(t.x, 5 + r() * 4, t.z, Math.cos(a) * v, 9 + r() * 10, Math.sin(a) * v, 0.35 + r() * 0.5, 2.2 + r(), [c, [1, 1, 1], rgb(0xffc800)][i % 3], 15); } finished = stands.every(s => s.seen); steerButton(); } }
    talk();
    // smoke and tyre marks
    const sliding = Math.abs(car.v) > 7 && car.slip > 3.2, C = Math.cos(car.h), S = Math.sin(car.h), wheels = [1, -1].map(s => [car.x - C * 1.19 - S * 0.78 * s, car.z - S * 1.19 + C * 0.78 * s]);
    if (sliding && !car.grass) { if (lastWheel) wheels.forEach(([x, z], k) => { const [a, b] = lastWheel[k], dx = x - a, dz = z - b, l = Math.hypot(dx, dz); if (l < 0.05 || l > 6) return; const nx = -dz / l * 0.15, nz = dx / l * 0.15, al = clamp((car.slip - 3) / 5) * 0.55, v = (px, pz) => [px, 0.012, pz, al]; const q = [v(a + nx, b + nz), v(a - nx, b - nz), v(x + nx, z + nz), v(x + nx, z + nz), v(a - nx, b - nz), v(x - nx, z - nz)].flat(); skid.set(q, nextMark * 24); gl.bindBuffer(gl.ARRAY_BUFFER, skids.b); gl.bufferSubData(gl.ARRAY_BUFFER, nextMark * 96, skid, nextMark * 24, 24); nextMark = (nextMark + 1) % (MARKS * 2); }); lastWheel = wheels; } else lastWheel = null;
    if (!calm && ((sliding && car.slip > 4) || (car.grass && Math.abs(car.v) > 9))) for (const [x, z] of wheels) if (Math.random() < gap * 34) throw_(x, 0.3, z, car.vx * 0.25 + (Math.random() - 0.5) * 2, 0.9 + Math.random(), car.vz * 0.25 + (Math.random() - 0.5) * 2, car.grass ? 0.16 : 0.34, 0.8 + Math.random() * 0.5, car.grass ? [0.36, 0.33, 0.16] : [0.86, 0.86, 0.9], car.grass ? 9 : -0.6);
    let n = 0; for (const b of pool) { if (b.life <= 0) continue; b.life -= gap; b.vy -= b.g * gap; b.x += b.vx * gap; b.y += b.vy * gap; b.z += b.vz * gap; if (b.y < b.size / 2 && b.g > 0) { b.y = b.size / 2; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; } if (b.life <= 0) continue; const s = b.size * (b.g < 0 ? 1.5 - b.life / b.full : Math.min(1, b.life * 2.5)); bits.a.set([b.x, b.y, b.z, s, s, s, ...b.c], n++ * 9); } if (n || bits.n) bits.send(n);
    const v = Math.abs(car.v), tops = [0, 13, 21, 30, 39, 49, 62, 80]; while (gear < 7 && v > tops[gear] * 0.98) gear++; while (gear > 1 && v < tops[gear - 1] * 0.80) gear--; const rpm = clamp(1000 + v / tops[gear] * 7900, 1000, 9000); sound?.set(rpm + (v < 2 ? car.gas * 2500 : 0), car.gas, sliding ? clamp(car.slip / 9) : 0, loud && running);
    $("#drive-speed").textContent = Math.round(v * 2.237); $("#drive-gear").textContent = car.v < -0.5 ? "R" : gear; $("#drive-lap").textContent = duel ? `Race ${clock(Math.max(0, duel.run.t))}` : lap === null ? "" : `Lap ${clock(lap)}`; $("#drive-best").textContent = duel ? `Ghost ${clock(duel.run.lap.time)}` : best ? `Best ${clock(best)}` : ""; drawMap();
    // the camera trails behind, swings wide in a slide and circles the car when it is parked
    const parked = v < 0.4 && !car.gas; orbit = calm ? 0 : parked && moved && near ? orbit + gap * 0.16 : orbit * Math.exp(-gap * 3); if (orbit > Math.PI) orbit -= TAU; const kind = viewKind, lag = 1 - Math.exp(-gap * (cam.snap ? 999 : 5.2)); let dh = car.h - cam.h; dh -= Math.round(dh / TAU) * TAU; cam.h += dh * lag; cam.snap = false; const h = cam.h + orbit, bump = calm ? 0 : car.hit * 0.25 * Math.sin(time * 60), quick = calm ? 0 : clamp(v / 60);
    const spec = [[-6.3 - quick * 0.9, 2.05, 0, 1.0], [-4.3, 1.15, 0, 0.72], [0.78, 1.12, 0, 1.0], [5.6, 1.25, 1.7, 0.7]][kind], tight = kind === 2 ? car.h : h; const cc = Math.cos(tight), ss = Math.sin(tight); let ex = car.x + cc * spec[0] - ss * spec[2], ez = car.z + ss * spec[0] + cc * spec[2]; cam.eye = [ex, spec[1] + bump, ez]; const ahead = kind === 2 ? 20 : kind === 3 ? 0 : 2.6 * (1 - Math.min(1, Math.abs(orbit))); cam.look = [car.x + cc * ahead, kind === 2 ? 0.9 : spec[3], car.z + ss * ahead]; cam.fov += ((kind === 1 ? 0.72 : 0.86) + quick * 0.26 - cam.fov) * Math.min(1, gap * 3);
  }
  function size() { const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); }
  new ResizeObserver(() => { if (box.open) { size(); draw(); } }).observe(canvas);

  function draw() {
    if (!cam.eye) return; const asp = W / H, L = lens(cam.eye, cam.look, asp < 0.8 ? cam.fov * 1.32 : cam.fov, asp), vp = L.vp, eye = cam.eye; gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(ground.p); gl.bindVertexArray(groundQuad.v); gl.uniformMatrix4fv(ground.u.vp, false, vp); gl.uniform3f(ground.u.eye, ...eye); gl.uniform4f(ground.u.box, ...B); gl.uniform3fv(ground.u.pads, pads); const p0 = road.at(0); gl.uniform4f(ground.u.line, p0.x, p0.z, p0.tx, p0.tz); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, roadTex); gl.uniform1i(ground.u.road, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.CULL_FACE); gl.useProgram(cube.p); gl.uniformMatrix4fv(cube.u.vp, false, vp); gl.uniform3f(cube.u.eye, ...eye); gl.uniform1f(cube.u.glow, 0); const blocks = (h, put) => { if (!h.n) return; gl.uniformMatrix4fv(cube.u.put, false, put); gl.bindVertexArray(h.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, h.n); }; blocks(props, I); blocks(bits, I);
    // only the sculptures you can see, and only the closest one keeps moving
    let made = 0; const seenNow = stands.map(t => { const dx = t.x - eye[0], dz = t.z - eye[2], d = Math.hypot(dx, dz); return { t, d, on: d < 24 || (d < 210 && -(dx * L.f[0] + dz * L.f[2]) / d > 0.35) }; }).filter(s => s.on).sort((a, b) => a.d - b.d);
    seenNow.forEach(({ t, d }, i) => { if (!t.ready) { if (made++ || d > 170) return; raise(t); gl.useProgram(cube.p); } if (!i && d < 60 && !calm && t.o.tick) { t.o.tick(time, 0.5, 0.016, 9, false); fill(t); } gl.uniform1f(cube.u.glow, 0.06); blocks(t.base, t.stand); blocks(t.h, t.put); });
    gl.useProgram(sign.p); gl.bindVertexArray(signs.v); gl.uniformMatrix4fv(sign.u.vp, false, vp); gl.uniform3f(sign.u.eye, ...eye); gl.bindTexture(gl.TEXTURE_2D, pic); gl.uniform1i(sign.u.pic, 0); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, tris.length / 5); gl.useProgram(sky.p); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(skyQuad.v); gl.uniform3f(sky.u.r, ...L.r); gl.uniform3f(sky.u.u, ...L.u); gl.uniform3f(sky.u.f, ...L.f); gl.uniform2f(sky.u.k, ...L.k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(mark.p); gl.bindVertexArray(skids.v); gl.uniformMatrix4fv(mark.u.vp, false, vp); gl.drawArrays(gl.TRIANGLES, 0, MARKS * 12); gl.depthMask(true); gl.disable(gl.BLEND);
    // the car stays at the centre of its own small world, so the whole model keeps its full detail
    const c = Math.cos(car.h), s = Math.sin(car.h), hum = calm ? 0 : Math.sin(time * 71) * 0.0012, body = (roll, pitch, y) => { const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), M = new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, car.x, y, car.z, 1]), T = new Float32Array([cp, sp, 0, 0, -sp * cr, cp * cr, sr, 0, sp * sr, -cp * sr, cr, 0, 0, 0, 0, 1]); return mul(vp, mul(M, T)); };
    // the ghost is drawn first, so your own car always sits in front of it when you overlap
    if (duel && haunt && shade > 0.02 && Math.hypot(haunt.x - eye[0], haunt.z - eye[2]) < 260) {
      const gc = Math.cos(haunt.h), gs = Math.sin(haunt.h), M = new Float32Array([gc, 0, gs, 0, 0, 1, 0, 0, -gs, 0, gc, 0, haunt.x, 0.02, haunt.z, 1]), x = eye[0] - haunt.x, z = eye[2] - haunt.z; gl.useProgram(spook.p); m.bare(); gl.uniformMatrix4fv(spook.u.vp, false, mul(vp, M)); gl.uniform3f(spook.u.eye, x * gc + z * gs, eye[1], -x * gs + z * gc); gl.uniform3f(spook.u.lo, ...m.info.lo); gl.uniform1f(spook.u.span, m.info.span); gl.uniform1f(spook.u.a, shade);
      const shell = () => husk.forEach(([f, n]) => m.range(f, n));
      gl.colorMask(false, false, false, false); shell(); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.depthFunc(gl.EQUAL); shell(); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    }
    const still = body(0, 0, 0.015), lean = body(car.roll, car.pitch, 0.015 + hum), ex = eye[0] - car.x, ez = eye[2] - car.z, u = m.u;
    m.begin({ vp: still, shift: [0, 0], eye: [ex * c + ez * s, eye[1], -ex * s + ez * c], show: 1, shadow: 1.38, paint: show, accent: trim, lit: 1 }); gl.uniform1f(u.hdg, car.h); gl.uniform1f(u.brake, car.brake > 0 || (auto === null && keys.has("hand")) ? 1 : 0);
    const flap = car.gas > 0.5 && Math.abs(car.yaw) < 0.12 && car.v > 25, put = i => { const q = parts[i]; gl.uniformMatrix4fv(u.vp, false, q.wheel || q.held ? still : lean); gl.uniform3f(u.hub, ...(q.held ? [1.27, 0, 0] : q.hub)); gl.uniform3f(u.off, 0, flap && q.p.name === "DRS flap" ? -0.018 : 0, 0); gl.uniform1f(u.turn, q.wheel ? car.spin : 0); gl.uniform2f(u.steer, q.front && (q.wheel || q.held) ? car.steer * 0.9 : 0, q.side || 0); };
    const skip = viewKind === 2; (skip ? hood : whole).forEach(b => { put(b.i); m.range(b.f, b.n); }); if (!skip) m.glass((p, i) => put(i)); gl.uniform2f(u.steer, 0, 0); m.end();
  }

  canvas.addEventListener("webglcontextlost", () => { say("The 3D view stopped. Close this and open it again."); running = false; });
  say("");
  return {
    car, road, stands, tick, draw, view, nextStop, line, get duel() { return duel; }, get haunt() { return haunt; }, get cam() { return cam; }, set auto(v) { auto = v; }, get auto() { return auto; }, keys, input,
    start(p, challenge, t) { if (t) trim = [...t]; dared = challenge ? decode(challenge, road.L) : null; fresh = !!dared; paint = [...p]; show = [...p]; running = true; size(); steerButton(); prev = performance.now(); cam.snap = true; say(""); map.width = map.height = 0; const d = Math.min(2, devicePixelRatio || 1); map.width = 200 * d; map.height = 181 * d; if (!raf) raf = requestAnimationFrame(frame); $("#drive-view").focus({ preventScroll: true }); }, pause() { running = false; cancelAnimationFrame(raf); raf = 0; },
  };
}
