// Detailed models: unpacking, and a virtual photo studio that lights them. Shared by the car and the keyboard.
import { MeshoptDecoder } from "./meshopt_decoder.mjs";

export async function readModel(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("Model: " + r.status);
  const raw = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); await MeshoptDecoder.ready;
  const n = new DataView(raw).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), at = 4 + n, verts = new Uint8Array(info.verts * 16), index = new Uint8Array(info.tris * 12);
  MeshoptDecoder.decodeVertexBuffer(verts, info.verts, 16, new Uint8Array(raw, at, info.vb)); MeshoptDecoder.decodeIndexBuffer(index, info.tris * 3, 4, new Uint8Array(raw, at + info.vb, info.ib));
  return { info, verts, index };
}
export const loadModel = name => new Promise((done, fail) => {
  const url = new URL(`../assets/${name}.bin`, import.meta.url).href, here = () => readModel(url).then(done, fail);
  try { const w = new Worker(new URL("./model-worker.js", import.meta.url), { type: "module" }); w.onmessage = e => { w.terminate(); e.data.info ? done(e.data) : here(); }; w.onerror = e => { e.preventDefault(); w.terminate(); here(); }; w.postMessage(url); } catch { here(); }
});

// colour, roughness | metal, clear coat, kind, glow
const LOOK = {
  paint: [0xffffff, 0.42, 0.25, 1, 1], carbonpaint: [0x0d0e10, 0.45, 0, 0.55, 2], gloss: [0x08090b, 0.22, 0, 1, 0], black: [0x0b0c0e, 0.55, 0, 0.12, 0], rubber: [0x111214, 0.8, 0, 0.05, 0], carbon: [0x101114, 0.34, 0, 0.9, 2], metal: [0xc6c9ce, 0.30, 1, 0, 0], chrome: [0xe4e7ec, 0.06, 1, 0, 0],
  disc: [0x74767b, 0.36, 0.9, 0, 0], yellow: [0xf0b400, 0.34, 0, 0.9, 0], redcover: [0xb5140f, 0.38, 0, 0.8, 0], alu: [0x9a9fa8, 0.42, 0.85, 0, 0], bronze: [0xa8825c, 0.3, 1, 0, 0], ink: [0x14256b, 0.5, 0, 0.2, 0], tan: [0x74380f, 0.62, 0, 0.1, 0], cloth: [0x17181b, 0.85, 0, 0.04, 0], thread: [0xd9cdbb, 0.7, 0, 0, 0], poly: [0x1c1f25, 0.5, 0, 0.2, 0], rad: [0x23252a, 0.45, 0.6, 0, 0],
  bowl: [0x9298a2, 0.26, 0.75, 0.25, 0], dial: [0x0a0b10, 0.2, 0, 0.8, 0], screenblue: [0x12305c, 0.15, 0, 1, 0, 0.35], plate: [0xe9ebef, 0.4, 0, 0.4, 0], mesh: [0x5a5f69, 0.4, 0.6, 0.2, 4], lamp: [0xf3f7ff, 0.2, 0, 0.4, 5], red: [0xa80c0c, 0.2, 0, 0.45, 6], glass: [0x0c1012, 0.03, 0, 1, 3, 0.16], clear: [0x20242a, 0.03, 0, 1, 3, 0.07], lens: [0xc3ccd6, 0.05, 0, 1, 3, 0.3], keywhite: [0xf3f1ea, 0.5, 0, 0.22, 0], keygrey: [0x99a0ac, 0.5, 0, 0.22, 0], keyblue: [0x1f4bff, 0.45, 0, 0.3, 0], keyred: [0xff3b2f, 0.45, 0, 0.3, 0], keyink: [0x14161f, 0.6, 0, 0, 0], keylight: [0xffffff, 0.6, 0, 0, 0], casemetal: [0x23262e, 0.34, 0.75, 0.25, 0], led: [0x1f4bff, 0.4, 0, 0, 7], screen: [0x05070c, 0.1, 0, 0.5, 8], accent: [0xffffff, 0.34, 0.35, 1, 1.25], satin: [0x17181b, 0.5, 0, 0.22, 0], suede: [0x15161a, 0.92, 0, 0.02, 0], redcloth: [0xa3121a, 0.8, 0, 0.04, 0], redbelt: [0xb5141d, 0.7, 0, 0.05, 0], redlamp: [0xff1208, 0.2, 0, 0.45, 6], plateblue: [0x0b3fae, 0.4, 0, 0.4, 0], tint: [0x050608, 0.03, 0, 1, 3, 0.6],
  shadow: [0, 1, 0, 0, 9],
};
export const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

