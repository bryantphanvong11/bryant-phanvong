# mesh tools: trace outlines onto a patch, slice it along them, roll the cut edges
import bpy, numpy as np
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from body import *
def smooth(P,closed=True,n=240,corners=()):
    # spline through the points; listed indices stay sharp
    P=np.asarray(P,float); m=len(P); corners=tuple(sorted(corners))
    if closed and not corners:
        Q=np.vstack([P,P[:1]]); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1)**.5)]; return CubicSpline(t,Q,bc_type="periodic")(np.linspace(0,t[-1],n,endpoint=False))
    if closed: P=np.vstack([np.roll(P,-corners[0],0),P[corners[0]]]); C=[(c-corners[0])%m for c in corners]+[m]
    else: C=[0]+[c for c in corners if 0<c<m-1]+[m-1]
    out=[]
    for a,b in zip(C[:-1],C[1:]):
        Q=P[a:b+1]; k=max(3,int(n*(b-a)/m)+2)
        if len(Q)==2: out.append(Q[0]+(Q[1]-Q[0])*np.linspace(0,1,k)[:-1,None]); continue
        t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1)**.5)]; out.append(CubicSpline(t,Q)(np.linspace(0,t[-1],k))[:-1])
    if not closed: out.append(P[-1:])
    return np.vstack(out)
def inside(q,poly):
    x,y=q[:,0],q[:,1]; r=np.zeros(len(q),bool); a=poly; b=np.roll(poly,-1,0)
    for (x0,y0),(x1,y1) in zip(a,b):
        if y0==y1: continue
        c=((y0>y)!=(y1>y)); r^=c&(x<(x1-x0)*(y-y0)/(y1-y0)+x0)
    return r
class Skin:
    # a patch sampled finely, with signed distances to outlines drawn on it
    def __init__(s,P,nu,nv,sgn=None):
        s.P=P; V,N,F,u,v=P.grid(nu,nv); T=V[F]; w=np.sign(np.sum(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])*N[F[:,0]],1).mean()); F=F if w>0 else F[:,::-1]
        s.ns=np.sign(np.sum(N*(V-[0,.45,0]),1).mean()); s.F=F if s.ns>0 else F[:,::-1]; s.V,s.N,s.u,s.v=V,N*s.ns,u,v; s.bvh=BVHTree.FromPolygons(V.tolist(),s.F.tolist())
    def lift(s,poly,axis):
        out=[]
        for a,b in poly:
            sg=1
            if axis=='top' and b<0: b,sg=-b,-1
            if axis in('front','back') and a<0: a,sg=-a,-1
            o,d=((a,3,b),(0,-1,0)) if axis=="top" else ((a,b,3),(0,0,-1)) if axis=="side" else ((3,b,a),(-1,0,0)) if axis=="front" else ((-4,b,a),(1,0,0))
            h=s.bvh.ray_cast(o,d); h=h[0] if h[0] is not None else s.bvh.find_nearest(np.array(o)+np.array(d)*2.4)[0]; out.append((h[0],h[1],h[2]*sg))
        return np.array(out)
    def proj(s,axis): V=s.V; return V[:,[0,2]] if axis=="top" else V[:,[0,1]] if axis=="side" else V[:,[2,1]]
    def sd(s,poly,axis,where=None):
        # below zero inside the outline. distance is measured on the car, not in the drawing
        L=s.lift(np.asarray(poly),axis); M=np.vstack([L+(np.roll(L,-1,0)-L)*t for t in np.linspace(0,1,8,endpoint=False)]); d,_=cKDTree(M).query(s.V); i=inside(s.proj(axis),np.asarray(poly)); f=np.where(i,-d,d)
        if where is not None: f=np.where(where,f,np.maximum(np.abs(f),.05))
        return f
    def cut(s,f,gap=.002,hem=.012,mat="paint",roll=.0022):
        # keep what lies below -gap and roll its edge under
        f=f+gap; F=s.F; k=(f[F]<0); full=F[k.all(1)]; mix=F[k.any(1)&~k.all(1)]; u=list(s.u); v=list(s.v); cache={}; new=[]; edge=[]
        def mid(a,b):
            key=(a,b) if a<b else (b,a)
            if key not in cache: t=f[a]/(f[a]-f[b]); cache[key]=len(u); u.append(s.u[a]+(s.u[b]-s.u[a])*t); v.append(s.v[a]+(s.v[b]-s.v[a])*t)
            return cache[key]
        for t in mix:
            i=[j for j in range(3) if f[t[j]]<0]
            if len(i)==1: a,b,c=t[i[0]],t[(i[0]+1)%3],t[(i[0]+2)%3]; p,q=mid(a,b),mid(a,c); new.append((a,p,q)); edge.append((p,q))
            else: o=[j for j in range(3) if j not in i][0]; a,b,c=t[o],t[(o+1)%3],t[(o+2)%3]; p,q=mid(a,b),mid(a,c); new+=[(p,b,c),(p,c,q)]; edge.append((q,p))
        # rim of the sheet itself counts as an edge too
        F=np.vstack([full,np.array(new,int).reshape(-1,3)]); u=np.array(u); v=np.array(v); use,inv=np.unique(F,return_inverse=True); F=inv.reshape(-1,3); u,v=u[use],v[use]; V=s.P(u,v); N=s.P.normal(u,v)*s.ns; c=np.abs(V[:,2])<1e-6; N[c,2]=0; N/=np.linalg.norm(N,axis=1,keepdims=True)
        return Mesh(V,N,F,mat).hem(hem,roll) if hem else Mesh(V,N,F,mat)
