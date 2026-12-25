# bake how much light reaches every point of the full-detail model: once for the whole car, once for each part alone
import numpy as np, json, base64, time
from embreex import rtcore_scene as R; from embreex.mesh_construction import TriangleMesh
J=json.load(open("e.json")); V=np.fromfile("e_v.bin","<f4").reshape(-1,3); N=np.fromfile("e_n.bin","<f4").reshape(-1,3); M=np.fromfile("e_m.bin","u1"); F=np.fromfile("e_f.bin","<u4").reshape(-1,3); MT=J["mats"]
for p_ in J['parts']: F[p_['f0']:p_['f0']+p_['nf']+p_['ng']]+=np.uint32(p_['v0'])   # triangle numbers are per part in the file
glass=np.isin(M,[MT.index(k) for k in("glass","clear","lens","tint")]); rng=np.random.default_rng(4)
def scene(f): s=R.EmbreeScene(); TriangleMesh(s,V[f].astype("f4")); return s
def ao(s,p,n,rays,far,power=1.0,seed=0):
    rng=np.random.default_rng(seed)
    t=np.where(np.abs(n[:,:1])>.8,[[0,1,0]],[[1,0,0]]); a=np.cross(n,t); a/=np.linalg.norm(a,axis=1,keepdims=True); b=np.cross(n,a); out=np.zeros(len(p)); W=0
    for k in range(rays):
        u=(k+rng.random(len(p)))/rays; w=(k*.618034+rng.random(len(p))*.15)%1*2*np.pi; r=np.sqrt(u); d=a*(r*np.cos(w))[:,None]+b*(r*np.sin(w))[:,None]+n*np.sqrt(np.maximum(0,1-u))[:,None]
        h=s.run((p+n*.0025+d*.001).astype("f4"),d.astype("f4"),query="DISTANCE"); h=np.asarray(h,float); out+=np.clip(h/far,0,1)**power
    return out/rays
import multiprocessing as mp
f=F[~glass[F[:,0]]]; N/=np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True)); gx,gz=np.meshgrid(np.linspace(-3.1,3.1,125),np.linspace(-1.9,1.9,77),indexing="ij"); P=np.stack([gx.ravel(),np.full(gx.size,.002),gz.ravel()],-1); up=np.tile([0.,1,0],(len(P),1))
CACHE={}
def once(n,fc):
    if n not in CACHE: CACHE[n]=scene(fc)
    return CACHE[n]
def job(a):
    k,i=a
    if k=="w": return ao(once('f',f),V[i],N[i],40,1.4,.6,int(i[0]))
    if k=="g": return ao(once('f',f),P,up,200,2.6,.8)
    if k=="r": # what a visitor can see from outside
        s=R.EmbreeScene(); TriangleMesh(s,V[F].astype("f4")); r=np.random.default_rng(i); out=[]
        for _ in range(6):
            n=60000; d=r.normal(size=(n,3)); d[:,1]=np.abs(d[:,1])*.8-.12; d/=np.linalg.norm(d,axis=1,keepdims=True); c=np.stack([r.uniform(-2.35,2.35,n),r.uniform(.05,1.42,n),r.uniform(-1.05,1.05,n)],-1); o=c+d*8; h=s.run(o.astype("f4"),(-d).astype("f4"),query="INTERSECT"); g=o.copy(); ds=np.asarray(s.run(o.astype("f4"),(-d).astype("f4"),query="DISTANCE"),float); k_=np.asarray(h)>=0; out.append((o[k_]-d[k_]*ds[k_][:,None],np.asarray(h)[k_]))
        q=R.EmbreeScene(); TriangleMesh(q,V[f].astype('f4')); own=np.zeros(len(F),int)
        for j,p in enumerate(J['parts']): own[p['f0']:p['f0']+p['nf']+p['ng']]=j
        own=own[~glass[F[:,0]]]; h=np.asarray(q.run(o.astype('f4'),(-d).astype('f4'),query='INTERSECT')); seen=np.bincount(own[h[h>=0]],minlength=len(J['parts']))
        return np.vstack([q[0] for q in out]),np.concatenate([q[1] for q in out]),seen
    o=[]
    for j in i:
        p=J["parts"][j]; q=slice(p["v0"],p["v0"]+p["nv"]); g=F[p["f0"]:p["f0"]+p["nf"]]; o.append((j,ao(scene(g),V[q],N[q],20,.8,.6,j) if len(g) else np.ones(p["nv"])))
    return o
t=time.time(); order=np.random.default_rng(1).permutation(len(J["parts"])); W=np.array_split(np.arange(len(V)),16)
with mp.get_context("fork").Pool(4) as pool: Z=pool.map(job,[("w",w) for w in W]+[("p",w) for w in np.array_split(order,8)]+[("g",0)]+[("r",k) for k in range(4)],chunksize=1)
A=np.concatenate(Z[:16]); B=np.ones(len(V))
for z in Z[16:24]:
    for j,v in z: p=J["parts"][j]; B[p["v0"]:p["v0"]+p["nv"]]=v
SH=Z[24]; SEE=Z[25:]
print("ao",round(time.time()-t,1),A.mean(),B.mean())

from scipy.sparse import coo_matrix
E=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); M_=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),len(V))).tocsr(); d=np.maximum(1,np.asarray(M_.sum(1)).ravel())
for _ in range(12): A=.4*A+.6*(M_@A)/d; B=.4*B+.6*(M_@B)/d
np.stack([A,B],-1).astype("<f4").tofile("e_a.bin"); np.savez("bake.npz",SH=SH,P=P,up=up,gx=gx,X=np.vstack([q[0] for q in SEE]),c=np.concatenate([q[1] for q in SEE]),seen=sum(q[2] for q in SEE))
