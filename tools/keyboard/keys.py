# A mechanical keyboard. x runs right, y up, z away from you. one key unit = K
import numpy as np, os, bpy
from kern import Mesh, smooth, join
from prims import *
K=.19; G=[]      # (name, mesh)
ROWS=[
 (5.25,1.05,.09,[("Escape","esc",0,1,"keyred")]+[(f"F{i+1}",f"F{i+1}",1.25+i+(i//4)*.25,1,"keygrey" if (i//4)%2 else "keywhite") for i in range(12)]+[("Delete","del",15,1,"keygrey")]),
 (4,1.0,.06,[("Backquote","`",0,1,"keywhite")]+[(("Digit"+c) if c.isdigit() else {"-":"Minus","=":"Equal"}[c],c,1+i,1,"keywhite") for i,c in enumerate("1234567890-=")]+[("Backspace","back",13,2,"keygrey"),("Home","home",15,1,"keygrey")]),
 (3,.93,.03,[("Tab","tab",0,1.5,"keyblue")]+[("Key"+c,c,1.5+i,1,"keywhite") for i,c in enumerate("QWERTYUIOP")]+[("BracketLeft","[",11.5,1,"keywhite"),("BracketRight","]",12.5,1,"keywhite"),("Backslash","\\",13.5,1.5,"keywhite"),("PageUp","pg up",15,1,"keygrey")]),
 (2,.90,0,[("CapsLock","caps",0,1.75,"keygrey")]+[("Key"+c,c,1.75+i,1,"keywhite") for i,c in enumerate("ASDFGHJKL")]+[("Semicolon",";",10.75,1,"keywhite"),("Quote","'",11.75,1,"keywhite"),("Enter","enter",12.75,2.25,"keyblue"),("PageDown","pg dn",15,1,"keygrey")]),
 (1,.92,-.04,[("ShiftLeft","shift",0,2.25,"keyblue")]+[("Key"+c,c,2.25+i,1,"keywhite") for i,c in enumerate("ZXCVBNM")]+[("Comma",",",9.25,1,"keywhite"),("Period",".",10.25,1,"keywhite"),("Slash","/",11.25,1,"keywhite"),("ShiftRight","shift",12.25,1.75,"keyblue"),("ArrowUp","\u2191",14,1,"keyblue"),("End","end",15,1,"keygrey")]),
 (0,.94,-.06,[("ControlLeft","ctrl",0,1.25,"keygrey"),("AltLeft","opt",1.25,1.25,"keygrey"),("MetaLeft","cmd",2.5,1.25,"keygrey"),("Space","",3.75,6.25,"keyblue"),("MetaRight","cmd",10,1,"keygrey"),("AltRight","opt",11,1,"keygrey"),("ControlRight","ctrl",12,1,"keygrey"),("ArrowLeft","\u2190",13,1,"keyblue"),("ArrowDown","\u2193",14,1,"keyblue"),("ArrowRight","\u2192",15,1,"keyblue")]),
]
PLATE=.42; BASE=.60; CX,CZ=8.0,3.75
def P(x,y,z): return np.stack([(np.asarray(x)-CX)*K,np.asarray(y)*K,(np.asarray(z)-CZ)*K],-1)
def rings(R,mat,cap=True,ang=40):
    # R: list of (outline n x 2, heights n) from the bottom up, closed by a fan
    n=len(R[0][0]); V=np.vstack([P(o[:,0],np.broadcast_to(h,n),o[:,1]) for o,h in R]); F=[quads(len(R),n,False,True)]
    if cap: c=len(V); o,h=R[-1]; V=np.vstack([V,P(o[:,0].mean(),np.mean(h) if cap is True else cap,o[:,1].mean())[None]]); i=np.arange(n)+(len(R)-1)*n; F.append(np.stack([np.roll(i,-1),i,np.full(n,c)],1))
    F=np.vstack(F); T=V[F]; m=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); up=m[-1,1] if cap else np.sum(m[:,[0,2]]*(T.mean(1)-V.mean(0))[:,[0,2]]); F=F if up>0 else F[:,::-1]; return auto(V,F,mat,ang)
FONT=None
def text(s,size,x,z,surf,mat,lift=.0022,space=1.0):
    global FONT
    if FONT is None: FONT=bpy.data.fonts.load(os.path.abspath("rubik.ttf"))
    c=bpy.data.curves.new("t","FONT"); c.body=s; c.font=FONT if s not in "\u2190\u2191\u2192\u2193" else bpy.data.fonts.load("<builtin>"); c.size=size; c.align_x="CENTER"; c.align_y="CENTER"; c.space_character=space; c.resolution_u=4; o=bpy.data.objects.new("t",c); bpy.context.collection.objects.link(o); m=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); T=np.array([v.co[:2] for v in m.vertices]); F=np.array([t.vertices[:] for t in m.loop_triangles]); bpy.data.objects.remove(o)
    T=T-(T.max(0)+T.min(0))/2; X,Z=x+T[:,0],z+T[:,1]; V=P(X,surf(X,Z)+lift/K,Z); N=np.tile([0,1.,0],(len(V),1)); a=np.cross(V[F[0][1]]-V[F[0][0]],V[F[0][2]]-V[F[0][0]]); return Mesh(V,N,F if a[1]>0 else F[:,::-1],mat)
ARROW={"ArrowUp":0,"ArrowRight":-90,"ArrowDown":180,"ArrowLeft":90}
def cap(code,label,x0,z0,w,h,tilt,mat):
    cx,cz=x0+w/2,z0+.5; bw,bd=w-.055,.945; tw,td=w-.30,.72; top=BASE+h*.56; dish=.040; tz=.045
    surf=lambda X,Z:top+tilt*(Z-cz)*1.0-dish*(np.clip(1-((X-cx)/(tw/2+.02))**2,0,1) if w<2.3 and code!="Space" else np.clip(1-((X-cx)/(tw/2))**8,0,1)*0+ -.6*np.clip(1-((Z-cz)/(td/2))**2,0,1))
    R=[]
    def ring(a,d,r,dy): o=rrect(a,d,r,5); return np.column_stack([o[:,0]+cx,o[:,1]+cz+dy])
    for t,y in ((0,BASE-.02),(0,BASE),(.5,None),(.9,None)): o=ring(bw+(tw-bw)*t,bd+(td-bd)*t,.09+.06*t,tz*t); hh=(surf(o[:,0],o[:,1])-BASE)*t+BASE if y is None else np.full(len(o),y); R.append((o,hh))
    for g,d in ((.0,.045),(.022,.016),(.052,.002)): o=ring(tw-g*2+.012,td-g*2+.012,max(.05,.155-g),tz); R.append((o,surf(o[:,0],o[:,1])-d))
    for k in (.80,.55,.28): o=ring(tw*k,td*k,.155*k+.01,tz); R.append((o,surf(o[:,0],o[:,1])))
    M=[rings(R,mat,cap=float(surf(np.array([cx]),np.array([cz+tz]))[0]))]; ink="keylight" if mat in("keyblue","keyred") else "keyink"
    if code in ARROW:
        a=np.radians(ARROW[code]); q=np.array([(0,.17),(.17,-.02),(.06,-.02),(.06,-.17),(-.06,-.17),(-.06,-.02),(-.17,-.02)]); q=q@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]]); X,Z=cx+q[:,0],cz+tz+q[:,1]; F=ear(q); V=P(X,surf(X,Z)+.0024/K,Z); n=np.cross(V[F[0][1]]-V[F[0][0]],V[F[0][2]]-V[F[0][0]]); M.append(Mesh(V,np.tile([0,1.,0],(7,1)),F if n[1]>0 else F[:,::-1],ink))
    elif label: M.append(text(label,.44 if len(label)==1 else .26,cx,cz+tz,surf,ink))
    if code in("KeyF","KeyJ"): o=rrect(.26,.045,.02,3); M.append(rings([(np.column_stack([o[:,0]+cx,o[:,1]+cz-.19]),surf(o[:,0]+cx,o[:,1]+cz-.19)-.01),(np.column_stack([o[:,0]+cx,o[:,1]+cz-.19]),surf(o[:,0]+cx,o[:,1]+cz-.19)+.022),(np.column_stack([o[:,0]*.9+cx,o[:,1]*.6+cz-.19]),surf(o[:,0]+cx,o[:,1]+cz-.19)+.03)],mat))
    return join(M)
