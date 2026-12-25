from panels import *
from prims import *
from wheels import *
H={}      # mirrored to both sides
W={}      # one of each, given whole
W_=lambda n,m:W.__setitem__(n,m)
# --- wheels and brakes
for tag,f,xw,yw,zo in (("F",True,FX,.35,.925),("R",False,RX,.367,.945)):
    for k,m in wheel(f).items(): H[f"{k}{tag}"]=copy(m,(xw,yw,zo))
    for k,m in brake(f).items(): H[f"{k}{tag}"]=copy(turn(m,(180+18) if f else (180+18)),(xw,yw,zo-.125))
# --- mirrors
def mirror():
    S=[]
    for t in np.linspace(0,1,17):
        zz=.868+.245*t; e=np.sin(np.pi*np.clip(t*.93+.045,0,1))**.30; hy=.064*e*(1-.10*t); hx=.060*e*(1-.05*t); a=np.linspace(0,TAU,36,endpoint=False); c,s=np.cos(a),np.sin(a); xx=np.where(c>0,np.abs(c)**.75*1.25,-np.abs(c)**.42*.62)*hx; yy=np.sign(s)*np.abs(s)**.68*hy
        S.append(np.stack([.478-.075*t**1.4+xx,.952+.012*t+yy,np.full(36,zz)],-1))
    m=[loft(S,"paint",ang=70)]; f=[]
    H["mirrorglass"]=copy(plate(smooth([(-.105,-.030),(-.09,.042),(0,.050),(.09,.042),(.102,-.01),(.07,-.045),(-.06,-.047)],n=60),0,.004,"zy","chrome",.001),(.3925,.955,.992)); H["mirrorglass"].V[:,0]-=(H["mirrorglass"].V[:,2]-.992)*.33
    foot=[np.column_stack([rrect(.150-.03*t,.044,.018,4)[:,0]+.475-.005*t,np.full(20,.862+.050*t),rrect(.150,.044-.006*t,.018,4)[:,1]+.835+.115*t]) for t in np.linspace(0,1,8)]
    H["mirrorfoot"]=loft(foot,"gloss",ang=60); return m[0]
H["mirror"]=mirror()
# --- door handle
P_=spline([(-.196,.703,.880),(-.215,.706,.897),(-.30,.716,.907),(-.39,.727,.903),(-.412,.730,.886)],24); H["handle"]=sweep(P_,rrect(.014,.032,.0065,5),"paint",up=(0,1,0),scale=np.stack([np.ones(24),.75+.35*np.sin(np.linspace(0,np.pi,24))],-1),fixed=True)
# --- lamps: projector, light blades and a ring
def lampcore():
    # one big projector in the middle, four light blocks around it, set on a stepped reflector
    c=np.array([1.655,.668,.678]); ax=lambda m:turn(m,24,"z"); G=[lathe([(.060,-.045),(.062,-.004),(.058,.004),(.052,.004),(.049,-.004),(.047,-.040)],mat="chrome",seg=56,axis="x"),lathe([(.070,-.045),(.070,-.020),(.063,-.016),(.061,-.045)],mat="gloss",seg=56,axis="x")]
    H["projector"]=copy(ax(join(G)),c); H["bulb"]=copy(ax(lathe([(.0475*np.cos(a),-.006+.030*np.sin(a)) for a in np.linspace(0,np.pi/2,12)],mat="lens",seg=48,axis="x")),c)
    B_=[]; E_=[]
    for dy,dz in ((.062,-.062),(.062,.062),(-.062,-.062),(-.062,.062)):
        q=np.array([-.012,dy,dz*.92]); E_.append(copy(ax(plate(rrect(.054,.046,.010,4),-.020,.004,"zy","chrome",.004,at=q)),c)); B_.append(copy(ax(plate(rrect(.034,.010,.004,3),.003,.008,"zy","lamp",.001,at=q)),c))
    H["ledhousing"]=join(E_); H["ledbars"]=join(B_)
