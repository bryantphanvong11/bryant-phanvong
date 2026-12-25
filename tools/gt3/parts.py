from panels import *
from prims import *
from wheels import *
H={}      # mirrored to both sides
W={}      # one of each, given whole
W_=lambda n,m:W.__setitem__(n,m)
# --- wheels and brakes
for tag,f,xw,yw,zo in (("F",True,FX,.35,.925),("R",False,RX,.367,.945)):
    for k,m in wheel(f).items(): H[f"{k}{tag}"]=copy(m,(xw,yw,zo))
    for k,m in brake(f).items(): H[f"{k}{tag}"]=copy(turn(m,198),(xw,yw,zo-.125))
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
for k in ("mirror","mirrorglass"): H[k].V=H[k].V+[-.055,-.004,-.035]
q=H["mirrorfoot"]; t_=np.clip((q.V[:,2]-.835)/.115,0,1)[:,None]; q.V=q.V+np.array([-.055,-.004,-.035])*t_
# --- door handle
P_=spline([(-.196,.703,.880),(-.215,.706,.897),(-.30,.716,.907),(-.39,.727,.903),(-.412,.730,.886)],24); H["handle"]=sweep(P_,rrect(.014,.032,.0065,5),"paint",up=(0,1,0),scale=np.stack([np.ones(24),.75+.35*np.sin(np.linspace(0,np.pi,24))],-1),fixed=True)
# --- lamps: projector, light blades and a ring
def lampcore():
    # one projector in the middle and a light in each corner, set into a dark housing
    c=np.array([1.668,.672,.672]); ax=lambda m:turn(m,24,"z")
    H["projector"]=copy(ax(join([lathe([(.047,-.045),(.049,-.004),(.046,.004),(.041,.004),(.038,-.004),(.036,-.040)],mat="chrome",seg=48,axis="x"),lathe([(.060,-.045),(.060,-.020),(.052,-.014),(.050,-.045)],mat="gloss",seg=48,axis="x")])),c)
    H["bulb"]=copy(ax(lathe([(.0365*np.cos(a),-.006+.022*np.sin(a)) for a in np.linspace(0,np.pi/2,12)],mat="lamp",seg=40,axis="x")),c)
    B_=[]; E_=[]
    for dy,dz in ((.058,-.060),(.058,.060),(-.060,-.060),(-.060,.060)):
        q=np.array([-.010,dy,dz]); E_.append(copy(ax(lathe([(.027,-.030),(.0275,.002),(.025,.006),(.0215,.004),(.019,-.008)],q,"x","chrome",32)),c)); B_.append(copy(ax(lathe([(.0195*np.cos(a),-.007+.011*np.sin(a)) for a in np.linspace(0,np.pi/2,8)],q,"x","lamp",28)),c))
    H["ledhousing"]=join(E_); H["ledbars"]=join(B_)
lampcore()
# --- wipers, washer
w=[]
for z0,z1 in ((-.32,.30),(.10,.62)):
    a=np.array([[xx,0,zz] for xx,zz in zip(np.linspace(.90,.875,14)-.02*np.linspace(-1,1,14)**2,np.linspace(z0,z1,14))]); L=U.lift(a[:,[0,2]],"top"); w.append(sweep(L+[0,.012,0],rrect(.008,.012,.003,2),"black",up=(0,1,0))); w.append(tube(np.array([L[6]+[.0,.022,0],L[4]+[.012,.018,-.02],L[1]+[.022,.002,-.05]]),.0055,"black",8))
W["wiperL"]=join(w[2:]); W["wiperR"]=join(w[:2])
# --- splitter, skirts, side blades, diffuser
def lip(pts,y0,y1,back,mat="satin",half=True):
    q=smooth(pts,False,70); q=np.vstack([q*[1,-1],q[::-1]])[::1] if False else np.vstack([q[::-1]*[1,-1],q[1:]]); inner=np.array([(back,q[-1][1]),(back,q[0][1])]); return plate(np.vstack([q,inner]),y0,y1,"xz",mat,.003)
