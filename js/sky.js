// The weather over the track: a clear evening in Renton, with the sun behind you and Mount Rainier ahead.
export const SUN = [-0.72, 0.42, 0.55].map((v, _, a) => v / Math.hypot(...a));
const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join()})`;

// shared by the sky itself, the ground, the blocks and the reflections in the paint
export const AIR = `
const vec3 SUN=${v3(SUN)}, HAZE=vec3(1.02,.60,.36), HIGH=vec3(.075,.215,.60), WARM=vec3(1.62,1.22,.86);
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 heaven(vec3 d,float r){ float y=max(d.y,0.), s=max(dot(d,SUN),0.); float t=pow(clamp(y*1.35,0.,1.),.55); vec3 c=mix(HAZE,vec3(.80,.42,.44),smoothstep(.0,.34,t)); c=mix(c,HIGH,smoothstep(.20,.95,t)); c+=vec3(1.,.55,.22)*pow(s,6.)*.42; c+=vec3(1.,.82,.6)*pow(s,mix(700.,16.,sqrt(r)))*mix(16.,1.,sqrt(r)); return c; }
vec3 film(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }`;

// what the car sees around it. hdg turns the sky as the car turns
export const OUTDOORS = `uniform float hdg;${AIR}
vec3 toWorld(vec3 d){ float s=sin(hdg), k=cos(hdg); return vec3(d.x*k-d.z*s,d.y,d.x*s+d.z*k); }
vec3 studio(vec3 v,float r){ vec3 d=toWorld(v); float a=atan(d.z,d.x), trees=.055+.045*noise(vec2(a*14.,1.))*step(r,.3), e=.012+r*.5; vec3 up=heaven(d,r), wood=vec3(.035,.055,.035)+HAZE*.06, road=mix(vec3(.13,.125,.12),vec3(.10,.13,.06),smoothstep(-.35,-.05,d.y)); vec3 c=mix(wood,up*1.12,smoothstep(trees-e,trees+e,d.y)); c=mix(road,c,smoothstep(-e,e,d.y)); return mix(vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.03,1.,.98),c,.30)*1.18; }
vec3 light(vec3 N){ vec3 n=toWorld(N); return mix(vec3(.17,.16,.14),vec3(.50,.53,.60),n.y*.5+.5)+WARM*max(dot(n,SUN),0.)*.95; }`;

export const SKY_VS = `#version 300 es
in vec2 p; uniform vec3 r, u, f; uniform vec2 k; out vec3 d; void main(){ d=r*p.x*k.x+u*p.y*k.y-f; gl_Position=vec4(p,.99999,1.); }`;
export const SKY_FS = `#version 300 es
precision highp float; in vec3 d; out vec4 o;${AIR}
void main(){ vec3 v=normalize(d); vec3 c=heaven(v,0.); float a=atan(v.z,v.x), e=asin(v.y);
  float cl=smoothstep(.52,.86,fbm(vec2(a*2.6,e*13.)+3.7))*smoothstep(.03,.16,e)*smoothstep(.75,.28,e); c=mix(c,vec3(1.30,.72,.50),cl*.6);
  // Rainier, about where you would see it from Renton
  float x=a+.06, top=.215-pow(abs(x),.88)*.40+.012*(fbm(vec2(a*34.,2.))-.5)*smoothstep(.0,.1,abs(x)); top-=.018*smoothstep(.035,.0,abs(x+.012))*.5;
  float inM=smoothstep(-.0012,.0012,top-e); if(inM>0.){ float g=fbm(vec2(a*58.+e*20.,e*44.)), side=smoothstep(-.12,.16,x+(g-.5)*.22), snow=smoothstep(.052,.085,e+(g-.5)*.075); vec3 rock=mix(vec3(.20,.22,.33),vec3(.40,.31,.34),side), ice=mix(vec3(.50,.54,.76),vec3(1.42,.92,.72),side); vec3 m=mix(rock,ice*(.82+.3*g),snow); c=mix(c,mix(m,HAZE*.95,.10+.42*smoothstep(.10,.0,e)),inM); }
  float hill=.030+.026*fbm(vec2(a*5.,9.))+.010*noise(vec2(a*21.,4.)); c=mix(c,mix(vec3(.15,.21,.27),HAZE,.42),smoothstep(-.001,.001,hill-e));
  float wood=.012+.013*noise(vec2(a*60.,1.))+.010*noise(vec2(a*190.,6.)); c=mix(c,mix(vec3(.055,.09,.07),HAZE,.20),smoothstep(-.0008,.0008,wood-e)); o=vec4(film(c),1.); }`;
