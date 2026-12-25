# building blocks for hard parts. everything returns a Mesh with edges kept sharp or soft by angle
import numpy as np
from kern import Mesh, smooth, join
TAU=np.pi*2
def auto(V,F,mat,ang=38):
    V=np.asarray(V,float); F=np.asarray(F,int); key=np.round(V/1e-5).astype(np.int64); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); W=V[first]; F=inv[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]
    n=np.cross(W[F[:,1]]-W[F[:,0]],W[F[:,2]]-W[F[:,0]]); a=np.linalg.norm(n,axis=1); ok=a>1e-14; F,n,a=F[ok],n[ok],a[ok]; u=n/a[:,None]; m=len(F); c=F.ravel(); fi=np.repeat(np.arange(m),3); o=np.argsort(c,kind="stable"); cs=c[o]; st=np.r_[0,np.flatnonzero(np.diff(cs))+1,len(cs)]; cn=np.zeros((3*m,3)); co=np.cos(np.radians(ang))
    cnt=np.diff(st)
    for k in np.unique(cnt):
        g=st[:-1][cnt==k]; idx=o[g[:,None]+np.arange(k)]; ff=fi[idx]; U=u[ff]; A=n[ff]; d=np.einsum("gik,gjk->gij",U,U)>co; s=np.einsum("gij,gjk->gik",d,A); cn[idx.ravel()]=s.reshape(-1,3)
    cn/=np.maximum(1e-12,np.linalg.norm(cn,axis=1,keepdims=True)); k=np.column_stack([c,np.round(cn*400).astype(np.int64)]); _,f2,i2=np.unique(k,axis=0,return_index=True,return_inverse=True); return Mesh(W[c[f2]],cn[f2],i2.ravel().reshape(-1,3),mat)
def quads(nu,nv,cu=False,cv=False):
    i=np.arange(nu*nv).reshape(nu,nv); a=np.vstack([i,i[:1]]) if cu else i; a=np.hstack([a,a[:,:1]]) if cv else a; q=np.stack([a[:-1,:-1],a[1:,:-1],a[1:,1:],a[:-1,1:]],-1).reshape(-1,4); return np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]])
def outward(V,F,c=None):
    # make a closed shape face out
    V=np.asarray(V,float); F=np.asarray(F,int); T=V[F]; vol=np.einsum("ij,ij->i",T[:,0],np.cross(T[:,1],T[:,2])).sum(); return F if vol>0 else F[:,::-1]
def lathe(prof,at=(0,0,0),axis="z",mat="metal",seg=64,ang=38,closed=False,phase=0):
    p=np.asarray(prof,float); a=np.arange(seg)/seg*TAU+phase; r,h=p[:,0],p[:,1]; c,s=np.cos(a)[:,None]*r,np.sin(a)[:,None]*r; H=np.broadcast_to(h,c.shape); V=np.stack({"z":(c,s,H),"x":(H,c,s),"y":(s,H,c)}[axis],-1).reshape(-1,3)
    F=quads(seg,len(p),True,closed); return auto(V+np.asarray(at),outward(V,F),mat,ang)
def frames(P,up=(0,1,0)):
    P=np.asarray(P,float); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); u=np.asarray(up,float); S=[]
    s=np.cross(t[0],u); s=s if np.linalg.norm(s)>.05 else np.cross(t[0],[1,0,0.3])
    for k in range(len(P)): s=s-t[k]*(s@t[k]); s=s/np.linalg.norm(s); S.append(s)
    S=np.array(S); return t,S,np.cross(S,t)
def sweep(P,sec,mat="metal",up=(0,1,0),scale=None,caps=True,ang=38,fixed=False):
    # sec: outline (side, up) carried along the path. scale: per point multiplier (side, up)
    P=np.asarray(P,float); t,s,n=frames(P,up); 
    if fixed: u=np.asarray(up,float); s=np.cross(t,u); s/=np.linalg.norm(s,axis=1,keepdims=True); n=np.cross(s,t)
    sec=np.asarray(sec,float); k=np.ones((len(P),2)) if scale is None else np.asarray(scale,float).reshape(len(P),-1)*np.ones(2); V=P[:,None]+s[:,None]*(sec[None,:,:1]*k[:,None,:1])+n[:,None]*(sec[None,:,1:]*k[:,None,1:]); m=len(sec); V=V.reshape(-1,3); F=[quads(len(P),m,False,True)]
    if caps: tri=ear(sec); F+= [tri[:,::-1],tri+(len(P)-1)*m]
    F=np.vstack(F); return auto(V,outward(V,F),mat,ang)
def circle(r,n=12): a=np.arange(n)/n*TAU; return np.stack([np.cos(a)*r,np.sin(a)*r],-1)
def rrect(w,h,r,n=4):
    o=[]
    for cx,cy,a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(n+1): a=np.radians(a0+90*k/n); o.append((cx+r*np.cos(a),cy+r*np.sin(a)))
    return np.array(o)
def tube(P,r,mat="metal",n=12,k=None,caps=True): 
    P=np.asarray(P,float); P=P if k is None else spline(P,k); return sweep(P,circle(1,n),mat,scale=np.broadcast_to(np.asarray(r,float).reshape(-1,1) if np.ndim(r) else r,(len(P),1)),caps=caps)