lampcore()
# --- wipers, washer
w=[]
for z0,z1 in ((-.32,.30),(.10,.62)):
    a=np.array([[xx,0,zz] for xx,zz in zip(np.linspace(.90,.875,14)-.02*np.linspace(-1,1,14)**2,np.linspace(z0,z1,14))]); L=U.lift(a[:,[0,2]],"top"); w.append(sweep(L+[0,.012,0],rrect(.008,.012,.003,2),"black",up=(0,1,0))); w.append(tube(np.array([L[6]+[.0,.022,0],L[4]+[.012,.018,-.02],L[1]+[.022,.002,-.05]]),.0055,"black",8))
W["wipers"]=join(w)
# --- splitter, skirts, side blades, diffuser
def lip(pts,y0,y1,back,mat="gloss",half=True):
    q=smooth(pts,False,70); q=np.vstack([q*[1,-1],q[::-1]])[::1] if False else np.vstack([q[::-1]*[1,-1],q[1:]]); inner=np.array([(back,q[-1][1]),(back,q[0][1])]); return plate(np.vstack([q,inner]),y0,y1,"xz",mat,.003)
E1=[(2.228,0),(2.22,.24),(2.185,.42),(2.105,.61),(1.985,.765),(1.865,.86),(1.74,.925),(1.625,.95)]
W["splitter"]=join([lip(E1,.128,.143,1.60),lip([(a-.02,b*.985) for a,b in E1],.158,.166,1.70)])
H["sideblade"]=plate(smooth([(.885,.50),(.785,.515),(.748,.46),(.738,.30),(.74,.14),(.905,.125),(.880,.22),(.872,.36)],corners=(0,1,4,5),n=60),.905,.922,"xy","gloss",.004)
H["skirtblade"]=plate(smooth([(.80,.80),(.80,.945),(.60,.962),(0,.955),(-.55,.962),(-.76,.945),(-.80,.80)],corners=(0,1,5,6),n=60),.122,.136,"xz","gloss",.004)
H["skirtfin"]=sweep(spline([(.76,.150,.905),(.55,.185,.915),(.42,.200,.915),(-.45,.180,.918),(-.62,.205,.918),(-.76,.215,.915)],40),rrect(.006,.022,.002,2),"gloss",fixed=True)
W["diffuser"]=sheet(lambda u,v:np.stack([-1.60-(.60-.10*(np.abs(v)/.74)**3)*u,.112+.098*u**1.9,v],-1),np.linspace(0,1,14),np.linspace(-.64,.64,25),"black"); D=[]
for z0 in (-.60,-.44,-.28,-.14,.14,.28,.44,.60): D.append(plate([(-1.70,.105),(-2.10,.108),(-2.195,.150),(-2.215,.232),(-2.0,.180)],z0-.0045,z0+.0045,"xy","gloss",.002))
W["strakes"]=join(D)
# --- tail: ducktail, plate, exhaust
Z=np.linspace(-.60,.60,49); T_=[]      # the ducktail grows out of the lid instead of sitting on it
for q in Z:
    k=np.clip(1-(abs(q)/.60)**6,0,1)**.6; dx=.150*(abs(q)/.6)**2.6; xs=np.array([-1.84,-1.93,-2.01,-2.07])+dx; g=U.lift([(xx,q) for xx in xs],"top")[:,1]; e=g[3]+.046*k
    T_.append(np.array([(xs[0],g[0]-.003,q),(xs[1],g[1]+.004*k,q),(xs[2],g[2]+.018*k,q),(xs[3],g[3]+.036*k,q),(xs[3]-.045,e-.002,q),(xs[3]-.052,e-.006*k,q),(xs[3]-.050,e-.013*k,q),(xs[3]-.03,g[3]-.004*k,q),(xs[3]-.012,g[3]-.022,q),(xs[1],g[1]-.02,q)]))
W["ducktail"]=loft(T_,"paint",ang=42)
ex=[]
for q in (-.062,.062): ex.append(lathe([(.054,-2.05),(.056,-2.27),(.0555,-2.292),(.053,-2.295),(.0505,-2.29),(.050,-2.12),(0,-2.12)][::-1],(.040,.300,q),"x","metal",48))
W["tips"]=join(ex)
# --- rear wing: main plane, flap, end plates, swan necks
def foil(x0,y0,c,th,cam,n=22):
    t=(1-np.cos(np.linspace(0,np.pi,n)))/2; th_=5*th*(.2969*np.sqrt(t)-.126*t-.3516*t**2+.2843*t**3-.1036*t**4); cl=cam*(t**2.0); up=np.stack([x0-c*t,y0+cl+th_],-1); dn=np.stack([x0-c*t,y0+cl-th_],-1); return np.vstack([up,dn[-2:0:-1]])