class Mesh:
    def __init__(s,V,N,F,mat): s.V,s.N,s.F,s.mat=np.asarray(V,float),np.asarray(N,float),np.asarray(F,int),mat
    def border(s):
        E=np.vstack([s.F[:,[0,1]],s.F[:,[1,2]],s.F[:,[2,0]]]); k=E[:,0]*10**7+E[:,1]; r=E[:,1]*10**7+E[:,0]; return E[~np.isin(k,r)]
    def hem(s,depth,roll,sym=True):
        E=s.border(); 
        if sym: E=E[~((np.abs(s.V[E[:,0],2])<1e-5)&(np.abs(s.V[E[:,1],2])<1e-5))]
        if not len(E): return s
        ids,inv=np.unique(E,return_inverse=True); E=inv.reshape(-1,2); P=s.V[ids]; N=s.N[ids]; d=P[E[:,1]]-P[E[:,0]]; out=np.zeros_like(P); t=np.cross(d,N[E[:,0]]); np.add.at(out,E[:,0],t); np.add.at(out,E[:,1],t); out/=np.maximum(1e-9,np.linalg.norm(out,axis=1,keepdims=True)); n=len(P)
        for _ in range(2):  # calm the edge direction
            a=out.copy(); np.add.at(a,E[:,0],out[E[:,1]]); np.add.at(a,E[:,1],out[E[:,0]]); out=a/np.maximum(1e-9,np.linalg.norm(a,axis=1,keepdims=True))
        rings=[(P,N),(P+out*roll*.7-N*roll*.3,(N+out)*.7071),(P+out*roll-N*roll,out),(P+out*roll-N*depth,out)]; b=len(s.V); V=[s.V]; NN=[s.N]; F=[s.F]
        for p,q in rings: V.append(p); NN.append(q)
        for r in range(3):
            a=b+r*n; c=a+n; F.append(np.stack([E[:,1]+a,E[:,0]+a,E[:,0]+c],1)); F.append(np.stack([E[:,1]+a,E[:,0]+c,E[:,1]+c],1))
        s.V,s.N,s.F=np.vstack(V),np.vstack(NN),np.vstack(F); return s
    def shift(s,d): s.V=s.V+s.N*d; return s
    def move(s,x=0,y=0,z=0): s.V=s.V+[x,y,z]; return s
def join(ms): 
    o=0; V=[];N=[];F=[]
    for m in ms: V.append(m.V);N.append(m.N);F.append(m.F+o); o+=len(m.V)
    mt=ms[0].mat if all(isinstance(m.mat,str) and m.mat==ms[0].mat for m in ms) else np.concatenate([np.full(len(m.V),m.mat,'<U14') if isinstance(m.mat,str) else m.mat for m in ms])
    return Mesh(np.vstack(V),np.vstack(N),np.vstack(F),mt)