E1=[(2.225,0),(2.217,.24),(2.182,.42),(2.100,.61),(1.98,.765),(1.86,.86),(1.74,.92),(1.625,.945)]
W["splitter"]=join([lip(E1,.146,.158,1.60),lip([(a-.022,b*.985) for a,b in E1],.170,.177,1.70)])
H["sideblade"]=plate(smooth([(.885,.50),(.785,.515),(.748,.46),(.738,.30),(.74,.14),(.905,.125),(.880,.22),(.872,.36)],corners=(0,1,4,5),n=60),.905,.922,"xy","satin",.004)
H["skirtblade"]=plate(smooth([(.80,.80),(.80,.945),(.60,.962),(0,.955),(-.55,.962),(-.76,.945),(-.80,.80)],corners=(0,1,5,6),n=60),.122,.136,"xz","satin",.004)
H["skirtfin"]=sweep(spline([(.76,.150,.905),(.55,.185,.915),(.42,.200,.915),(-.45,.180,.918),(-.62,.205,.918),(-.76,.215,.915)],40),rrect(.006,.022,.002,2),"gloss",fixed=True)
W["diffuser"]=sheet(lambda u,v:np.stack([-1.60-(.585-.12*(np.abs(v)/.76)**3)*u,.118+.062*u**1.7+.012*(np.abs(v)/.76)**4*u,v],-1),np.linspace(0,1,16),np.linspace(-.76,.76,33),"black",two=.006)
for k,z0 in enumerate((.135,.300,.455,.600)):
    e=.035*(z0/.6)**2; H[f"dfin{k}"]=plate(smooth([(-1.78+e,.135),(-2.09+e,.168),(-2.188+e,.190),(-2.205+e,.250),(-2.185+e,.345-.03*(z0/.6)**2),(-2.05+e,.335)],corners=(0,2,4,5),n=30),z0-.004,z0+.004,"xy","gloss",.002)
W["exhaustframe"]=join([plate(rrect(.300,.150,.045,6)+[0,.300],-2.180,-2.115,"zy","black",.006)])
# --- tail: ducktail, plate, exhaust
Z=np.linspace(-.60,.60,49); T_=[]      # the ducktail grows out of the lid instead of sitting on it
for q in Z:
    k=np.clip(1-(abs(q)/.60)**4,0,1)**.8; dx=.150*(abs(q)/.6)**2.6; xs=np.array([-1.80,-1.90,-2.00,-2.07])+dx; g=U.lift([(xx,q) for xx in (*xs,xs[3]-.032)],"top")[:,1]; e=g[3]+.098*k
    T_.append(np.array([(xs[0],g[0]-.003,q),(xs[1],g[1]+.012*k,q),(xs[2],g[2]+.046*k,q),(xs[3],g[3]+.084*k,q),(xs[3]-.045,e-.002,q),(xs[3]-.052,e-.006*k,q),(xs[3]-.050,e-.013*k,q),(xs[3]-.032,g[4]-.002,q),(xs[3]-.012,g[3]-.022,q),(xs[1],g[1]-.02,q)]))
W["ducktail"]=loft(T_,"paint",ang=42)
ex=[]
for n_,q in (("R",-.062),("L",.062)): W["tip"+n_]=join([lathe([(.052,-2.05),(.053,-2.262),(.0525,-2.278),(.050,-2.281),(.047,-2.276),(.046,-2.12),(0,-2.12)][::-1],(.040,.300,q),"x","rad",48),lathe([(.0445,-2.13),(.0445,-2.262),(.0425,-2.262),(.0425,-2.13)],(.040,.300,q),"x","gloss",40,closed=True)])
# --- rear wing: main plane, flap, end plates, swan necks
def foil(x0,y0,c,th,cam,n=22):
    t=(1-np.cos(np.linspace(0,np.pi,n)))/2; th_=5*th*(.2969*np.sqrt(t)-.126*t-.3516*t**2+.2843*t**3-.1036*t**4); cl=cam*(t**2.0); up=np.stack([x0-c*t,y0+cl+th_],-1); dn=np.stack([x0-c*t,y0+cl-th_],-1); return np.vstack([up,dn[-2:0:-1]])
def span(x0,y0,c,th,cam,L,dip,mat):
    S=[]
    for q in np.linspace(-L,L,49): k=np.clip((abs(q)-.30)/.30,0,1); k=k*k*(3-2*k); f=foil(x0+.03*(1-k),y0-dip*(1-k),c+.03*(1-k),th,cam); S.append(np.column_stack([f,np.full(len(f),q)]))
    return loft(S,mat,ang=50)
W["wingmain"]=span(-1.775,1.204,.265,.070,.040,.858,.022,"paint"); W["wingflap"]=span(-1.985,1.266,.170,.075,.036,.856,.010,"carbon")
H["endplate"]=plate(smooth([(-1.672,1.087),(-1.690,1.220),(-1.735,1.244),(-2.110,1.334),(-2.178,1.320),(-2.180,1.232),(-1.985,1.094)],corners=(0,1,3,5,6),n=80),.858,.871,"xy","gloss",.004)
def neck():
    c=spline([(-1.555,.950),(-1.640,1.045),(-1.750,1.172),(-1.808,1.260),(-1.848,1.296),(-1.925,1.314),(-2.050,1.324),(-2.140,1.322)],60); t=np.gradient(c,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); n=np.stack([-t[:,1],t[:,0]],-1); s=np.linspace(0,1,60); w=np.interp(s,[0,.12,.5,.68,.85,1],[.062,.040,.032,.027,.020,.010]); return np.vstack([c+n*w[:,None],(c-n*w[:,None])[::-1]])
