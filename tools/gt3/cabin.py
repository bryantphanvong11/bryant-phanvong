from parts import *
def seat(z0):
    C=spline([(.24,.365),(.10,.345),(-.06,.320),(-.17,.318),(-.245,.355),(-.29,.45),(-.33,.60),(-.375,.78),(-.415,.93),(-.45,1.03),(-.468,1.09),(-.476,1.125)],60); t=np.gradient(C,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); n=np.stack([t[:,1],-t[:,0]],-1)*-1; s=np.linspace(0,1,60); wd=np.interp(s,[0,.15,.33,.42,.60,.72,.80,.86,.95,1],[.20,.215,.21,.20,.215,.205,.165,.130,.115,.085]); bo=np.interp(s,[0,.12,.30,.40,.58,.74,.84,1],[.04,.075,.085,.09,.11,.075,.03,.02])
    n=np.where((n@[0,1])[:,None]<-.0,n,n); up=np.array([1.,1.]); n=n*np.sign((n@up))[:,None]
    def f(off,shrink=0,ex=2.6):
        def g(i,v): i=i.astype(int); vv=v*1.0; b=np.abs(vv)**ex; return np.stack([C[i,0]+n[i,0]*(bo[i]*b+off),C[i,1]+n[i,1]*(bo[i]*b+off),z0+vv*(wd[i]-shrink)*(1-.10*b)],-1)
        return g
    I=np.arange(60); v=np.linspace(-1,1,33); shell=sheet(f(-.016),I,v,"carbon",two=.010); 
    pad=lambda a,b,w,th,m:sheet(lambda i,q:f(.004+0,0)(i,q*w)+np.stack([n[i.astype(int),0],n[i.astype(int),1],0*q],-1)*(th*(1-(np.abs(q)**4))*np.sin(np.clip((i-a)/(b-a),0,1)*np.pi)**.25)[...,None],np.arange(a,b+1),np.linspace(-1,1,25),m,two=.006)
    G=[shell,pad(1,21,.74,.030,"tan"),pad(24,44,.72,.028,"tan"),pad(47,58,.80,.030,"tan")]
    for q in (-1,1):
        P=np.array([f(.012)(np.array([i]),np.array([q*.90]))[0] for i in range(2,46)]); G.append(tube(P,np.interp(np.linspace(0,1,44),[0,.1,.9,1],[.010,.026,.026,.010]),"tan",12))
        G.append(tube(np.array([f(.034)(np.array([i]),np.array([q*.30]))[0] for i in range(26,43)]),.0022,"thread",6))
    G.append(box(-.02,.255,z0,.42,.05,.30,"black",.01)); return join(G)
