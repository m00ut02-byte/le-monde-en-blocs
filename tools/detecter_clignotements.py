import subprocess, numpy as np, sys, json
src=sys.argv[1]; W,H=270,480
raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
v=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.int16)
n=len(v); print('frames',n)
a=v[1:-1]-v[:-2]; b=v[2:]-v[1:-1]; c=v[2:]-v[:-2]
# A-B-A : grands sauts de signes opposés, retour au même niveau
f=((np.abs(a)>18)&(np.abs(b)>18)&(np.sign(a)!=np.sign(b))&(np.abs(c)<8)).astype(np.uint8)
del a,b,c
# ignorer bande sous-titres et haut (habillage) : y 1180-1420 -> 295-355 ; y<230 -> <58
f[:,295:356,:]=0; f[:,:58,:]=0
# par fenêtre de 15 images, compter pixels qui clignotent >=3 fois
res=[]
for s in range(0,n-2,15):
    blk=f[s:s+15].sum(0)
    m=blk>=3
    cnt=int(m.sum())
    if cnt>=6:
        ys,xs=np.nonzero(m)
        res.append((s+1,cnt,int(np.median(xs)*4),int(np.median(ys)*4),int(xs.min()*4),int(xs.max()*4),int(ys.min()*4),int(ys.max()*4)))
for r in res: print('img %d  px %d  centre(%d,%d) boite x%d-%d y%d-%d'%r)
