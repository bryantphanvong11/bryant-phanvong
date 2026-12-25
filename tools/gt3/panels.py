from kern import *
from scipy.spatial import cKDTree as KD
def auto_(m,ang=50):
    from prims import auto
    q=auto(m.V,m.F,m.mat,ang); return q
FX,RX=1.27,-1.187
U=Skin(upper,520,330); B=Skin(front,120,240); Q=Skin(rear,110,240)
x,y,z=U.V.T; side=(U.v>4.6); low=y-(.248+.03*x)          # painted down to the sill line
def disc(S,cx,cy,r): return np.where(S.V[:,2]>.45,np.hypot(S.V[:,0]-cx,S.V[:,1]-cy)-r,9)
OUT={
 "hoodside":smooth([(2.2,.44),(1.95,.425),(1.80,.425),(1.66,.455),(1.55,.515),(1.44,.57),(1.28,.612),(1.05,.655),(.86,.712)],False),
 "nostril":smooth([(1.805,.108),(1.812,.115),(1.795,.368),(1.785,.378),(1.485,.408),(1.473,.398),(1.300,.142),(1.300,.128)],corners=tuple(range(8))),
 "lamp":smooth([(1.874,.665),(1.856,.605),(1.797,.550),(1.70,.518),(1.612,.536),(1.552,.590),(1.518,.655),(1.518,.722),(1.557,.772),(1.63,.795),(1.71,.791),(1.80,.759),(1.857,.713)]),
 "screen":smooth([(.905,-.45),(.902,.2),(.885,.4),(.848,.56),(.785,.665),(.70,.722),(.60,.712),(.45,.652),(.257,.583),(.135,.535),(.122,.505),(.156,.415),(.20,.209),(.212,-.45)],corners=(0,5,13,9)),
 "backlight":smooth([(-.79,-.45),(-.79,.27),(-.82,.43),(-.90,.497),(-1.15,.500),(-1.36,.478),(-1.50,.455),(-1.525,.42),(-1.53,-.45)],corners=(0,8,7)),
 "door":smooth([(.30,.96),(.600,.8755),(.655,.861),(.738,.765),(.737,.617),(.757,.56),(.752,.45),(.717,.278),(.356,.287),(.036,.292),(-.168,.326),(-.318,.413),(-.45,.559),(-.484,.704),(-.468,.795),(-.444,.852),(-.455,.93),(-.46,1.0)],corners=(0,1,2,4,7,17)),
 "dlo":smooth([(.612,.866),(.457,.935),(.321,1.018),(.139,1.118),(-.018,1.180),(-.171,1.209),(-.40,1.214),(-.66,1.186),(-.90,1.125),(-1.09,1.045),(-1.165,1.0),(-1.16,.980),(-1.04,.962),(-.908,.950),(-.60,.930),(-.394,.916),(-.019,.892),(.30,.876)],corners=(0,)),
 "intake":smooth([(-.643,.591),(-.651,.683),(-.677,.774),(-.735,.832),(-.835,.853),(-.900,.833),(-.905,.775),(-.866,.70),(-.80,.625),(-.72,.575)]),
 "rail":smooth([(.16,.55),(.10,.518),(-.024,.492),(-.175,.470),(-.5,.452),(-.8,.462),(-.95,.49)],False),
 "louver":smooth([(1.350,.748),(1.330,.792),(1.295,.814),(1.235,.831),(1.13,.842),(1.050,.843),(1.062,.806),(1.092,.775),(1.035,.752),(.970,.714),(.882,.640),(.960,.672),(1.045,.716),(1.14,.746),(1.23,.763),(1.30,.760)],corners=(0,5,7,10)),
 "lid":smooth([(-1.540,-.45),(-1.540,.42),(-1.60,.465),(-1.80,.50),(-1.99,.52),(-2.02,.45),(-2.035,-.45)],corners=(0,6)),
}
def half(curve,back):  # turn an open edge line (x,z) into an area reaching the centre
    return np.vstack([curve,[(curve[-1][0],-.45),(curve[0][0],-.45)]])
