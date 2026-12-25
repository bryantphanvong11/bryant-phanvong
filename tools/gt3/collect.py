# collect every component, one record each, for the simplifier
import sys; sys.path.insert(0,"."); import importlib, os; globals().update({k:v for k,v in vars(importlib.import_module(os.environ.get('MODEL','groups'))).items() if not k.startswith('__')}); import json, struct
MATS=["paint","carbonpaint","gloss","black","rubber","carbon","metal","chrome","disc","yellow","redcover","alu","bronze","tan","cloth","thread","poly","rad","bowl","dial","screenblue","plate","mesh","lamp","red","ink","glass","clear","lens","keywhite","keygrey","keyblue","keyred","keyink","keylight","casemetal","led","screen","accent","satin","suede","redcloth","redbelt","redlamp","plateblue","tint","shadow"]
GL={"glass","clear","lens","tint"}; rec=[]; V=[];N=[];M=[];F=[]; ov=0; of=0
for i,(s,n,o,sd_,m,*fl) in enumerate(pieces()):
    v=m.V*[1,1,-1]; nn=m.N*[1,1,-1]; f=m.F[:,::-1]; vm=np.full(len(v),MATS.index(m.mat)) if isinstance(m.mat,str) else np.array([MATS.index(q) for q in m.mat])
    a=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1); f=f[a>1e-13]
    k=np.column_stack([np.round(v/2e-6),np.round(nn*300),vm]).astype(np.int64); _,fi,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); f=inv.ravel()[f]; v,nn,vm=v[fi],nn[fi],vm[fi]
    g=np.isin(vm[f[:,0]],[MATS.index(q) for q in GL]); f=np.vstack([f[~g],f[g]]); rec.append(dict(stage=s,name=n,off=[o[0],o[1],-o[2]*sd_],v0=ov,nv=len(v),f0=of,nf=int((~g).sum()),ng=int(g.sum()),**({fl[0]:1} if fl and fl[0] else {})))
    V.append(v);N.append(nn);M.append(vm);F.append(f); ov+=len(v); of+=len(f)
np.vstack(V).astype("<f4").tofile("e_v.bin"); np.vstack(N).astype("<f4").tofile("e_n.bin"); np.concatenate(M).astype("u1").tofile("e_m.bin"); np.vstack(F).astype("<u4").tofile("e_f.bin"); json.dump(dict(mats=MATS,stages=STAGES,parts=rec),open("e.json","w")); print(len(rec),"parts",ov,"verts",of,"tris")