for z0,h,tilt,row in ROWS:
    for code,label,x0,w,mat in row: G.append((code,cap(code,label,x0,z0,w,h,tilt,mat)))
# switches under every cap
S=[]
for z0,h,tilt,row in ROWS:
    for code,label,x0,w,mat in row:
        o=rrect(.74,.74,.05,2); c=(x0+w/2,z0+.5); S.append(rings([(o+c,PLATE-.01),(o+c,PLATE+.10),(o*.86+c,PLATE+.17)],"black")); o=rrect(.22,.10,.02,2); S.append(rings([(o+c,PLATE+.17),(o+c,PLATE+.30)],"redcover"))
G.append(("switches",join(S)))
# case: one milled block with a chamfer, a well for the keys and a deck at the back for the display and knob
W,D=17.0,9.0; zc=CZ+.30; ox=lambda a,d,r,dz=0:rrect(a,d,r,10)+[CX,zc+dz]
def well(a,d,r): return rrect(a,d,r,10)+[CX,3.125]
case=[(ox(W-.5,D-.5,.5),.02),(ox(W-.18,D-.18,.62),.06),(ox(W-.02,D-.02,.70),.20),(ox(W,D,.71),.26),(ox(W,D,.71),.80),(ox(W-.03,D-.03,.70),.86),(ox(W-.16,D-.16,.63),.955),(ox(W-.24,D-.24,.60),.97),(well(16.30,6.55,.16),.97),(well(16.26,6.51,.15),.955),(well(16.24,6.49,.14),.92),(well(16.24,6.49,.14),PLATE)]
G.append(("case",rings(case,"casemetal",cap=PLATE,ang=30)))
o=well(16.23,6.48,.13); G.append(("plate",rings([(o,PLATE+.006)],"black",cap=PLATE+.006)))
# light bar around the foot, display, knob, name plate, screws, cable
led=[ox(W+.012,D+.012,.715)]; q=ox(W+.03,D+.03,.72); V=[]; G.append(("led",rings([(ox(W-.02,D-.02,.70),.335),(q,.345),(q,.395),(ox(W-.02,D-.02,.70),.405)],"led",cap=False,ang=60)))
zd=7.35; r=lambda a,d,rr,x:rrect(a,d,rr,6)+[x,zd]
G.append(("bezel",rings([(r(10.6,1.16,.16,5.55),.965),(r(10.6,1.16,.16,5.55),1.0),(r(10.52,1.08,.14,5.55),1.022),(r(10.30,.90,.08,5.55),1.022),(r(10.28,.88,.08,5.55),1.004)],"gloss",cap=1.004)))
sx,sz=np.meshgrid(np.linspace(5.55-5.12,5.55+5.12,3),np.linspace(zd-.42,zd+.42,3),indexing="ij"); V=P(sx.ravel(),np.full(9,1.008),sz.ravel()); F=quads(3,3); a=np.cross(V[F[0][1]]-V[F[0][0]],V[F[0][2]]-V[F[0][0]]); G.append(("display",Mesh(V,np.tile([0,1.,0],(9,1)),F if a[1]>0 else F[:,::-1],"screen")))
n=96; a=np.arange(n)/n*TAU; kn=.0; rr=np.where(np.arange(n)%2==0,.515,.495)
def kr(k): return np.stack([np.cos(a)*rr*k+15.0,np.sin(a)*rr*k+zd],-1)
def kc(k): return np.stack([np.cos(a)*k+15.0,np.sin(a)*k+zd],-1)
mark=rrect(.05,.22,.02,3)+[15.0,zd+.31]; G.append(("knob",join([rings([(kc(.56),.965),(kc(.56),1.0),(kc(.52),1.01),(kr(.97),1.03),(kr(1),1.06),(kr(1),1.52),(kc(.48),1.56),(kc(.455),1.575),(kc(.43),1.57),(kc(.2),1.562)],"metal",ang=30),rings([(mark,1.572),(mark,1.580)],"redcover")])))
G.append(("name",text("BRYANT",.42,12.55,zd,lambda X,Z:np.full(np.shape(X),.97),"metal",.0015,1.18)))
S=[]
for x_ in (-.12,16.12):
    for z_ in (.05,7.95): c=lambda k,x_=x_,z_=z_:np.stack([np.cos(np.arange(28)/28*TAU)*k+x_,np.sin(np.arange(28)/28*TAU)*k+z_],-1); S.append(rings([(c(.11),.968),(c(.11),.985),(c(.095),.992),(c(.052),.992),(c(.05),.95)],"metal",cap=.95))