top=(U.v<5.6)
sd={k:U.sd(OUT[k],a,w) for k,a,w in (("nostril","top",top),("lamp","top",U.v<7.6),("screen","top",U.v<5.9),("backlight","top",top),("door","side",side|(U.v>3)),("dlo","side",U.v>2),("intake","side",side),("louver","side",U.v>4.9),("lid","top",top))}
sd["hood"]=U.sd(half(OUT["hoodside"],0),"top",U.v<6); 
roofpoly=np.vstack([OUT["rail"],[(-.95,-.45),(.3,-.45),(.3,.55)]]); sd["roof"]=np.maximum(U.sd(roofpoly,"top",top),-sd["screen"]); sd["roof"]=np.maximum(sd["roof"],-sd["backlight"])
archF,archR=disc(U,FX,.35,.392),disc(U,RX,.367,.405); tail=-(U.V[:,1]-(.70-.0*x))
holes=np.maximum.reduce([-archF,-archR,-low])
mx=lambda *a:np.maximum.reduce(a)
fdoor=x-.70; splitx=np.interp(y,[.2,.278,.45,.56,.617,.765,.86,1.4],[.717,.717,.752,.757,.737,.738,.655,.655])
ahead=np.where((y<.858)&(y>.285),mx(-sd["door"],.3-x),splitx-x)
P={}
P["hood"]=U.cut(mx(sd["hood"],-sd["nostril"],-sd["screen"]-.004),.0018)
P["fender"]=U.cut(mx(ahead,-sd["hood"],-sd["lamp"],-sd["louver"],-sd["screen"]-.004,holes),.0018)
P["door"]=U.cut(mx(sd["door"],-sd["dlo"],holes),.0018)
P["roof"]=U.cut(sd["roof"],.0018)
P["quarter"]=U.cut(mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],-sd["roof"],-sd["intake"],-sd["lid"],holes),.0018)
P["lid"]=U.cut(sd["lid"],.0018)
P["screen"]=U.cut(sd["screen"],.004,0,"glass").shift(-.004)
P["backlight"]=U.cut(sd["backlight"],.004,0,"tint").shift(-.004)
wx=x+.415+(1.21-y)*.21; P["window"]=U.cut(mx(sd["dlo"],-wx+.012),.010,0,"tint").shift(-.012); P["window2"]=U.cut(mx(sd["dlo"],wx+.012),.010,0,"tint").shift(-.012)
fx,fy,fz=B.V.T; qx,qy,qz=Q.V.T
# rear bumper seam: everything behind the wheel and below it belongs to the bumper
seam=np.interp(-x,[1.5,1.7,1.86,1.96,2.03,2.08,2.3],[.608,.622,.638,.645,.648,.652,.66]); behind=np.where((x<-1.30)&side,y-seam,9)
OUT["mouth"]=smooth([(-.5,.437),(-.25,.437),(0,.437),(.25,.437),(.45,.4355),(.60,.430),(.712,.418),(.733,.36),(.752,.25),(.775,.10),(-.5,.10)],corners=(0,6,9,10))
OUT["blade"]=smooth([(1.55,.507),(1.705,.497),(1.745,.46),(1.80,.30),(1.852,.10),(1.55,.10)],corners=(0,2,4,5))
sd["mouth"]=B.sd(OUT["mouth"],"front",(B.V[:,0]>1.9)|(B.V[:,2]<.8)); sd["blade"]=B.sd(OUT["blade"],"side",B.V[:,2]>.6)
nosearch=-disc(B,FX,.35,.392); P["nose"]=B.cut(mx(nosearch,.185-fy,-sd["mouth"],-sd["blade"]),.0015,.03)
P["blade"]=B.cut(mx(nosearch,.15-fy,sd["blade"]),.001,.03,"gloss").shift(.006)
OUT["diffuser"]=smooth([(-.5,.385),(0,.385),(.30,.384),(.56,.366),(.69,.338),(.735,.29),(.75,.20),(.755,.08),(-.5,.08)],corners=(0,7,8))
OUT["outlet"]=smooth([(-1.45,.612),(-1.66,.606),(-1.752,.590),(-1.782,.50),(-1.800,.40),(-1.845,.27),(-1.885,.08),(-1.45,.08)],corners=(0,2,6,7)); OUT["lower"]=smooth([(-.5,.590),(0,.590),(.40,.587),(.60,.573),(.70,.552),(.765,.505),(.812,.415),(.845,.320),(.890,.240),(.925,.08),(-.5,.08)],corners=(0,9,10))
sd["diffuser"]=Q.sd(OUT["diffuser"],"back",(Q.V[:,0]<-1.95)|(Q.V[:,2]<.8)); sd["outlet"]=Q.sd(OUT["outlet"],"side",Q.V[:,2]>.6)
rec=Q.sd(smooth([(-.5,.570),(.272,.570),(.280,.562),(.280,.438),(.272,.430),(-.5,.430)],corners=(0,1,2,3,4,5)),"back",(Q.V[:,0]<-2)|(Q.V[:,2]<.7)); sd["lower"]=Q.sd(OUT["lower"],"back",(Q.V[:,0]<-1.72)|(Q.V[:,2]<.8)); arch_=-disc(Q,RX,.367,.405); P["tail"]=Q.cut(mx(arch_,.2-qy,-sd["diffuser"],-sd["outlet"],-sd["lower"],-rec),.0015,.03)
refl=Q.sd(smooth([(.555,.452),(.70,.440),(.795,.424),(.803,.402),(.70,.412),(.560,.428)],corners=(0,2,3,5)),"back",(Q.V[:,0]<-1.9)|(Q.V[:,2]<.7))
P["lower"]=Q.cut(mx(sd["lower"],arch_,.2-qy,-sd["diffuser"],-sd["outlet"],-rec,-refl),.0015,.03,"satin"); P["reflector"]=Q.cut(refl,.001,.010,"red").shift(.0012); P["flare"]=Q.cut(mx(sd["outlet"],arch_,.15-qy),.001,.025,"satin").shift(.010)
P["recess"]=Q.cut(rec-.003,0,0,"satin").shift(-.018); hk=Q.sd(smooth([(.385+.020*np.cos(a),.479+.020*np.sin(a)) for a in np.linspace(0,2*np.pi,16,endpoint=False)]),"back",Q.V[:,0]<-2); P["towrear"]=Q.cut(mx(hk,-hk-.0025),0,0,"black").shift(.0008)
lampz=np.clip((np.abs(z)-.50)/.26,0,1); lampz=lampz*lampz*(3-2*lampz); barmid=.765-.010*lampz; barhalf=.0195+.0125*lampz; barline=np.abs(y-barmid)-barhalf; bar=mx(barline,x+1.665); glow=mx(np.abs(y-(barmid+barhalf-.0095))-.0042,x+1.69,bar); below=mx(np.abs(y-.693)-.010,x+1.93)
def Uc(f,*a,**k): return U.cut(mx(f,behind*-1),*a,**k)
P["fender"]=U.cut(mx(ahead,-sd["hood"],-sd["lamp"],-sd["louver"],-sd["screen"]-.004,holes),.0015)
P["quarter"]=Uc(mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],-sd["roof"],-sd["intake"],-sd["lid"],-bar,holes),.0015)
P["taillight"]=U.cut(glow,0,.006,"redlamp").shift(.0014); P["tailbox"]=U.cut(bar-.004,0,0,"gloss").shift(-.0045)
cells=mx(bar+.006,np.minimum(np.abs((np.abs(z)-.52)/.052%1-.5)*.052-.0016,np.abs(y-.768-.022*np.clip(np.abs(z)/.8,0,1.1)**2)-.0016),.53-np.abs(z)); P["tailcells"]=U.cut(mx(bar+.004,np.abs(((y-(barmid-barhalf))/.0125)%1-.5)*.0125-.0013,.50-np.abs(z),y-(barmid+barhalf-.017)),0,0,"red").shift(-.0012)
P["lens"]=U.cut(sd["lamp"],.002,0,"clear").shift(.001)
# black strips under every shut line so nothing shows through
band=lambda f,w=.016:np.abs(f)-w
seams=np.minimum.reduce([mx(band(sd["door"]),holes),band(sd["hood"]),band(sd["lid"]),band(sd["roof"]),np.where((y>.86)|(y<.285),band(splitx-x),9)]); keep=mx(-sd["dlo"]-.02,-sd["lamp"],-sd["nostril"],-sd["louver"],-sd["screen"]-.03,-sd["backlight"]-.02)
P["underseal"]=U.cut(mx(seams,keep),0,0,"black").shift(-.0125)
P["cowl"]=U.cut(mx(band(sd["screen"],.034),sd["hood"]-.05,x*-1+.6),0,0,"black").shift(-.011)
P["frit"]=U.cut(mx(sd["screen"],-sd["screen"]-.030),.004,0,"black").shift(-.0052)
P["frit2"]=U.cut(mx(sd["backlight"],-sd["backlight"]-.026),.004,0,"black").shift(-.0052)
P["trim"]=U.cut(mx(sd["dlo"],-sd["dlo"]-.013),.0015,.02,"rubber").shift(-.003)
pil=np.where(U.v>2,np.abs(x-(-.415-(1.21-y)*.21))-.027,9); P["pillar"]=U.cut(mx(pil,sd["dlo"]),.012,.006,"carbon").shift(-.0095)
# arch lips, louvres, ducts
for n,(cx,cy,r,S) in {"F":(FX,.35,.392,U),"R":(RX,.367,.405,U)}.items():
    f=disc(U,cx,cy,r+.034); g=mx(f,-disc(U,cx,cy,r-.004),-low if n=="F" else -low-9,.40-y if n=="F" else -y+.45); 
    if n=="R": g=mx(g,-behind)
    P["arch"+n]=U.cut(g,0,.012,"paint",.003).shift(.0022)
