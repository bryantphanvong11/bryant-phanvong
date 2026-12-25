// The detailed GT3 RS: a model made in Blender (see tools/gt3), lit by a virtual photo studio.
// The blocks build the car first, then hand over to this one.
import { MeshoptDecoder } from "./meshopt_decoder.mjs";
import { sm, lerp } from "./kit.js";
const HUB = { Front: [1.27, 0.35], Rear: [-1.187, 0.367] }, LIFT = 0.68;

export async function readCar(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("Car model: " + r.status);
  const raw = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); await MeshoptDecoder.ready;
  const n = new DataView(raw).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), at = 4 + n, verts = new Uint8Array(info.verts * 16), index = new Uint8Array(info.tris * 12);
  MeshoptDecoder.decodeVertexBuffer(verts, info.verts, 16, new Uint8Array(raw, at, info.vb)); MeshoptDecoder.decodeIndexBuffer(index, info.tris * 3, 4, new Uint8Array(raw, at + info.vb, info.ib));
  return { info, verts, index };
}
export const loadCar = () => new Promise((done, fail) => {
  const url = new URL("../assets/gt3.bin", import.meta.url).href, here = () => readCar(url).then(done, fail);
  try { const w = new Worker(new URL("./gt3-worker.js", import.meta.url), { type: "module" }); w.onmessage = e => { w.terminate(); e.data.info ? done(e.data) : here(); }; w.onerror = e => { e.preventDefault(); w.terminate(); here(); }; w.postMessage(url); } catch { here(); }
});

