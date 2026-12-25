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
 "nostril":smooth([(1.825,.075),(1.842,.20),(1.832,.325),(1.78,.355),(1.60,.362),(1.42,.378),(1.31,.372),(1.285,.33),(1.40,.245),(1.62,.145)],corners=(0,2,7)),
 "lamp":smooth([(1.884,.668),(1.862,.612),(1.80,.574),(1.70,.556),(1.60,.560),(1.525,.590),(1.485,.648),(1.497,.712),(1.545,.762),(1.62,.792),(1.71,.792),(1.80,.762),(1.86,.718)]),
 "screen":smooth([(.905,-.45),(.902,.2),(.885,.4),(.848,.56),(.785,.665),(.70,.722),(.60,.712),(.45,.652),(.257,.583),(.135,.535),(.122,.505),(.156,.415),(.20,.209),(.212,-.45)],corners=(0,5,13,9)),
 "backlight":smooth([(-.80,-.45),(-.80,.25),(-.835,.41),(-.92,.462),(-1.15,.442),(-1.36,.392),(-1.44,.32),(-1.475,.18),(-1.48,-.45)],corners=(0,8)),
 "door":smooth([(.30,.96),(.600,.8755),(.655,.861),(.738,.765),(.737,.617),(.757,.56),(.752,.45),(.717,.278),(.356,.287),(.036,.292),(-.168,.326),(-.318,.413),(-.45,.559),(-.484,.704),(-.468,.795),(-.444,.852),(-.455,.93),(-.46,1.0)],corners=(0,1,2,4,7,17)),
 "dlo":smooth([(.612,.866),(.457,.935),(.321,1.018),(.139,1.118),(-.018,1.180),(-.171,1.209),(-.40,1.214),(-.66,1.186),(-.90,1.125),(-1.09,1.045),(-1.165,1.0),(-1.16,.980),(-1.04,.962),(-.908,.950),(-.60,.930),(-.394,.916),(-.019,.892),(.30,.876)],corners=(0,)),
 "intake":smooth([(-.643,.591),(-.651,.683),(-.677,.774),(-.735,.832),(-.835,.853),(-.900,.833),(-.905,.775),(-.866,.70),(-.80,.625),(-.72,.575)]),
 "rail":smooth([(.16,.55),(.10,.518),(-.024,.492),(-.175,.470),(-.5,.452),(-.8,.462),(-.95,.49)],False),
 "louver":smooth([(1.355,.728),(1.325,.808),(1.17,.836),(1.05,.838),(1.075,.79),(1.01,.742),(.905,.64),(1.0,.70),(1.18,.757)],corners=(0,1,3,4,6)),
 "lid":smooth([(-1.545,-.45),(-1.545,.35),(-1.60,.44),(-1.80,.50),(-1.99,.52),(-2.02,.45),(-2.035,-.45)],corners=(0,6)),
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
P["hood"]=U.cut(mx(sd["hood"],-sd["nostril"],-sd["screen"]-.004),.0018,mat="carbonpaint")
P["fender"]=U.cut(mx(ahead,-sd["hood"],-sd["lamp"],-sd["louver"],-sd["screen"]-.004,holes),.0018)
P["door"]=U.cut(mx(sd["door"],-sd["dlo"],holes),.0018)
P["roof"]=U.cut(sd["roof"],.0018,mat="carbonpaint")
P["quarter"]=U.cut(mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],-sd["roof"],-sd["intake"],-sd["lid"],holes),.0018)
P["lid"]=U.cut(sd["lid"],.0018)
P["screen"]=U.cut(sd["screen"],.004,0,"glass").shift(-.004)
P["backlight"]=U.cut(sd["backlight"],.004,0,"glass").shift(-.004)
P["window"]=U.cut(sd["dlo"],.010,0,"glass").shift(-.012)
fx,fy,fz=B.V.T; qx,qy,qz=Q.V.T
# rear bumper seam: everything behind the wheel and below it belongs to the bumper
seam=np.interp(-x,[1.5,1.7,1.86,1.96,2.03,2.08,2.3],[.608,.622,.638,.645,.648,.652,.66]); behind=np.where((x<-1.30)&side,y-seam,9)
OUT["mouth"]=smooth([(-.5,.437),(-.25,.437),(0,.437),(.25,.437),(.45,.4355),(.60,.430),(.712,.418),(.733,.36),(.752,.25),(.775,.10),(-.5,.10)],corners=(0,6,9,10))
OUT["blade"]=smooth([(1.55,.507),(1.705,.497),(1.745,.46),(1.80,.30),(1.852,.10),(1.55,.10)],corners=(0,2,4,5))
sd["mouth"]=B.sd(OUT["mouth"],"front",(B.V[:,0]>1.9)|(B.V[:,2]<.8)); sd["blade"]=B.sd(OUT["blade"],"side",B.V[:,2]>.6)
nosearch=-disc(B,FX,.35,.392); P["nose"]=B.cut(mx(nosearch,.185-fy,-sd["mouth"],-sd["blade"]),.0015,.03)
P["blade"]=B.cut(mx(nosearch,.15-fy,sd["blade"]),.001,.03,"gloss").shift(.006)
OUT["diffuser"]=smooth([(-.5,.372),(.265,.372),(.285,.366),(.415,.292),(.435,.286),(.70,.272),(.735,.255),(.755,.215),(.765,.08),(-.5,.08)],corners=(0,1,2,3,4,5,7,8,9))
OUT["outlet"]=smooth([(-1.735,.545),(-1.80,.562),(-1.872,.552),(-1.915,.32),(-1.895,.20),(-1.80,.17),(-1.775,.33)],corners=(0,2,5))
sd["diffuser"]=Q.sd(OUT["diffuser"],"back",(Q.V[:,0]<-1.95)|(Q.V[:,2]<.8)); sd["outlet"]=Q.sd(OUT["outlet"],"side",Q.V[:,2]>.6)
rec=Q.sd(smooth([(-.5,.566),(.186,.566),(.200,.552),(.188,.404),(.172,.390),(-.5,.390)],corners=(0,1,2,3,4,5)),"back",(Q.V[:,0]<-2)|(Q.V[:,2]<.7)); P["tail"]=Q.cut(mx(-disc(Q,RX,.367,.405),.2-qy,-sd["diffuser"],-sd["outlet"],-rec),.0015,.03); P["recess"]=Q.cut(rec-.003,0,0,"paint").shift(-.024)
lampz=np.clip((np.abs(z)-.50)/.26,0,1); lampz=lampz*lampz*(3-2*lampz); barline=np.abs(y-.768-.022*np.clip(np.abs(z)/.8,0,1.1)**2)-(.0085+.0175*lampz); bar=mx(barline,x+1.665); below=mx(np.abs(y-.693)-.010,x+1.93)
def Uc(f,*a,**k): return U.cut(mx(f,behind*-1),*a,**k)
P["fender"]=U.cut(mx(ahead,-sd["hood"],-sd["lamp"],-sd["louver"],-sd["screen"]-.004,holes),.0015)
P["quarter"]=Uc(mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],-sd["roof"],-sd["intake"],-sd["lid"],-bar,holes),.0015)
P["taillight"]=U.cut(bar+.005,0,.010,"red").shift(-.003); P["tailbox"]=U.cut(bar-.001,0,.020,"gloss").shift(-.0065)
cells=mx(bar+.006,np.minimum(np.abs((np.abs(z)-.52)/.052%1-.5)*.052-.0016,np.abs(y-.768-.022*np.clip(np.abs(z)/.8,0,1.1)**2)-.0016),.53-np.abs(z)); P["tailcells"]=U.cut(cells,0,0,"gloss").shift(-.0022)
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
    P["arch"+n]=U.cut(g,0,.012,"paint",.003).shift(.0065)