W["seatL"]=seat(.36); W["seatR"]=seat(-.36)
# dash: hood over the dials, vents, screen; wheel; console; pedals
prof=smooth([(.93,.80),(.80,.865),(.62,.885),(.54,.868),(.515,.82),(.53,.74),(.57,.66),(.66,.60),(.93,.60)],corners=(0,8,7),n=60); D=[plate(prof,-.71,.71,"xy","cloth",.02)]
S=[]
for q in np.linspace(.17,.55,21): k=np.sin(np.pi*(q-.17)/.38)**.5; S.append(np.array([(.66,.86,q),(.62,.875+.045*k,q),(.50,.885+.045*k,q),(.485,.872+.045*k,q),(.60,.860,q)]))
D.append(loft(S,"cloth",ang=60)); D.append(plate(smooth([(.515,.80),(.52,.775),(.525,.755),(.545,.74),(.56,.79)],n=30),-.70,.70,"xy","tan",.004)); W["dash"]=join(D)
W["dials"]=join([lathe([(0,.505),(r,.505),(r,.500),(r+.004,.500),(r+.004,.53)],(0,.845,q),"x","dial",36) for q,r in ((.36,.046),(.27,.036),(.45,.036))]+[plate(rrect(.27,.11,.008,3)+[0,.80],.498,.506,"zy","screenblue",.002)])
rw=np.array([(np.cos(a),np.sin(a)) for a in np.linspace(0,TAU,73)[:-1]]); c=np.array([.335,.765,.36]); tilt=np.radians(22); ux=np.array([-np.sin(tilt)*0,0,1.]); uy=np.array([np.sin(tilt)*1.,np.cos(tilt),0]); ring=np.array([c+ux*(.178*a)+uy*(.172*max(b,-.90)) for a,b in rw]); ax=np.cross(ux,uy)
t,s_,n_=frames(np.vstack([ring,ring[:1]]),ax); sec=circle(1,12)*[.0165,.0145]; V=(ring[:,None]+s_[:-1,None]*sec[None,:,:1]+n_[:-1,None]*sec[None,:,1:]).reshape(-1,3); Rm=auto(V,outward(V,quads(72,12,True,True)),"cloth",60); G=[Rm]
for a in (0,180,270): d=ux*np.cos(np.radians(a))+uy*np.sin(np.radians(a)); G.append(sweep(np.array([c+d*q-ax*.012*0 for q in np.linspace(.03,.168,8)]),rrect(.030 if a!=270 else .045,.008,.003,2),"metal",up=ax,fixed=True))
G.append(sweep(np.array([c+ax*q for q in (-.018,.014)]),rrect(.115,.085,.03,5),"cloth",up=uy)); G.append(sweep(np.array([c+np.array([.02,0,0]),c+np.array([.25,-.06,0])]),circle(.028,14),"black")); W["steering"]=join(G)
W["console"]=join([plate(smooth([(.62,.66),(.50,.62),(.30,.50),(-.05,.455),(-.30,.44),(-.32,.20),(.62,.20)],corners=(0,4,5,6),n=50),-.115,.115,"xy","cloth",.015),lathe([(.024,.0),(.026,.02),(.022,.045),(.012,.058),(0,.060)],(.20,.50,0),"y","metal",24),box(.40,.565,0,.16,.012,.16,"screenblue",.003),plate([(.05,.47),(-.27,.45),(-.27,.468),(.05,.488)],-.09,.09,"xy","tan",.006)])
G=[]; hoop=[(-.62,.28,-.60),(-.63,.72,-.60),(-.64,1.0,-.545),(-.645,1.155,-.42),(-.645,1.19,-.20),(-.645,1.19,.20),(-.645,1.155,.42),(-.64,1.0,.545),(-.63,.72,.60),(-.62,.28,.60)]; G.append(tube(hoop,.019,"gloss",14,60))
for q in (1,-1): G+=[tube([(-.645,1.16,q*.40),(-1.18,.80,q*.46)],.017,"gloss",12),tube([(-.64,1.15,q*.40),(-.62,.36,-q*.56)],.016,"gloss",12)]
G.append(tube([(-.632,.76,-.595),(-.632,.76,.595)],.015,"gloss",12)); W["cage"]=join(G)
W["shelf"]=join([plate([(-.72,.78),(-1.32,.90),(-1.32,.60),(-.72,.60)],-.60,.60,"xy","cloth",.01),plate([(-.70,.22),(-.74,.22),(-.78,.80),(-.74,.80)],-.72,.72,"xy","cloth",.005)])
# rear view mirror
W["rvm"]=join([plate(smooth([(-.115,-.028),(-.10,.030),(.10,.030),(.115,-.028),(0,-.036)],n=50),-.012,.012,"zy","gloss",.006,at=(.235,1.185,0)),tube([(.235,1.20,0),(.205,1.228,0)],.010,"black",10)])
# floor and tub
W["floor"]=join([plate([(1.75,.145),(1.75,.165),(-1.62,.165),(-1.62,.145)],-.74,.74,"xy","alu",.004)]+[plate([(.86,.165),(.86,.31),(-.72,.31),(-.80,.165)],q*.735-.055,q*.735+.055,"xy","alu",.01) for q in (1,-1)]+[plate([(.90,.165),(.93,.165),(.93,.80),(.86,.80)],-.72,.72,"xy","alu",.004)]+[box(-.02,.215,0,1.55,.10,.24,"alu",.01)])