nk=neck(); ZN=.305; H["neck"]=join([plate(nk,ZN-.009,ZN+.009,"xy","gloss",.003),plate([(-1.49,.935),(-1.77,.935),(-1.73,.965),(-1.54,.980)],ZN-.032,ZN+.032,"xy","gloss",.004)])
H["neckstay"]=plate([(-1.700,.955),(-1.745,.955),(-1.845,1.244),(-1.822,1.250)],ZN-.007,ZN+.007,"xy","gloss",.002)
H["drs"]=join([box(-1.945,1.274,ZN,.075,.034,.032,"black"),tube([(-1.955,1.267,ZN),(-2.06,1.294,ZN)],.006,"metal",10)])
H["neckbolts"]=join([lathe([(0,.0035),(.007,.0035),(.007,-.0005)][::-1],(a,b,ZN+.0088),"z","metal",12) for a,b in ((-1.853,1.285),(-1.945,1.313),(-2.045,1.318),(-1.60,1.02),(-1.70,1.15))])
# --- roof fins
L=U.lift([(xx,.452+.02*np.clip((-xx-.55)/.4,0,1)) for xx in np.linspace(-.50,-.93,16)],"top"); r=np.sin(np.linspace(0,1,16)**.7*np.pi*.62); H["rooffin"]=loft([np.array([p+[0,-.004,-.007],p+[0,.036*k,-.003],p+[0,.036*k,.003],p+[0,-.004,.007]]) for p,k in zip(L,r)],"gloss",ang=30)
# --- hood lips that lift the air out of the nostrils, and their ducts
def ramp(u,v):
    zz=.095+.225*v+.01*u; xx=1.835-.19*u; top=np.interp(xx,[1.2,1.4,1.68,1.835,1.93],[.815,.783,.720,.688,.652]); return np.stack([xx,top+.016*np.sin(np.clip(u*1.2,0,1)*np.pi)*(1-u)-.075*u**1.6,zz],-1)
H["ramp"]=sheet(ramp,np.linspace(0,1,14),np.linspace(0,1,10),"paint")
wl=U.cut(sd["nostril"]-.034,0,0,"black"); d=np.clip((1.84-wl.V[:,0])/.5,0,1); wl.V=wl.V-[0,1,0]*(.085+.03*np.sin(d*np.pi))[:,None]; H["nostrilwell"]=wl
F_=[]
for k,xx in enumerate((1.55,1.42)): F_.append(sheet(lambda u,v,xx=xx:np.stack([xx-.055*u,np.interp(xx,[1.38,1.6],[.785,.74])-.012-.065*u,.17+.05*(1.6-xx)/.2+(.19-.06*(1.6-xx)/.2)*v],-1),np.linspace(0,1,5),np.linspace(0,1,6),"gloss"))
H["vanes"]=join(F_)

# --- lettering, laid onto the bodywork
def glyphs(text,size,track=1.0,off=0,shear=0):
    from fontTools.ttLib import TTFont; import os
    if not os.path.exists("rubik.ttf"):
        from fontTools.varLib import instancer; f=TTFont("../../assets/rubik.woff2"); f=instancer.instantiateVariableFont(f,{"wght":700}); f.flavor=None; f.save("rubik.ttf")
    c=bpy.data.curves.new("t","FONT"); c.body=text; c.font=bpy.data.fonts.load(os.path.abspath("rubik.ttf")); c.size=size; c.align_x="CENTER"; c.space_character=track; c.resolution_u=4; c.offset=off; c.shear=shear; o=bpy.data.objects.new("t",c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    m=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); T=np.array([v.co[:2] for v in m.vertices]); F=np.array([t.vertices[:] for t in m.loop_triangles]); bpy.data.objects.remove(o); return T,F
def face(V,N,F,mat): f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); w=np.einsum("ij,ij->i",f,N[F[:,0]])<0; F=F.copy(); F[w]=F[w][:,::-1]; return Mesh(V,N,F,mat)
def letters(text,size,y0,mat,lift_=.0012,track=1.0,off=0,shear=0,x0=0):
    T,F=glyphs(text,size,track,off,shear); V=[];N=[]
    for a,b in np.column_stack([x0-T[:,0],T[:,1]+y0]):
        best=None      # whichever skin is furthest back at that height
        for S_ in (U,Q):
            h=S_.bvh.ray_cast((-4,b,abs(a)),(1,0,0))
            if h[0] is not None and (best is None or h[0][0]<best[0][0]): best=h
        n=np.array(best[1])*[1,1,1 if a>=0 else -1]; n=n if n[0]<0 else -n; V.append(np.array([best[0][0],best[0][1],best[0][2]*(1 if a>=0 else -1)])+n*lift_); N.append(n)
    return face(np.array(V),np.array(N),F,mat)
