from prims import *
def wheel(front):
    R,rim,w=(.35,.291,.275) if front else (.367,.303,.335); G={}
    # tyre: bead, sidewall, shoulder, tread with grooves. z=0 is the outer face, inward is negative
    s=[(rim-.004,-.014),(rim+.006,-.006),(rim+.022,.0),(R-.020,-.001),(R-.009,-.008),(R-.002,-.021)]; z=-.030; g=[.030,.034,.034,.034,.030] if front else [.036,.042,.044,.042,.036]; tw=w-.06; k=tw/(sum(g)+.009*4); pr=[]
    for i,b in enumerate(g):
        pr+=[(R,z),(R,z-b*k)]; z-=b*k
        if i<4: pr+=[(R-.007,z-.001),(R-.007,z-.008*k)]; z-=.009*k
    prof=s+pr+[(R-.002,-w+.021),(R-.012,-w+.006),(R-.025,-w),(rim+.02,-w),(rim-.004,-w+.014)]
    seg=300; p=np.array(prof); a=np.arange(seg)/seg*TAU; r=np.tile(p[:,0],(seg,1)); h=np.tile(p[:,1],(seg,1)); n=(np.arange(seg)%5==0)
    for j in (4,5,6,len(p)-5,len(p)-4): r[n,j]-=.0055          # shoulder cuts
    for j in range(7,len(p)-6): r[(np.arange(seg)+j)%10==0,j]-=.0035
    V=np.stack([np.cos(a)[:,None]*r,np.sin(a)[:,None]*r,h],-1).reshape(-1,3); G["tyre"]=auto(V,outward(V,quads(seg,len(p),True,False)),"rubber",30)
    # rim: lip, barrel, inner lip
    L=[(rim-.006,-.016),(rim+.002,-.010),(rim+.004,-.003),(rim+.001,.0015),(rim-.004,.001),(rim-.0075,-.004),(rim-.010,-.014),(rim-.013,-.03),(rim-.022,-.06),(rim-.03,-.11),(rim-.028,-w+.05),(rim-.014,-w+.012),(rim-.008,-w+.004),(rim+.001,-w+.004),(rim+.001,-w+.02),(rim-.018,-w+.06),(rim-.022,-.11),(rim-.012,-.05)]
    rimm=[lathe(L,mat="accent",seg=140,closed=True)]
    z0,zr=-.062,-.007
    # seven stems leave the hub and each forks into two on the way out
    half=np.pi/14; fork=.40; prof=lambda t:z0+(zr-z0)*(.10*t+.90*t**2.2); sec=np.array([(-.0084,0),(-.0040,.0004),(0,-.0026),(.0040,.0004),(.0084,0),(.0104,-.020),(.0060,-.027),(-.0060,-.027),(-.0104,-.020)])
    def arm(sg):
        t=np.linspace(fork-.05,1,16); rr=.040+(rim-.009-.040)*t; th=half*.94*sg*np.clip((t-fork+.04)/(1.0-fork+.04),0,1)**.92; k=np.stack([.92-.22*np.clip((t-fork)/.3,0,1)+.55*np.clip((t-.90)/.10,0,1),1.16-.40*t],-1)
        return sweep(np.stack([np.cos(th)*rr,np.sin(th)*rr,prof(t)],-1),sec,"accent",up=(0,0,1),scale=k,fixed=True)
    t=np.linspace(0,fork+.03,9); rr=.040+(rim-.009-.040)*t; stem=sweep(np.stack([rr,0*rr,prof(t)],-1),sec,"accent",up=(0,0,1),scale=np.stack([2.35-1.15*np.clip(t/(fork+.03),0,1)**.8,1.45-.30*t/fork],-1),fixed=True)
    A=join([stem,arm(1),arm(-1)])
    rimm+=[turn(A,k*360/7+(90 if front else 77)) for k in range(7)]
    rimm+=[lathe([(0,-.10),(.060,-.10),(.064,-.092),(.060,-.066),(.052,-.060),(.0,-.060)],mat="accent",seg=70)]
    G["rim"]=join(rimm)
    # centre lock: toothed ring, dish and cap
    n=20; a=np.arange(n*4)/(n*4)*TAU; rr=np.where(np.arange(n*4)%4<2,.0445,.0395); star=np.stack([np.cos(a)*rr,np.sin(a)*rr],-1)
    G["cap"]=join([lathe([(.0335,-.040),(.0335,-.033),(.0315,-.0305),(.029,-.0305),(.0275,-.033),(0,-.031)],mat="gloss",seg=60),lathe([(.012,-.0308),(.012,-.0302),(0,-.0302)],mat="metal",seg=30)])
    G["valve"]=tube([(rim-.010,0,-.050),(rim-.030,0,-.042),(rim-.038,0,-.030)],.0042,"metal",10)
    G["lock"]=join([plate(star,-.062,-.036,mat="black",bev=.0015),lathe([(.050,-.062),(.0515,-.055),(.0505,-.044),(.0465,-.042),(.0455,-.050),(.0455,-.062)],mat="metal",seg=80)]+[lathe([(.0022,-.037),(.0022,-.0345),(0,-.034)],(np.cos(t)*.0372,np.sin(t)*.0372,0),mat="black",seg=8) for t in np.arange(20)/20*TAU])
    return G