from scipy.interpolate import CubicSpline
def spline(P,n=40): P=np.asarray(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)**.5)]; return CubicSpline(t,P)(np.linspace(0,t[-1],n))
def ear(poly):
    # triangles for a flat outline
    P=np.asarray(poly,float); n=len(P); ar=np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]); I=list(range(n)) if ar>0 else list(range(n))[::-1]; T=[]; g=0
    cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(I)>3 and g<n*n:
        for k in range(len(I)):
            a,b,c=I[k-1],I[k],I[(k+1)%len(I)]
            if cr(P[a],P[b],P[c])<=1e-15: continue
            J=np.array([j for j in I if j not in(a,b,c)]); q=P[J]
            if len(J) and np.any((cr(P[a],P[b],q.T)>=-1e-15)&(cr(P[b],P[c],q.T)>=-1e-15)&(cr(P[c],P[a],q.T)>=-1e-15)): continue
            T.append((a,b,c)); I.pop(k); break
        else: I.pop(0)
        g+=1
    if len(I)==3: T.append(tuple(I))
    T=np.array(T); return T if ar>0 else T[:,::-1][:, :]
def inset(P,d):
    P=np.asarray(P,float); ar=np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]); a=P-np.roll(P,1,0); b=np.roll(P,-1,0)-P; f=lambda e:np.stack([-e[:,1],e[:,0]],-1)/np.maximum(1e-9,np.linalg.norm(e,axis=1,keepdims=True)); n1,n2=f(a),f(b); m=n1+n2; m/=np.maximum(.3,np.sum(m*n1,1,keepdims=True)); return P+m*d*np.sign(ar)
def plate(poly,z0,z1,plane="xy",mat="gloss",bev=.002,ang=38,at=(0,0,0)):
    # push an outline through a thickness, with soft edges
    P=np.asarray(poly,float); b=min(bev,abs(z1-z0)*.45); R=[(z0,b),(z0+b*.3,b*.3),(z0+b,0),(z1-b,0),(z1-b*.3,b*.3),(z1,b)]; n=len(P); V=[]
    for z,i in R: q=inset(P,i) if i else P; V.append(np.column_stack([q,np.full(n,z)]))
    V=np.vstack(V); T=ear(P); F=np.vstack([quads(6,n,False,True),T[:,::-1],T+5*n]); V=V[:,{"xy":[0,1,2],"xz":[0,2,1],"zy":[2,1,0]}[plane]]; return auto(V+np.asarray(at),outward(V,F),mat,ang)
def loft(secs,mat="gloss",caps=True,ang=38):
    S=np.asarray(secs,float); n,m=S.shape[:2]; V=S.reshape(-1,3); F=[quads(n,m,False,True)]
    if caps:
        for k,rev in((0,1),(n-1,0)):
            c=S[k]; u=c[1]-c[0]; e=np.linalg.svd(c-c.mean(0))[2]; q=(c-c.mean(0))@e[:2].T; t=ear(q); F.append((t[:,::-1] if rev else t)+k*m)
    F=np.vstack(F); return auto(V,outward(V,F),mat,ang)
def box(x,y,z,w,h,d,mat="black",bev=.004): return plate(rrect(w,h,min(w,h)*.12+1e-4,2)+[x,y],z-d/2,z+d/2,mat=mat,bev=bev)
def sheet(f,us,vs,mat="gloss",ang=60,two=.0025):
    # a surface with a thickness
    U,W=np.meshgrid(us,vs,indexing="ij"); V=f(U,W); nu,nv=U.shape; du=np.gradient(V,axis=0); dv=np.gradient(V,axis=1); n=np.cross(du,dv); n/=np.maximum(1e-12,np.linalg.norm(n,axis=-1,keepdims=True)); A,B=V+n*two/2,V-n*two/2; q=quads(nu,nv); k=nu*nv; i=np.arange(k).reshape(nu,nv); ring=np.r_[i[0,:-1],i[:-1,-1],i[-1,:0:-1],i[:0:-1,0]]; r2=np.roll(ring,-1); F=np.vstack([q,q[:,::-1]+k,np.stack([ring,r2,r2+k],1),np.stack([ring,r2+k,ring+k],1)]); V=np.vstack([A.reshape(-1,3),B.reshape(-1,3)]); return auto(V,outward(V,F),mat,ang)
def turn(m,ang,axis="z",c=(0,0,0)):
    a=np.radians(ang); k,s=np.cos(a),np.sin(a); M={"z":[[k,-s,0],[s,k,0],[0,0,1]],"y":[[k,0,s],[0,1,0],[-s,0,k]],"x":[[1,0,0],[0,k,-s],[0,s,k]]}[axis]; M=np.array(M); c=np.asarray(c); return Mesh((m.V-c)@M.T+c,m.N@M.T,m.F,m.mat)
def copy(m,d=(0,0,0),mat=None): return Mesh(m.V+np.asarray(d),m.N.copy(),m.F.copy(),mat or m.mat)
def flip(m): return Mesh(m.V*[1,1,-1],m.N*[1,1,-1],m.F[:,::-1],m.mat)