# fender vent: two blades that rise towards the back, and a tail that follows the arch
lv=sd["louver"]; dv=1.225-(y-.762)*.96; dv2=np.where(y>.775,dv-.118,-9)
P["fin1"]=U.cut(mx(lv+.001,dv-x+.002),0,.030,"satin"); P["fin2"]=U.cut(mx(lv+.001,x-dv+.003),0,.026,"satin")
def rise(m,back,L,h): v=m.V; t=np.clip(1-(v[:,0]-back(v[:,1]))/L,0,1); m.V=v+np.array([0,.72,.69])*(.0015+h*t*t)[:,None]; return auto_(m,40)
bk=lambda q:1.225-(q-.762)*.96
P["fin1"]=rise(P["fin1"],bk,.13,.026); P["fin2"]=rise(P["fin2"],lambda q:np.where(q>.772,bk(q)-.120,-9.),.105,.020)
P["louvrewell"]=U.cut(mx(sd["louver"]-.01,-archF-.0),0,0,"black").shift(-.030)
t=np.clip((-.62-x)/.28,0,1); w=U.cut(sd["intake"]-.006,0,0,"carbon"); d=np.clip((-.62-w.V[:,0])/.28,0,1); w.V=w.V-w.N*(.012+.075*d**1.3)[:,None]; w.V[:,0]+=0; P["duct"]=w
P["ductrim"]=U.cut(mx(sd["intake"]-.0,-sd["intake"]-.010),0,.05,"paint").shift(-.0005)
P["skirt"]=U.cut(mx(low+.001,.150-y,-disc(U,FX,.35,.40),-disc(U,RX,.367,.415),np.abs(x+.06)-.80),0,.02,"gloss").shift(-.012)
lb=U.cut(sd["lamp"]-.004,0,0,"suede"); e=np.clip(-sd["lamp"][KD(U.V).query(lb.V)[1]]/.075,0,1); lb.V=lb.V-lb.N*(.012+.056*(e*(2-e)))[:,None]; lb=auto_(lb); P["lampbowl"]=lb; P["lampring"]=U.cut(mx(sd["lamp"]+.013,-sd["lamp"]-.0185),0,.004,"metal").shift(-.006); P["lampwall"]=U.cut(mx(sd["lamp"]-.002,-sd["lamp"]-.010),0,.055,"black").shift(-.006)
gr=B.sd(smooth([(-.5,.362),(-.25,.362),(0,.362),(.2,.362),(.36,.361),(.418,.352),(.446,.328),(.462,.28),(.476,.235),(.460,.212),(.40,.205),(.2,.205),(0,.205),(-.25,.205),(-.5,.205)],corners=(0,14)),"front",B.V[:,0]>1.8); 
def dish(f,mat):  # the mouth sinks in smoothly from its edge
    m=B.cut(f,0,0,mat); k=KD(B.V).query(m.V)[1]; e=np.clip(-sd["mouth"][k],0,1); g=np.clip(gr[k],0,1); tt=np.clip(e/(e+g+1e-6),0,1); S=lambda q:np.clip(q,0,1)**2*(3-2*np.clip(q,0,1)); yy,zz=m.V[:,1],np.abs(m.V[:,2]); edge=np.interp(yy,[.10,.25,.36,.418,.44],[.775,.752,.733,.712,.70]); d=.006+(.030+.095*S((edge-zz)/.30))*S((.4375-.02*np.clip((zz-.45)/.25,0,1)-yy)/.040)+(.016 if mat=="mesh" else 0); V=m.V-np.stack([d*1.0,0*d,0*d],-1); T=V[m.F]; n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); N=np.zeros_like(V); [np.add.at(N,m.F[:,j],n) for j in range(3)]; N/=np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True)); c=np.abs(V[:,2])<1e-6; N[c,2]=0; m.V,m.N=V,N; return m