// colour, roughness | metal, clear coat, kind, glow
const LOOK = {
  paint: [0xffffff, 0.42, 0.25, 1, 1], carbonpaint: [0x0d0e10, 0.45, 0, 0.55, 2], gloss: [0x08090b, 0.22, 0, 1, 0], black: [0x0b0c0e, 0.55, 0, 0.12, 0], rubber: [0x111214, 0.8, 0, 0.05, 0], carbon: [0x101114, 0.34, 0, 0.9, 2], metal: [0xc6c9ce, 0.30, 1, 0, 0], chrome: [0xe4e7ec, 0.06, 1, 0, 0],
  disc: [0x74767b, 0.36, 0.9, 0, 0], yellow: [0xf0b400, 0.34, 0, 0.9, 0], redcover: [0xb5140f, 0.38, 0, 0.8, 0], alu: [0x9a9fa8, 0.42, 0.85, 0, 0], bronze: [0xa8825c, 0.3, 1, 0, 0], ink: [0x14256b, 0.5, 0, 0.2, 0], tan: [0x74380f, 0.62, 0, 0.1, 0], cloth: [0x17181b, 0.85, 0, 0.04, 0], thread: [0xd9cdbb, 0.7, 0, 0, 0], poly: [0x1c1f25, 0.5, 0, 0.2, 0], rad: [0x23252a, 0.45, 0.6, 0, 0],
  bowl: [0x4a4e55, 0.3, 0.8, 0.2, 0], dial: [0x0a0b10, 0.2, 0, 0.8, 0], screenblue: [0x12305c, 0.15, 0, 1, 0, 0.35], plate: [0xe9ebef, 0.4, 0, 0.4, 0], mesh: [0x2c2f35, 0.4, 0.6, 0.2, 4], lamp: [0xf3f7ff, 0.2, 0, 0.4, 5], red: [0xa80c0c, 0.2, 0, 0.45, 6], glass: [0x0c1012, 0.03, 0, 1, 3, 0.16], clear: [0x20242a, 0.03, 0, 1, 3, 0.07], lens: [0x9fb3cc, 0.05, 0, 1, 3, 0.35], shadow: [0, 1, 0, 0, 9],
};
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in uvec2 id; layout(location=2) in vec2 oct; layout(location=3) in vec2 shade;
uniform mat4 vp; uniform vec2 shift; uniform vec3 off, hub, lo; uniform float turn, scale, lift, span, solo; out vec3 o, w, nn; out float ao; flat out uint m;
void main(){ vec3 q=lo+p*span, n=vec3(oct,1.-abs(oct.x)-abs(oct.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  float s=sin(turn), k=cos(turn); mat3 r=mat3(k,s,0.,-s,k,0.,0.,0.,1.); o=q; nn=r*normalize(n); m=id.x; ao=mix(shade.x,shade.y,solo); w=(r*(q-hub)+hub+off-vec3(0.,lift,0.))*scale; gl_Position=vp*vec4(w,1.); gl_Position.xy+=shift*gl_Position.w; }`;
const FS = n => `#version 300 es
precision highp float; in vec3 o, w, nn; in float ao; flat in uint m; uniform vec4 A[${n}], B[${n}]; uniform vec3 paint, eye; uniform float show, lit, up; out vec4 f;
float hash(vec3 v){ v=fract(v*.3183099+.1); v*=17.; return fract(v.x*v.y*v.z*(v.x+v.y+v.z)); }
float pane(vec2 p,vec2 c,vec2 h,float s){ vec2 d=abs(p-c)-h; return smoothstep(s,-s,d.x)*smoothstep(s,-s,d.y); }
// the studio: dark ceiling with long soft boxes, big windows either side, a pale floor
vec3 studio(vec3 d,float r){ float s=.012+r*1.15, y=d.y, e=mix(.50,.05,smoothstep(-.02,.42+r,y)); e=mix(e,mix(.42,.20,smoothstep(0.,-1.,y)),smoothstep(.02+r*.5,-.02-r*.5,y)); vec3 c=vec3(e);
  if(y>.02){ vec2 q=d.xz/y; float k=smoothstep(.02,.2,y)/(1.+r*2.2); c+=vec3(4.3,4.4,4.6)*k*(pane(q,vec2(-.1,.52),vec2(1.9,.20),s)+.85*pane(q,vec2(-.1,-.52),vec2(1.9,.20),s)+.55*pane(q,vec2(2.7,0.),vec2(.38,1.5),s)+.5*pane(q,vec2(-2.8,0.),vec2(.4,1.4),s)); }
  float z=abs(d.z); if(z>.03){ vec2 q=vec2(d.x,y)/z; float k=smoothstep(.03,.25,z)/(1.+r*1.8); c+=vec3(3.4,3.45,3.6)*k*(pane(q,vec2(-.95,.62),vec2(.55,.26),s)+pane(q,vec2(.42,.62),vec2(.62,.26),s)); }
  float x=abs(d.x); if(x>.05){ vec2 q=vec2(d.z,y)/x; c+=vec3(2.6,2.65,2.75)*smoothstep(.05,.3,x)/(1.+r*1.8)*(pane(q,vec2(-.42,.50),vec2(.30,.20),s)+pane(q,vec2(.42,.50),vec2(.30,.20),s)); }
  return c; }
vec3 tone(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
void main(){
  vec4 a=A[m], b=B[m]; float kind=b.z; if(kind>8.5){ f=vec4(0.,0.,0.,ao*.72*show); return; }
  if(hash(floor(o*20.))>show*1.02) discard;
  vec3 V=normalize(eye-w), N=normalize(nn), c=a.rgb; float rough=a.a, metal=b.x, coat=b.y, open=ao, bend=min(.5,length(fwidth(N))*.55); rough=min(1.,rough+bend); bool back=!gl_FrontFacing&&kind!=3.;
  if(kind>.5&&kind<1.5) c=paint;
  if(back){ N=-N; c=vec3(.012); rough=.7; metal=0.; coat=0.; kind=0.; open=.5+.3*ao; } else if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
  float nv=max(dot(N,V),.001), sp=clamp(pow(nv+open,exp2(-5.*rough-1.))-1.+open,0.,1.); vec3 R=reflect(-V,N);
  if(kind>1.5&&kind<2.5){ // woven carbon under lacquer
    vec3 q=abs(N); vec2 g=(q.y>.62?o.xz:q.x>.62?o.zy:o.xy)*115.; vec2 i=floor(g); float t=mod(i.x+i.y,4.)<2.?1.:0.; float fade=clamp(1.6-length(fwidth(g))*1.4,0.,1.); vec3 T=q.y>.62?(t>.5?vec3(1.,0.,0.):vec3(0.,0.,1.)):(t>.5?vec3(1.,0.,0.):vec3(0.,1.,0.)); float an=dot(normalize(V+vec3(.3,.8,.2)),T); c*=1.+fade*(1.6*(1.-an*an)-.6)*1.6; }
  if(kind>3.5&&kind<4.5){ vec2 g=(abs(N.y)>.6?o.xz:o.zy)*95.; vec2 s=vec2(1.,1.732), h=s*.5, p1=mod(g,s)-h, p2=mod(g-h,s)-h, p=dot(p1,p1)<dot(p2,p2)?p1:p2; p=abs(p); float e=max(p.x,dot(p,vec2(.5,.866))), aa=clamp(length(fwidth(g)),0.02,1.); float wire=mix(smoothstep(.36-aa*.5,.36+aa*.5,e),.35,smoothstep(.5,1.,aa)); c=mix(vec3(.002),c,wire); coat*=wire; metal*=wire; rough=mix(.9,rough,wire); }
  vec3 Lk=normalize(vec3(.25,.9,.35)), irr=vec3(mix(.16,.62,N.y*.5+.5)+.38*max(dot(N,Lk),0.)+.12*abs(N.z))*mix(.03,1.,open*sqrt(open));
  float fr=pow(1.-nv,5.); vec3 F0=mix(vec3(.04),c,metal), Fb=F0+(max(vec3(1.-rough),F0)-F0)*fr;
  if(kind>2.5&&kind<3.5){ float k=.05+.95*fr; vec3 e=studio(R,.0)*k*.30*show; float al=clamp(b.w+k*.5,0.,1.); f=vec4(tone(e+c*al*.35),al)*show; return; }
  vec3 k=c*(1.-metal)*irr*.95+studio(R,rough)*Fb*sp;
  if(kind>.5&&kind<1.5) k+=studio(R,.32)*c*.42*sp;            // metallic flake under the lacquer
  if(coat>0.) k=k*(1.-coat*(.04+.6*fr))+studio(R,bend)*(.05+.95*fr*(1.-bend))*coat*clamp(pow(nv+open,.7)-1.+open,0.,1.);
  if(kind>4.5&&kind<5.5) k=mix(c*.75,vec3(2.4,2.35,2.1),lit)+k*.2; if(kind>5.5&&kind<6.5) k+=vec3(.55,.012,.01)*(.35+1.8*lit);
  k+=c*b.w*(kind<.5?1.:0.); f=vec4(tone(k*(1.+up)),1.);
}`;

export function carRenderer(gl, build, U, { info, verts, index }) {
  const mats = info.mats, prog = build(VS, FS(mats.length)), u = new Proxy({}, { get: (c, k) => c[k] ??= gl.getUniformLocation(prog, k) });
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 16, 6); gl.vertexAttribPointer(2, 2, gl.SHORT, true, 16, 8); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 16, 12); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  gl.useProgram(prog); const A = [], B = []; mats.forEach(k => { const [h, r, m = 0, c = 0, kind = 0, g = 0] = LOOK[k]; A.push(lin((h >> 16) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255), r); B.push(m, c, kind, g); }); gl.uniform4fv(gl.getUniformLocation(prog, "A"), A); gl.uniform4fv(gl.getUniformLocation(prog, "B"), B);
  const parts = info.parts, STEPS = info.stages.length + 1; parts.forEach((p, i) => { p.wait = i % 5 * 0.07; p.seen = 1; const h = /wheel,|tire|disc/.test(p.name) && HUB[p.name.split(" ")[0]]; p.hub = h ? [...h, 0] : [0, 0, 0]; p.spin = !!h; p.now = [0, 0, 0]; });
  let pos = null, idx = null;
  const unpack = () => { const a = new Uint16Array(verts.buffer, verts.byteOffset, verts.byteLength / 2); pos = new Float32Array(info.verts * 3); for (let i = 0; i < info.verts; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = info.lo[k] + a[i * 8 + k] / 65535 * info.span; idx = new Uint32Array(index.buffer, index.byteOffset, info.tris * 3);
    parts.forEach(p => { const a = [9, 9, 9], b = [-9, -9, -9]; for (let k = p.f0 * 3; k < (p.f0 + p.nf + p.ng) * 3; k++) for (let j = 0; j < 3; j++) { const v = pos[idx[k] * 3 + j]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); } p.mid = a.map((v, j) => (v + b[j]) / 2); p.rad = Math.hypot(...a.map((v, j) => b[j] - v)) / 2; }); };
  return {
    parts, stages: info.stages,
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
    draw({ vp, shift, eye, show, apart, paint, rev, spin, time, pick }) {
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform2f(u.shift, ...shift); gl.uniform3f(u.eye, ...eye); gl.uniform3f(u.paint, ...paint.map(lin)); gl.uniform3f(u.lo, ...info.lo); gl.uniform1f(u.span, info.span); gl.uniform1f(u.scale, U); gl.uniform1f(u.lift, LIFT); gl.uniform1f(u.lit, rev);
      const range = (f0, n) => n && gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_INT, f0 * 12);
      gl.uniform3f(u.off, 0, 0, 0); gl.uniform3f(u.hub, 0, 0, 0); gl.uniform1f(u.turn, 0); gl.uniform1f(u.solo, 0); gl.uniform1f(u.up, 0); gl.uniform1f(u.show, show * (1 - sm(1, 5, apart * STEPS) * 0.6));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); range(info.shadow.f0, info.shadow.nf); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.show, show);
      const hum = Math.sin(time * 70) * 0.0018 * rev, set = (p, i) => { gl.uniform3f(u.off, ...p.now); gl.uniform3f(u.hub, ...p.hub); gl.uniform1f(u.turn, p.spin ? spin : 0); gl.uniform1f(u.solo, p.lit); gl.uniform1f(u.show, show * p.seen); gl.uniform1f(u.up, i === pick ? 0.45 : 0); };
      // one layer lifts off per step. the layer before it clears away, and the last step brings everything back
      const at = apart * STEPS; parts.forEach((p, i) => { const s = p.stage, e = sm(s + p.wait, s + 0.7 + p.wait, at), gone = sm(s + 1.05, s + 1.55, at) * (1 - sm(STEPS - 0.9, STEPS - 0.2, at)), far = 1 + gone * 0.35; p.seen = 1 - gone; p.lit = Math.max(e, sm(s - 1.2, s, at) * 0.8);
        if (p.seen < 0.01) return; p.now[0] = p.off[0] * e * far; p.now[1] = p.off[1] * e * far + Math.sin(e * Math.PI) * 0.10 + (p.spin ? 0 : hum) - (p.name === "DRS flap" ? 0.02 * rev * (0.5 + Math.sin(time * 1.1) * 0.5) : 0); p.now[2] = p.off[2] * e * far; set(p, i); range(p.f0, p.nf); });
      // glass last, far panes before near ones
      gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.CULL_FACE); const panes = parts.map((p, i) => [p, i]).filter(([p]) => p.ng && p.seen >= 0.01); for (const side of [gl.FRONT, gl.BACK]) { gl.cullFace(side); panes.forEach(([p, i]) => { set(p, i); range(p.f0 + p.nf, p.ng); }); }
      gl.cullFace(gl.BACK); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
  };
}
