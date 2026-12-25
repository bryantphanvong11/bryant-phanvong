# bake how much light reaches every point, once for the whole car and once for each part alone; then the ground shadow and the block version
import numpy as np, json, base64, time
from embreex import rtcore_scene as R; from embreex.mesh_construction import TriangleMesh
J=json.load(open("s.json")); V=np.fromfile("s_v.bin","<f4").reshape(-1,3); N=np.fromfile("s_n.bin","<f4").reshape(-1,3); M=np.fromfile("s_m.bin","u1"); F=np.fromfile("s_f.bin","<u4").reshape(-1,3); MT=J["mats"]
glass=np.isin(M,[MT.index(k) for k in("glass","clear","lens","tint")]); rng=np.random.default_rng(4)
def scene(f): s=R.EmbreeScene(); TriangleMesh(s,V[f].astype("f4")); return s
def ao(s,p,n,rays,far,power=1.0,seed=0):
    rng=np.random.default_rng(seed)
    t=np.where(np.abs(n[:,:1])>.8,[[0,1,0]],[[1,0,0]]); a=np.cross(n,t); a/=np.linalg.norm(a,axis=1,keepdims=True); b=np.cross(n,a); out=np.zeros(len(p)); W=0
    for k in range(rays):
        u=(k+rng.random(len(p)))/rays; w=(k*.618034+rng.random(len(p))*.15)%1*2*np.pi; r=np.sqrt(u); d=a*(r*np.cos(w))[:,None]+b*(r*np.sin(w))[:,None]+n*np.sqrt(np.maximum(0,1-u))[:,None]
        h=s.run((p+n*.0025+d*.001).astype("f4"),d.astype("f4"),query="DISTANCE"); h=np.asarray(h,float); out+=np.clip(h/far,0,1)**power
    return out/rays
K=np.load("bake.npz"); SH,P,up,gx=K["SH"],K["P"],K["up"],K["gx"]; A,B=np.fromfile("s_a.bin","<f4").reshape(-1,2).T; N/=np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True))
# ground shadow
from scipy.ndimage import gaussian_filter; S=gaussian_filter((1-SH).reshape(gx.shape),.9).ravel(); e=np.minimum(np.clip((3.1-abs(P[:,0]))/.7,0,1),np.clip((1.9-abs(P[:,2]))/.6,0,1)); S=S*e*e*(3-2*e); i=np.arange(gx.size).reshape(gx.shape); q=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4); sf=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]])
for p,k in zip(J["parts"],K["seen"]):      # out of sight until the car comes apart
    if k==0 and not p["ng"]: p["hid"]=1
print("hidden when closed:",sum("hid" in p for p in J["parts"]))
nv,nf=len(V),len(F); J["shadow"]=dict(f0=nf,nf=len(sf)); V2=np.vstack([V,P]); N2=np.vstack([N,up]); M2=np.r_[M,np.full(len(P),MT.index("shadow"))]; A2=np.r_[A,S]; B2=np.r_[B,S]; F2=np.vstack([F,sf+nv])
lo=np.array([-3.2,-.1,-2.0]); span=6.4; J["lo"]=lo.tolist(); J["span"]=span
O=N2/np.abs(N2).sum(1,keepdims=True); xy=O[:,:2].copy(); neg=O[:,2]<0; xy[neg]=((1-np.abs(O[:,[1,0]]))*np.where(O[:,:2]>=0,1,-1))[neg]
part=np.zeros(len(V2),int)
D=np.zeros(len(V2),dtype=[("p","<u2",3),("m","u1"),("x","u1"),("n","<i2",2),("a","u1"),("b","u1"),("y","u1",2)]); D["p"]=np.round((V2-lo)/span*65535); D["m"]=M2; D["n"]=np.round(xy*32767); D["a"]=np.round(np.clip(A2,0,1)*255); D["b"]=np.round(np.clip(B2,0,1)*255); D.tofile("p_v.bin"); F2.astype("<u4").tofile("p_f.bin"); json.dump(J,open("p.json","w")); print(D.dtype.itemsize,len(D),len(F2))
# the block version: average the outside of the car into small cells
J=json.load(open('e.json')); V=np.fromfile('e_v.bin','<f4').reshape(-1,3); M=np.fromfile('e_m.bin','u1'); F=np.fromfile('e_f.bin','<u4').reshape(-1,3).copy()
for p_ in J['parts']: F[p_['f0']:p_['f0']+p_['nf']+p_['ng']]+=np.uint32(p_['v0'])   # triangle numbers are per part in the file
vis=np.zeros(len(F),int)-1
for k,p in enumerate(J["parts"]): vis[p["f0"]:p["f0"]+p["nf"]+p["ng"]]=k
X=K["X"]; c=K["c"]; mm=M[F[c,0]]; nm=np.array([p["name"] for p in J["parts"]]); wh=np.zeros(len(nm),int)
for k,p in enumerate(J["parts"]):
    if p.get("spin") and p["stage"]==4: zc=V[p["v0"]:p["v0"]+p["nv"],2].mean(); wh[k]=1+(0 if p["name"].startswith("Front") else 2)+(zc<0)
ww=wh[vis[c]]
for cell in np.arange(.040,.09,.0005):
    key=np.floor(X/cell).astype(int); u,inv=np.unique(key,axis=0,return_inverse=True)
    if len(u)<=9900: break
inv=inv.ravel(); k=len(u); cnt=np.bincount(inv,minlength=k); C=np.stack([np.bincount(inv,X[:,j],k)/cnt for j in range(3)],-1); tab=np.zeros((k,len(MT))); np.add.at(tab,(inv,mm),1); m1=tab.argmax(1); tw=np.zeros((k,5)); np.add.at(tw,(inv,ww),1); w1=tw.argmax(1)
q=np.column_stack([np.round((C[:,0]+2.55)/.02),np.round(C[:,1]/.008),np.round((C[:,2]+1.27)/.01),m1,w1]).clip(0,255).astype("u1"); print("blocks",k,"cell",cell); 
open("blocks.js","w").write("// The GT3 RS as blocks, sampled from the full model by tools/gt3. Five bytes each: x, y, z, material, wheel.\nexport const CELL = %.4f, MATS = %s;\nexport const BLOCKS = \"%s\";\n"%(cell,json.dumps(MT),base64.b64encode(q.tobytes()).decode()))