def brake(front):
    r=.214 if front else .204; G={}; h=.034
    d=[lathe([(.105,0),(r-.002,0),(r,-.002),(r,-.012),(.107,-.012)],mat="disc",seg=120),lathe([(.107,-h+.012),(r,-h+.012),(r,-h+.002),(r-.002,-h),(.105,-h)],mat="disc",seg=120)]
    for k in range(40): t=k/40*TAU; d.append(turn(box(.152,0,-h/2,r*2-.324,.005,.011,"disc",.001),k*9))
    G["disc"]=join(d); H=[]
    for k in range(24):
        for j in range(5): t=k/24*TAU+j*.085+(j%2)*.04; q=.122+j*(r-.138)/4.4; H.append(lathe([(.0042,-.0006),(.0042,.0004),(0,.0004)],(np.cos(t)*q,np.sin(t)*q,0),mat="black",seg=9))
    G["holes"]=join(H)
    G["hat"]=join([lathe([(.112,-.004),(.112,.003),(.098,.004),(.088,.022),(.055,.026),(0,.026)],mat="black",seg=80)]+[lathe([(.0045,.002),(.0045,.0065),(0,.0065)],(np.cos(t)*.105,np.sin(t)*.105,0),mat="metal",seg=8) for t in np.arange(12)/12*TAU])
    # pads: friction block on a steel plate, one each side of the disc
    def pad(z,sg):
        o=[]
        for z0,z1,a0,m in ((z,z+sg*.0035,29 if front else 23,"black"),(z+sg*.0035,z+sg*.0065,31 if front else 25,"bronze")):
            t=np.radians(np.linspace(-a0,a0,17)); q=np.vstack([np.stack([np.cos(t)*(r-.006),np.sin(t)*(r-.006)],-1),np.stack([np.cos(t[::-1])*(r-.070),np.sin(t[::-1])*(r-.070)],-1)]); o.append(plate(q,min(z0,z1),max(z0,z1),"xy",m,.0008))
        return join(o)
    G["padout"]=pad(.0008,1); G["padin"]=pad(-h-.0008,-1)
    # caliper: two halves over the disc with a bridge, thicker around the pistons
    ang=np.radians(np.linspace(-40,40,41) if front else np.linspace(-34,34,41)); lob=1+.10*np.cos(np.linspace(-3,3,41)*np.pi/ (1 if front else 1.5))
    def halfc(z0,z1):
        S=[]
        for a,k in zip(ang,lob):
            e=np.clip((np.radians(40 if front else 34)-abs(a))/.10,0,1)**.5; ri=.128+(1-e)*.03; ro=r+.019-(1-e)*.012; zc=(z0+z1)/2; hz=abs(z1-z0)/2*(.72+.28*e)*k; q=rrect(ro-ri,2*hz,min(.012,hz*.6),3); S.append(np.stack([np.cos(a)*(q[:,0]+(ri+ro)/2),np.sin(a)*(q[:,0]+(ri+ro)/2),q[:,1]+zc],-1))
        return loft(S,"yellow",ang=50)
    C=[halfc(.008,.042),halfc(-h-.045,-h-.008)]
    for a in (-32,-11,11,32) if front else (-25,0,25): C.append(turn(plate(rrect(.022,.05,.006)+[r+.009,0],-h-.02,.018,mat="yellow",bev=.003),a))
    for a in (-24,0,24) if front else (-14,14): C.append(turn(lathe([(.020,.040),(.020,.0445),(.017,.046),(0,.046)],(.168,0,0),mat="yellow",seg=28),a))
    G["caliper"]=join(C)
    G["pistons"]=join([turn(lathe([(0,.0145),(.016,.0145),(.016,.0085),(.012,.0078),(0,.0078)][::-1],(.168,0,0),mat="metal",seg=28),a) for a in ((-24,0,24) if front else (-14,14))]+[turn(lathe([(0,-h-.0078),(.012,-h-.0078),(.016,-h-.0085),(.016,-h-.0145),(0,-h-.0145)][::-1],(.168,0,0),mat="metal",seg=28),a) for a in ((-24,0,24) if front else (-14,14))])
    G["hose"]=tube(spline([(r+.012,-.010,-h-.030),(r+.045,-.030,-h-.055),(r+.040,-.085,-h-.120),(r-.015,-.120,-h-.190)],22),.0052,"black",10)
    return G