def span(x0,y0,c,th,cam,L,dip,mat):
    S=[]
    for q in np.linspace(-L,L,49): k=np.clip((abs(q)-.30)/.30,0,1); k=k*k*(3-2*k); f=foil(x0+.03*(1-k),y0-dip*(1-k),c+.03*(1-k),th,cam); S.append(np.column_stack([f,np.full(len(f),q)]))
    return loft(S,mat,ang=50)
W["wingmain"]=span(-1.775,1.262,.265,.085,.045,.915,.022,"carbon"); W["wingflap"]=span(-2.028,1.320,.150,.07,.034,.912,.010,"carbon")
H["endplate"]=plate(smooth([(-1.672,1.150),(-1.690,1.285),(-1.735,1.305),(-2.120,1.372),(-2.185,1.352),(-2.180,1.275),(-1.985,1.168)],corners=(0,1,3,5,6),n=80),.915,.928,"xy","gloss",.004)
def neck():
    c=spline([(-1.565,.945),(-1.645,1.06),(-1.755,1.225),(-1.812,1.315),(-1.850,1.350),(-1.925,1.366),(-2.060,1.374),(-2.165,1.368)],60); t=np.gradient(c,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); n=np.stack([-t[:,1],t[:,0]],-1); s=np.linspace(0,1,60); w=np.interp(s,[0,.12,.5,.68,.85,1],[.062,.040,.032,.027,.020,.010]); return np.vstack([c+n*w[:,None],(c-n*w[:,None])[::-1]])
nk=neck(); A=[plate(nk,.352,.368,"xy","gloss",.003),box(-1.93,1.318,.360,.055,.07,.030,"gloss"),box(-2.075,1.352,.360,.05,.035,.026,"gloss"),plate([(-1.50,.935),(-1.70,.935),(-1.66,.972),(-1.54,.985)],.330,.390,"xy","gloss",.004)]
for q in ((-1.86,1.335),(-1.95,1.365),(-2.05,1.367)): A.append(lathe([(0,.3695),(.006,.3695),(.006,.366)][::-1],(q[0],q[1],0),"z","metal",10))
A.append(tube([(-1.735,.96,.36),(-1.79,1.10,.36),(-1.812,1.255,.36)],.010,"gloss",10)); H["neck"]=join(A)
A=[tube([(-1.955,1.315,.36),(-2.06,1.345,.36)],.006,"metal",10)]; H["drs"]=join(A)
# --- roof fins
L=U.lift([(xx,.452+.02*np.clip((-xx-.55)/.4,0,1)) for xx in np.linspace(-.50,-.93,16)],"top"); r=np.sin(np.linspace(0,1,16)**.7*np.pi*.62); H["rooffin"]=loft([np.array([p+[0,-.004,-.007],p+[0,.028*k,-.003],p+[0,.028*k,.003],p+[0,-.004,.007]]) for p,k in zip(L,r)],"gloss",ang=30)
# --- hood lips that lift the air out of the nostrils, and their ducts
def ramp(u,v):
    zz=.095+.225*v+.01*u; xx=1.835-.19*u; top=np.interp(xx,[1.2,1.4,1.68,1.835,1.93],[.815,.783,.720,.688,.652]); return np.stack([xx,top+.016*np.sin(np.clip(u*1.2,0,1)*np.pi)*(1-u)-.075*u**1.6,zz],-1)
H["ramp"]=sheet(ramp,np.linspace(0,1,14),np.linspace(0,1,10),"carbonpaint")
wl=U.cut(sd["nostril"]-.034,0,0,"black"); d=np.clip((1.84-wl.V[:,0])/.5,0,1); wl.V=wl.V-[0,1,0]*(.085+.03*np.sin(d*np.pi))[:,None]; H["nostrilwell"]=wl
F_=[]
for k,xx in enumerate((1.60,1.49,1.38)): F_.append(sheet(lambda u,v,xx=xx:np.stack([xx-.055*u,np.interp(xx,[1.38,1.6],[.785,.74])-.012-.065*u,.17+.05*(1.6-xx)/.2+(.19-.06*(1.6-xx)/.2)*v],-1),np.linspace(0,1,5),np.linspace(0,1,6),"gloss"))
H["vanes"]=join(F_)