G.append(("screws",join(S)))
c=P(np.array([4.0,4.0,4.0,4.0]),np.array([.42,.42,.42,.40]),np.array([8.45,8.75,9.0,9.3])); turns=15; t=np.linspace(0,1,15*20); ang=t*turns*TAU
base=smooth(np.array([(4.0,.42,9.0),(4.0,.36,9.9),(4.7,.34,10.7),(6.4,.34,11.0),(8.3,.34,11.05),(10.2,.34,10.9)]),False,300); tt=np.gradient(base,axis=0); tt/=np.linalg.norm(tt,axis=1,keepdims=True); s_=np.cross(tt,[0,1,0]); u_=np.cross(s_,tt); m=len(base); aa=np.linspace(0,34*TAU,1400); w=np.linspace(0,1,1400); ip=lambda A:np.stack([np.interp(w,np.linspace(0,1,m),A[:,j]) for j in range(3)],-1); amp=.17*np.clip(np.minimum((w-.16)/.05,(.90-w)/.05),0,1); hel=ip(base)+ip(s_)*(np.cos(aa)*amp)[:,None]+ip(u_)*(np.sin(aa)*amp)[:,None]
G.append(("cable",join([sweep(P(hel[:,0],hel[:,1]+.02,hel[:,2]),circle(.062*K,8),"keyblue"),tube(P(np.array([4.,4.]),np.array([.42,.42]),np.array([8.2,8.95])),.13*K,"black",18),tube(P(np.array([4.,4.]),np.array([.42,.42]),np.array([8.95,9.2])),.095*K,"metal",18)])))
STAGES=["Keyboard"]
def pieces(): return [(0,n,(0,0,0),0,m) for n,m in G]