P["mouth"]=dish(mx(sd["mouth"]-.002,.155-fy,-gr),"gloss"); P["grille"]=dish(mx(gr,.155-fy),"mesh")
ring=dish(mx(gr-.010,-gr),"gloss"); ring.V=ring.V+[.006,0,0]; P["grilleframe"]=ring.hem(.012,.002)
drl=B.sd(smooth([(.475,.424),(.60,.418),(.698,.409),(.707,.394),(.60,.397),(.485,.404)],corners=(0,2,3,5)),"front",B.V[:,0]>1.7); P["drl"]=B.cut(drl,.001,.012,"lamp").shift(.003); P["drlbox"]=B.cut(mx(drl-.009,-drl-.004),0,.03,"gloss").shift(.001)
P["diffback"]=Q.cut(mx(sd["diffuser"]-.01,.14-qy),0,0,"black").shift(-.085)
P["doorcard"]=U.cut(mx(sd["door"]+.02,-sd["dlo"],.30-y),0,0,"cloth").shift(-.085)
P["headliner"]=U.cut(np.minimum(sd["roof"],mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],.90-y,-1.4-x)),0,0,"cloth").shift(-.022)

# fuel flap: one only, on the car's right
W0={}; ff=U.sd(smooth([(.885+.058*np.cos(a),.742+.058*np.sin(a)) for a in np.linspace(0,2*np.pi,24,endpoint=False)]),"top",U.v<7.4); W0["fuelflap"]=U.cut(ff,.001,.006).shift(.0012); W0["fuelgap"]=U.cut(mx(ff-.0016,-ff-.002),0,0,"black").shift(.0006)
vent=U.sd(smooth([(-1.572,-.45),(-1.572,.31),(-1.60,.34),(-1.735,.36),(-1.76,.33),(-1.765,-.45)],corners=(0,5)),"top",top)
P["lid"]=U.cut(mx(sd["lid"],-vent,x+1.785),.0015); P["lidtop"]=U.cut(mx(sd["lid"],-vent,-x-1.785),.0010,.012,"gloss"); P["lidmesh"]=U.cut(vent-.006,0,0,"mesh").shift(-.022)
sl=[U.cut(mx(vent,np.abs(x+q)-.008),0,.008,"gloss").shift(-.004) for q in (1.602,1.642,1.682,1.722)]; P["lidslats"]=join(sl)
hr=U.sd(smooth([(-.180,.700),(-.225,.732),(-.33,.750),(-.415,.745),(-.425,.722),(-.36,.690),(-.25,.678)]),"side",side); P["door"]=U.cut(mx(sd["door"],-sd["dlo"],-hr,holes),.0015); hw=U.cut(hr-.004,0,0,"paint"); e=np.clip(-hr[KD(U.V).query(hw.V)[1]]/.03,0,1); hw.V=hw.V-hw.N*(.020*(e*e*(3-2*e)))[:,None]; P["handlecup"]=hw