# --- lettering, laid onto the bodywork
def letters(text,size,y0,mat,lift_=.0012,track=1.0):
    from fontTools.ttLib import TTFont; import os
    if not os.path.exists("rubik.ttf"):
        from fontTools.varLib import instancer; f=TTFont("../../assets/rubik.woff2"); f=instancer.instantiateVariableFont(f,{"wght":700}); f.flavor=None; f.save("rubik.ttf")
    c=bpy.data.curves.new("t","FONT"); c.body=text; c.font=bpy.data.fonts.load(os.path.abspath("rubik.ttf")); c.size=size; c.align_x="CENTER"; c.space_character=track; c.resolution_u=4; o=bpy.data.objects.new("t",c); bpy.context.collection.objects.link(o); m=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); T=np.array([v.co[:2] for v in m.vertices]); Fc=np.array([t.vertices[:] for t in m.loop_triangles]); bpy.data.objects.remove(o)
    pts=np.column_stack([-T[:,0],T[:,1]+y0]); best=[]
    for S_ in (U,Q):   # whichever skin is furthest back at that height
        L=[]
        for a,b in pts: h=S_.bvh.ray_cast((-4,b,abs(a)),(1,0,0)); L.append(((h[0][0],h[0][1],h[0][2]*(1 if a>=0 else -1)),(h[1][0],h[1][1],h[1][2]*(1 if a>=0 else -1))) if h[0] is not None else ((9,0,0),(0,0,0)))
        best.append(L)
    V=[];N=[]
    for p,q in zip(*best): k=p if p[0][0]<q[0][0] else q; n=np.array(k[1]); n=n if n[0]<0 else -n; V.append(np.array(k[0])+n*lift_); N.append(n)
    V,N=np.array(V),np.array(N); f=np.cross(V[Fc[0][1]]-V[Fc[0][0]],V[Fc[0][2]]-V[Fc[0][0]]); Fc=Fc if f@N[Fc[0][0]]>0 else Fc[:,::-1]; return Mesh(V,N,Fc,mat)
bpy.context.view_layer.update()
W["script"]=letters("PORSCHE",.058,.699,"chrome",.002,1.75); W["badge"]=letters("GT3 RS",.040,.588,"chrome",.002,1.25); W["platetext"]=letters("BRYANT",.075,.452,"ink",-.0128,1.05)
# a simple shield on the nose
p0,n0=[np.array(q) for q in U.bvh.ray_cast((1.985,3,0),(0,-1,0))[:2]]; n0=n0 if n0[1]>0 else -n0; p0=P['hood'].V[np.argmin(np.linalg.norm(P['hood'].V*[1,0,1]-[1.985,0,0],axis=1))]*[1,1,0]+n0*.0045; fw=np.array([n0[1],-n0[0],0]); sd3=np.array([0,0,1.])
def patch(pts,h,mat): q=np.asarray(pts,float); f=ear(q); T=np.vstack([p0+n0*h_+q[:,:1]*sd3-q[:,1:]*fw for h_ in (0,h)]); m=len(q); return auto(T,outward(T,np.vstack([f[:,::-1],f+m,quads(2,m,False,True)])),mat,30)
sh=smooth([(-.023,.028),(0,.031),(.023,.028),(.024,0),(.017,-.018),(0,-.031),(-.017,-.018),(-.024,0)],corners=(0,2,5),n=40); G_=[patch(sh,.0035,"yellow")]
for sx in (1,-1):
    a=lambda L:[(u*sx,v) for u,v in L]
    G_+=[patch(a([(.0025,y0),(.020,y0),(.020,y0+.0045),(.0025,y0+.0045)]),.0042,m_) for y0,m_ in ((.017,"redcover"),(.009,"black"))] if sx>0 else [patch(a([(.0025,y0),(.0145,y0),(.016,y0+.0045),(.0025,y0+.0045)]),.0042,m_) for y0,m_ in ((-.012,"redcover"),(-.004,"black"))]
W["crest"]=join(G_)