fin1=U.sd(smooth([(1.372,.716),(1.330,.806),(1.262,.822),(1.200,.832),(1.208,.80),(1.248,.752),(1.30,.733)],corners=(0,1,3,5)),"side",U.v>4.9); fin2=U.sd(smooth([(1.158,.835),(1.082,.839),(1.100,.79),(1.112,.757),(1.17,.762),(1.186,.77)],corners=(0,1,3,5)),"side",U.v>4.9)
P["fin1"]=U.cut(fin1,0,.016).shift(.001); P["fin2"]=U.cut(fin2,0,.016).shift(-.002)
P["louvrewell"]=U.cut(mx(sd["louver"]-.01,-archF-.0),0,0,"black").shift(-.030)
t=np.clip((-.62-x)/.28,0,1); w=U.cut(sd["intake"]-.006,0,0,"carbon"); d=np.clip((-.62-w.V[:,0])/.28,0,1); w.V=w.V-w.N*(.012+.075*d**1.3)[:,None]; w.V[:,0]+=0; P["duct"]=w
P["ductrim"]=U.cut(mx(sd["intake"]-.0,-sd["intake"]-.010),0,.05,"paint").shift(-.0005)
P["skirt"]=U.cut(mx(low+.001,.150-y,-disc(U,FX,.35,.40),-disc(U,RX,.367,.415),np.abs(x+.06)-.80),0,.02,"gloss").shift(-.012)
lb=U.cut(sd["lamp"]-.004,0,0,"bowl"); e=np.clip(-sd["lamp"][KD(U.V).query(lb.V)[1]]/.075,0,1); lb.V=lb.V-lb.N*(.012+.056*(e*(2-e)))[:,None]; lb=auto_(lb); P["lampbowl"]=lb; P["lampring"]=U.cut(mx(sd["lamp"]+.012,-sd["lamp"]-.018),0,.006,"chrome").shift(-.006); P["lampwall"]=U.cut(mx(sd["lamp"]-.002,-sd["lamp"]-.010),0,.055,"gloss").shift(-.006)
gr=B.sd(smooth([(-.5,.362),(-.25,.362),(0,.362),(.2,.362),(.36,.361),(.418,.352),(.446,.328),(.462,.28),(.476,.235),(.460,.212),(.40,.205),(.2,.205),(0,.205),(-.25,.205),(-.5,.205)],corners=(0,14)),"front",B.V[:,0]>1.8); 
def dish(f,mat):  # the mouth sinks in smoothly from its edge
    m=B.cut(f,0,0,mat); k=KD(B.V).query(m.V)[1]; e=np.clip(-sd["mouth"][k],0,1); g=np.clip(gr[k],0,1); tt=np.clip(e/(e+g+1e-6),0,1); S=lambda q:np.clip(q,0,1)**2*(3-2*np.clip(q,0,1)); yy,zz=m.V[:,1],np.abs(m.V[:,2]); edge=np.interp(yy,[.10,.25,.36,.418,.44],[.775,.752,.733,.712,.70]); d=.006+(.030+.095*S((edge-zz)/.30))*S((.4375-.02*np.clip((zz-.45)/.25,0,1)-yy)/.040)+(.016 if mat=="mesh" else 0); V=m.V-np.stack([d*1.0,0*d,0*d],-1); T=V[m.F]; n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); N=np.zeros_like(V); [np.add.at(N,m.F[:,j],n) for j in range(3)]; N/=np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True)); c=np.abs(V[:,2])<1e-6; N[c,2]=0; m.V,m.N=V,N; return m