# hood outlets: a raised lip in front, a blade along the inside that climbs towards the back, and mesh below
nos=sd["nostril"]; q_=lambda m:KD(U.V).query(m.V)[1]; bi=np.interp(x,[1.30,1.80],[.185,.160]); S1=lambda q:np.clip(q,0,1)**2*(3-2*np.clip(q,0,1))
m=U.cut(mx(nos+.0005,1.712-x),0,.045,"satin"); t=np.clip((1.80-m.V[:,0])/.09,0,1); m.V=m.V+np.stack([0*t,.024*S1(t),0*t],-1); P["ventlip"]=auto_(m,40)
m=U.cut(mx(nos+.0005,np.abs(z)-bi),0,.050,"satin"); w=np.clip((np.abs(m.V[:,2])-.112)/.055,0,1); t=np.clip((1.79-m.V[:,0])/.42,0,1); m.V=m.V+np.stack([0*t,(.006+.040*t**.8)*w*np.clip(t*6,0,1),0*t],-1); P["ventblade"]=auto_(m,40)
m=U.cut(nos-.004,0,0,"mesh"); t=np.clip((m.V[:,0]-1.30)/.45,0,1); m.V=m.V-np.stack([0*t,.016+.050*t,0*t],-1); P["ventmesh"]=m
m=U.cut(mx(nos-.004,-nos-.003),0,.075,"black").shift(-.004); P["ventwall"]=m
# the roof dips a little down the middle
r=P["roof"]; k=S1((.215-np.abs(r.V[:,2])-.03*np.clip((-r.V[:,0]-.1)/.6,0,1))/.040)*S1((.20-r.V[:,0])/.12)*S1((r.V[:,0]+.86)/.10); r.V=r.V-np.stack([0*k,.0075*k,0*k],-1); P["roof"]=auto_(r,40)
tow=B.sd(smooth([(.505+.021*np.cos(a),.478+.021*np.sin(a)) for a in np.linspace(0,2*np.pi,16,endpoint=False)]),"front",B.V[:,0]>1.7)

# the intake: its back edge stands proud of the body, so from behind only a slit shows
def lip_(m,amt):
    v=m.V; d=np.abs(KD(U.V).query(v)[1]); f=np.abs(sd["intake"][d]); k=np.exp(-(f/.065)**2)*np.clip((-.70-v[:,0])/.14,0,1)*(v[:,2]>.5); m.V=v+np.stack([0*k,0*k,amt*k],-1); return m
del P["ductrim"]; P["quarter"]=lip_(P["quarter"],.042); P["archR"]=lip_(P["archR"],.042)
# the stripe low on the doors
stripe=U.sd(smooth([(-.667,.379),(0,.371),(.652,.361),(.637,.274),(0,.287),(-.655,.297)],corners=(0,2,3,5)),"side",side); P["stripe"]=U.cut(mx(stripe,holes),0,0,"accent").shift(.0011)