def sideletters(text,x0,x1,y0,h,mat,lift_,off,sg,shear=.22):   # sg 1: the car's left, where the front is on the reader's left
    T,F=glyphs(text,1.0,1.06,0,shear); a,b=T.min(0),T.max(0); T,F=glyphs(text,1.0,1.06,off,shear); T=(T-a)/(b-a); V=[];N=[]
    for u,v in T:
        x_=x0+(x1-x0)*u; hh=U.bvh.ray_cast((x_ if sg<0 else x0+x1-x_,y0+h*v-.012*(x_-x0),3),(0,0,-1)); n=np.array(hh[1]); n=n if n[2]>0 else -n; V.append((np.array(hh[0])+n*lift_)*[1,1,sg]); N.append(n*[1,1,sg])
    return face(np.array(V),np.array(N),F,mat)
bpy.context.view_layer.update()
W["script"]=letters("PORSCHE",.037,.7465,"plate",.0012,1.9); W["badge"]=letters("GT3 RS",.040,.700,"accent",.0014,1.15,0,.25)
W["platetext"]=letters("BRYANT",.112,.4615,"ink",.0012,1.10,0,0,-.018)
pq=Q.sd(np.array([(-.5,.557),(.258,.557),(.262,.553),(.262,.447),(.258,.443),(-.5,.443)]),"back",(Q.V[:,0]<-2)|(Q.V[:,2]<.7)); qp=Q.cut(pq,0,.010,"plate"); W["plate"]=join([qp,flip(qp)]); eu=np.maximum(pq+.004,.222-Q.V[:,2]); W["platebluepatch"]=Q.cut(eu,0,0,"plateblue").shift(.0010)
# the front plate sits on the nose, flat, tipped back a little
def frontplate():
    T,F=glyphs("BRYANT",.112,1.10); c=np.array([2.232,.452,0]); G=[plate(rrect(.524,.112,.008,3),-.004,.004,"zy","plate",.001)]; z=np.full(len(T),.0052)
    G.append(face(np.column_stack([z,T[:,1]-.0385,T[:,0]+.018]),np.tile([1.,0,0],(len(T),1)),F,"ink")); b=rrect(.036,.104,.004,2)+[-.238,0]; f=ear(b); G.append(face(np.column_stack([np.full(len(b),.0050),b[:,1],b[:,0]]),np.tile([1.,0,0],(len(b),1)),f,"plateblue"))
    G[1].V[:,2]*=1; m=join(G); return m,c
fp,c_=frontplate(); W["frontplate"]=copy(turn(fp,8,"z"),c_); W["platebracket"]=copy(turn(plate(rrect(.40,.085,.01,3),-.045,-.004,"zy","black",.004),8,"z"),c_)
sp=P.pop("stripe")
for n_,sg in (("L",1),("R",-1)):
    W["gt3"+n_]=join([sp if sg>0 else flip(sp),sideletters("GT3 RS",-.575,.528,.312,.112,"accent",.0019,.012,sg),sideletters("GT3 RS",-.575,.528,.312,.112,"paint",.0028,-.012,sg)])
W["fuelflap"]=flip(join([W0["fuelflap"],W0["fuelgap"]]))
# a simple shield on the nose
p0,n0=[np.array(q) for q in U.bvh.ray_cast((1.985,3,0),(0,-1,0))[:2]]; n0=n0 if n0[1]>0 else -n0; p0=P['hood'].V[np.argmin(np.linalg.norm(P['hood'].V*[1,0,1]-[1.985,0,0],axis=1))]*[1,1,0]+n0*.0045; fw=np.array([n0[1],-n0[0],0]); sd3=np.array([0,0,1.])
def patch(pts,h,mat): q=np.asarray(pts,float); f=ear(q); T=np.vstack([p0+n0*h_+q[:,:1]*sd3-q[:,1:]*fw for h_ in (0,h)]); m=len(q); return auto(T,outward(T,np.vstack([f,f[:,::-1]+m,quads(2,m,False,True)])),mat,30)
sh=smooth([(-.023,.028),(0,.031),(.023,.028),(.024,0),(.017,-.018),(0,-.031),(-.017,-.018),(-.024,0)],corners=(0,2,5),n=40); G_=[patch(sh,.0035,"yellow")]
for sx in (1,-1):
    a=lambda L:[(u*sx,v) for u,v in L]
    G_+=[patch(a([(.0025,y0),(.020,y0),(.020,y0+.0045),(.0025,y0+.0045)]),.0042,m_) for y0,m_ in ((.017,"redcover"),(.009,"black"))] if sx>0 else [patch(a([(.0025,y0),(.0145,y0),(.016,y0+.0045),(.0025,y0+.0045)]),.0042,m_) for y0,m_ in ((-.012,"redcover"),(-.004,"black"))]
W["crest"]=join(G_)