const ROOM = `// the studio: one long light box overhead, a lower one down each side, a pale floor
vec3 studio(vec3 d,float r){ float s=.045+r*1.15, y=d.y, e=mix(.46,.05,smoothstep(-.02,.42+r,y)); e=mix(e,mix(.38,.17,smoothstep(0.,-1.,y)),smoothstep(.02+r*.5,-.02-r*.5,y)); vec3 c=vec3(e);
  if(y>.02){ vec2 q=d.xz/y; float k=smoothstep(.02,.2,y)/(1.+r*2.2); c+=vec3(4.1,4.2,4.4)*k*(pane(q,vec2(-.1,0.),vec2(2.3,.30),s)+.42*pane(q,vec2(0.,1.35),vec2(2.6,.16),s)+.42*pane(q,vec2(0.,-1.35),vec2(2.6,.16),s)); }
  float z=abs(d.z); if(z>.03){ vec2 q=vec2(d.x,y)/z; c+=vec3(2.3,2.35,2.45)*smoothstep(.03,.25,z)/(1.+r*1.8)*pane(q,vec2(-.1,.34),vec2(1.5,.085),s*.7); }
  float x=abs(d.x); if(x>.05){ vec2 q=vec2(d.z,y)/x; c+=vec3(2.2,2.25,2.35)*smoothstep(.05,.3,x)/(1.+r*1.8)*pane(q,vec2(0.,.42),vec2(.62,.11),s*.8); }
  return c; }
vec3 light(vec3 N){ return vec3(mix(.16,.62,N.y*.5+.5)+.38*max(dot(N,normalize(vec3(.25,.9,.35))),0.)+.12*abs(N.z)); }`;
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in uvec2 id; layout(location=2) in vec2 oct; layout(location=3) in vec2 shade;
uniform mat4 vp; uniform vec2 shift; uniform vec3 off, hub, lo; uniform float turn, scale, lift, span, solo; uniform vec2 steer; out vec3 o, w, nn; out float ao; flat out uint m;
void main(){ vec3 q=lo+p*span, n=vec3(oct,1.-abs(oct.x)-abs(oct.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  float s=sin(turn), k=cos(turn); mat3 r=mat3(k,s,0.,-s,k,0.,0.,0.,1.); mat3 y=mat3(cos(steer.x),0.,sin(steer.x),0.,1.,0.,-sin(steer.x),0.,cos(steer.x)); vec3 pin=vec3(0.,0.,steer.y); o=q; nn=y*(r*normalize(n)); m=id.x; ao=mix(shade.x,shade.y,solo); w=(y*(r*(q-hub)-pin)+pin+hub+off-vec3(0.,lift,0.))*scale; gl_Position=vp*vec4(w,1.); gl_Position.xy+=shift*gl_Position.w; }`;
const FS = (n, room) => `#version 300 es
precision highp float; in vec3 o, w, nn; in float ao; flat in uint m; uniform vec4 A[${n}], B[${n}]; uniform vec3 paint, accent, eye; uniform float show, lit, up, brake; uniform vec4 glow, pane_; uniform sampler2D ink; out vec4 f;
float hash(vec3 v){ v=fract(v*.3183099+.1); v*=17.; return fract(v.x*v.y*v.z*(v.x+v.y+v.z)); }
float pane(vec2 p,vec2 c,vec2 h,float s){ vec2 d=abs(p-c)-h; return smoothstep(s,-s,d.x)*smoothstep(s,-s,d.y); }
${room}
vec3 tone(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
void main(){
  vec4 a=A[m], b=B[m]; float kind=b.z; if(kind>8.5){ f=vec4(0.,0.,0.,ao*.72*show); return; }
  if(hash(floor(o*20.))>show*1.02) discard;
  vec3 V=normalize(eye-w), N=normalize(nn), c=a.rgb; float rough=a.a, metal=b.x, coat=b.y, open=ao, bend=min(.5,length(fwidth(N))*.55); rough=min(1.,rough+bend); bool back=!gl_FrontFacing&&kind!=3.;
  if(kind>.5&&kind<1.5){ c=kind>1.1?accent:paint; open=.28+.72*ao; }
  if(back){ N=-N; c=vec3(.012); rough=.7; metal=0.; coat=0.; kind=0.; open=.5+.3*ao; } else if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
  float nv=max(dot(N,V),.001), sp=clamp(pow(nv+open,exp2(-5.*rough-1.))-1.+open,0.,1.); vec3 R=reflect(-V,N);
  if(kind>1.5&&kind<2.5){ // woven carbon under lacquer
    vec3 q=abs(N); vec2 g=(q.y>.62?o.xz:q.x>.62?o.zy:o.xy)*115.; vec2 i=floor(g); float t=mod(i.x+i.y,4.)<2.?1.:0.; float fade=clamp(1.6-length(fwidth(g))*1.4,0.,1.); vec3 T=q.y>.62?(t>.5?vec3(1.,0.,0.):vec3(0.,0.,1.)):(t>.5?vec3(1.,0.,0.):vec3(0.,1.,0.)); float an=dot(normalize(V+vec3(.3,.8,.2)),T); c*=1.+fade*(1.6*(1.-an*an)-.6)*1.6; }
  if(kind>3.5&&kind<4.5){ vec2 g=(abs(N.y)>.6?o.xz:o.zy)*72.; vec2 s=vec2(1.,1.732), h=s*.5, p1=mod(g,s)-h, p2=mod(g-h,s)-h, p=dot(p1,p1)<dot(p2,p2)?p1:p2; p=abs(p); float e=max(p.x,dot(p,vec2(.5,.866))), aa=clamp(length(fwidth(g)),0.02,1.); float wire=mix(smoothstep(.36-aa*.5,.36+aa*.5,e),.35,smoothstep(.5,1.,aa)); c=mix(vec3(.002),c,wire); coat*=wire; metal*=wire; rough=mix(.9,rough,wire); }
  vec3 irr=light(N)*mix(.03,1.,open*sqrt(open));
  float fr=pow(1.-nv,5.); vec3 F0=mix(vec3(.04),c,metal), Fb=F0+(max(vec3(1.-rough),F0)-F0)*fr;
  if(kind>2.5&&kind<3.5){ float k=.05+.95*fr; vec3 e=studio(R,.0)*k*.30*show; float al=clamp(b.w+k*.5,0.,1.); f=vec4(tone(e+c*al*.35),al)*show; return; }
  float dif_=irr.y; vec3 k=c*(1.-metal)*irr*.95+studio(R,rough)*Fb*sp;
  if(kind>.5&&kind<1.5) k+=studio(R,.32)*c*mix(.42,.10,smoothstep(.12,.42,dot(c,vec3(.33))))*sp;            // metallic flake under the lacquer
  if(coat>0.) k=k*(1.-coat*(.04+.6*fr))+studio(R,bend)*(.05+.95*fr*(1.-bend))*coat*clamp(pow(nv+open,.7)-1.+open,0.,1.);
  if(kind>4.5&&kind<5.5) k=mix(c*.75,vec3(2.4,2.35,2.1),lit)+k*.2; if(kind>5.5&&kind<6.5) k+=vec3(.55,.012,.01)*(.35+1.8*lit+brake*5.);
  if(kind>6.5&&kind<7.5) k=glow.rgb*2.2; else if(kind>7.5) k=pow(texture(ink,(o.xz-pane_.xy)/pane_.zw+.5).rgb,vec3(2.2))*1.7+k*.25; else k=mix(k,glow.rgb*(.75+.6*dif_),glow.a*step(.01,b.y));
  k+=c*b.w*(kind<.5?1.:0.); f=vec4(tone(k*(1.+up)),1.);
}`;

// puts one model on the graphics card and hands back the tools to draw it piece by piece
export function studio(gl, build, { info, verts, index }, U, LIFT, room = ROOM) {
  const mats = info.mats, prog = build(VS, FS(mats.length, room)), u = new Proxy({}, { get: (c, k) => c[k] ??= gl.getUniformLocation(prog, k) }), parts = info.parts;
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 16, 6); gl.vertexAttribPointer(2, 2, gl.SHORT, true, 16, 8); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 16, 12); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  gl.useProgram(prog); const A = [], B = []; mats.forEach(k => { const [h, r, m = 0, c = 0, kind = 0, g = 0] = LOOK[k]; A.push(lin((h >> 16) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255), r); B.push(m, c, kind, g); }); gl.uniform4fv(gl.getUniformLocation(prog, "A"), A); gl.uniform4fv(gl.getUniformLocation(prog, "B"), B);
  parts.forEach(p => { p.seen = 1; p.now = [0, 0, 0]; });
  let pos = null, idx = null;
  const unpack = () => { const a = new Uint16Array(verts.buffer, verts.byteOffset, verts.byteLength / 2); pos = new Float32Array(info.verts * 3); for (let i = 0; i < info.verts; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = info.lo[k] + a[i * 8 + k] / 65535 * info.span; idx = new Uint32Array(index.buffer, index.byteOffset, info.tris * 3);
    parts.forEach(p => { const a = [9, 9, 9], b = [-9, -9, -9]; for (let k = p.f0 * 3; k < (p.f0 + p.nf + p.ng) * 3; k++) for (let j = 0; j < 3; j++) { const v = pos[idx[k] * 3 + j]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); } p.mid = a.map((v, j) => (v + b[j]) / 2); p.rad = Math.hypot(...a.map((v, j) => b[j] - v)) / 2; }); };
  const range = (f0, n) => n && gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_INT, f0 * 12);
  return {
    parts, info, u, range,
    // stretches of neighbouring parts that pass the test, as [first, count]
    runs(ok, glass = false) { const out = []; parts.forEach(p => { if (!ok(p)) return; const n = p.nf + (glass ? p.ng : 0), l = out.at(-1); if (l && l[0] + l[1] === p.f0) l[1] += n; else out.push([p.f0, n]); }); return out; },
    // the component a ray from the camera hits first
    pick(eye, dir) {
      if (!pos) unpack(); const [dx, dy, dz] = dir; let best = Infinity, hit = -1;
      parts.forEach((p, n) => { if (p.seen < 0.5) return;
        const ex = eye[0] / U - p.now[0], ey = eye[1] / U + LIFT - p.now[1], ez = eye[2] / U - p.now[2], ox = ex - p.mid[0], oy = ey - p.mid[1], oz = ez - p.mid[2], al = ox * dx + oy * dy + oz * dz; if (ox * ox + oy * oy + oz * oz - al * al > p.rad * p.rad) return;
        for (let k = p.f0 * 3, e = (p.f0 + p.nf + p.ng) * 3; k < e; k += 3) { const a = idx[k] * 3, b = idx[k + 1] * 3, d = idx[k + 2] * 3, ax = pos[a], ay = pos[a + 1], az = pos[a + 2], ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[d] - ax, vy = pos[d + 1] - ay, vz = pos[d + 2] - az;
          const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-13 && det < 1e-13) continue;
          const sx = ex - ax, sy = ey - ay, sz = ez - az, s = (sx * px + sy * py + sz * pz) / det; if (s < 0 || s > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || s + v > 1) continue;
          const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0 && t < best) { best = t; hit = n; } }
      });
      return hit;
    },
    begin({ vp, shift, eye, show, shadow = show, paint = [1, 1, 1], accent = [0.03, 0.031, 0.035], lit = 0 }) {
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform2f(u.shift, ...shift); gl.uniform3f(u.eye, ...eye); gl.uniform3f(u.paint, ...paint.map(lin)); gl.uniform3f(u.accent, ...accent.map(lin)); gl.uniform3f(u.lo, ...info.lo); gl.uniform1f(u.span, info.span); gl.uniform1f(u.scale, U); gl.uniform1f(u.lift, LIFT); gl.uniform1f(u.lit, lit); gl.uniform4f(u.glow, 0, 0, 0, 0);
      gl.uniform3f(u.off, 0, 0, 0); gl.uniform3f(u.hub, 0, 0, 0); gl.uniform1f(u.turn, 0); gl.uniform1f(u.solo, 0); gl.uniform1f(u.up, 0); gl.uniform1f(u.show, shadow);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); range(info.shadow.f0, info.shadow.nf); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.show, show);
    },
    // glass last, far panes before near ones
    glass(set) {
      const panes = parts.map((p, i) => [p, i]).filter(([p]) => p.ng && p.seen >= 0.01); if (!panes.length) return;
      gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.CULL_FACE); for (const side of [gl.FRONT, gl.BACK]) { gl.cullFace(side); panes.forEach(([p, i]) => { set(p, i); range(p.f0 + p.nf, p.ng); }); }
      gl.cullFace(gl.BACK); gl.depthMask(true); gl.disable(gl.BLEND);
    },
    // the bare shape, for drawing it with another shader
    bare() { gl.bindVertexArray(vao); },
    end() { gl.bindVertexArray(null); gl.enable(gl.CULL_FACE); },
  };
}