P["mouth"]=dish(mx(sd["mouth"]-.002,.155-fy,-gr),"gloss"); P["grille"]=dish(mx(gr,.155-fy),"mesh")
ring=dish(mx(gr-.010,-gr),"gloss"); ring.V=ring.V+[.006,0,0]; P["grilleframe"]=ring.hem(.012,.002)
drl=B.sd(smooth([(.475,.424),(.60,.418),(.698,.409),(.707,.394),(.60,.397),(.485,.404)],corners=(0,2,3,5)),"front",B.V[:,0]>1.7); P["drl"]=B.cut(drl,.001,.012,"lamp").shift(-.012); P["drlbox"]=B.cut(drl-.010,0,.05,"gloss").shift(-.015)
P["diffback"]=Q.cut(mx(sd["diffuser"]-.01,.14-qy),0,0,"black").shift(-.05); P["outletback"]=Q.cut(mx(sd["outlet"]-.004,.16-qy),0,0,"black").shift(-.035)
P["doorcard"]=U.cut(mx(sd["door"]+.02,-sd["dlo"],.30-y),0,0,"tan").shift(-.085)
P["headliner"]=U.cut(np.minimum(sd["roof"],mx(-ahead,-sd["door"],-sd["dlo"],-sd["screen"],-sd["backlight"],.90-y,-1.4-x)),0,0,"cloth").shift(-.022)

pl=Q.sd(rr:=np.array([(-.5,.552),(.147,.552),(.154,.545),(.154,.411),(.147,.404),(-.5,.404)]),"back",(Q.V[:,0]<-2)|(Q.V[:,2]<.7)); P["plate"]=Q.cut(pl,0,.006,"plate").shift(-.014)
vent=U.sd(smooth([(-1.572,-.45),(-1.572,.31),(-1.60,.34),(-1.735,.36),(-1.76,.33),(-1.765,-.45)],corners=(0,5)),"top",top)
P["lid"]=U.cut(mx(sd["lid"],-vent),.0015); P["lidmesh"]=U.cut(vent-.006,0,0,"mesh").shift(-.022)
sl=[U.cut(mx(vent,np.abs(x+q)-.008),0,.008,"gloss").shift(-.004) for q in (1.602,1.642,1.682,1.722)]; P["lidslats"]=join(sl)
hr=U.sd(smooth([(-.180,.700),(-.225,.732),(-.33,.750),(-.415,.745),(-.425,.722),(-.36,.690),(-.25,.678)]),"side",side); P["door"]=U.cut(mx(sd["door"],-sd["dlo"],-hr,holes),.0015); hw=U.cut(hr-.004,0,0,"paint"); e=np.clip(-hr[KD(U.V).query(hw.V)[1]]/.03,0,1); hw.V=hw.V-hw.N*(.020*(e*e*(3-2*e)))[:,None]; P["handlecup"]=hw

# the hood's raised spine, which runs back from between the outlets
h=P["hood"]; w_=np.interp(h.V[:,0],[.90,1.10,1.285,1.40,1.62,1.825,1.95],[.52,.44,.335,.25,.15,.085,.07]); S=lambda q:np.clip(q,0,1)**2*(3-2*np.clip(q,0,1)); h.V=h.V+np.stack([0*w_,.017*S((w_+.016-np.abs(h.V[:,2]))/.036)*S((2.0-h.V[:,0])/.22)*S((h.V[:,0]-.90)/.16),0*w_],-1); P["hood"]=auto_(h,40)
tow=B.sd(smooth([(.505+.021*np.cos(a),.478+.021*np.sin(a)) for a in np.linspace(0,2*np.pi,16,endpoint=False)]),"front",B.V[:,0]>1.7); P["tow"]=B.cut(mx(tow,-tow-.0022),0,0,"black").shift(.0006)
