import sys,json,math,os,gzip
import numpy as np
S,OUT=sys.argv[1:3]; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from pose import *
M=np.load(S+'/st/mesh.npz'); AO={**np.load(S+'/st/ao_body.npz'),**np.load(S+'/st/ao_in.npz')}; HI=np.load(S+'/st/hi.npz'); J=json.load(open(S+'/st/joints.json'))
def near(P,Q,k=1):
    out=np.empty((len(P),k),int)
    for i in range(0,len(P),400): d=((P[i:i+400,None]-Q[None])**2).sum(-1); out[i:i+400]=np.argpartition(d,k-1,1)[:,:k] if k>1 else d.argmin(1)[:,None]
    return out
class Mesh:
    def __init__(s,p,n,t,ao): s.p,s.n,s.t,s.ao=np.asarray(p,float),np.asarray(n,float),np.asarray(t,int),np.clip(np.asarray(ao,float),0,1)
    def __add__(s,o): return Mesh(np.r_[s.p,o.p],np.r_[s.n,o.n],np.r_[s.t,o.t+len(s.p)],np.r_[s.ao,o.ao])
def get(n): return Mesh(M[n+'_p'],M[n+'_n'],M[n+'_t'],AO[n])
# piel: normales de la malla fina
sk=get('skin'); keep=np.abs(sk.p[:,0])<9
c=near(sk.p,HI['N'][::2])[:,0]; hn=HI['HN'][::2][c]; ok=(hn*sk.n).sum(1)>.5; sk.n[ok]=hn[ok]
# párpados: el borde toma la sombra y la normal de la piel de alrededor
li=get('lids')
from collections import Counter,defaultdict
def fill(m,maxn=60):
    # agujeros pequeños de la malla: se cierran con un abanico
    e=Counter(tuple(x) for f in m.t for x in((f[0],f[1]),(f[1],f[2]),(f[2],f[0]))); nx=defaultdict(list)
    for a,b in e:
        if (b,a) not in e: nx[b].append(a)
    seen=set(); T=[]; info=[]
    for s0 in list(nx):
        if s0 in seen: continue
        L=[s0]; seen.add(s0); c=nx[s0][0]
        while c not in seen and c in nx: L.append(c); seen.add(c); c=nx[c][0]
        info.append(len(L))
        if c==s0 and 3<=len(L)<=maxn: T+=[(L[0],L[i],L[i+1]) for i in range(1,len(L)-1)]
    print('bordes del párpado',info); m.t=np.r_[m.t,np.array(T,int).reshape(-1,3)]
key=np.round(li.p/2e-5).astype(int); _,ix,iv=np.unique(key,axis=0,return_index=True,return_inverse=True); li=Mesh(li.p[ix],li.n[ix],iv.ravel()[li.t],li.ao[ix]); li.t=li.t[(li.t[:,0]!=li.t[:,1])&(li.t[:,1]!=li.t[:,2])&(li.t[:,0]!=li.t[:,2])]; fill(li)
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
# la fosa de la clavícula salía como un pliegue oscuro que parecía un golpe: se alisa
z=np.where((sk.p[:,0]>.46)&(sk.p[:,0]<.62)&(np.abs(sk.p[:,1])>.02)&(np.abs(sk.p[:,1])<.15)&(sk.p[:,2]>.03))[0]; q=sk.p[z]; w=np.exp(-((q[:,None]-q[None])**2).sum(-1)/(2*.011**2)); w/=w.sum(1,keepdims=True)
f0=st(.46,.485,q[:,0])*st(.62,.60,q[:,0])*st(.02,.04,np.abs(q[:,1]))*st(.15,.125,np.abs(q[:,1])); sk.p[z]+=(w@q-q)*(f0*.8)[:,None]; sk.n[z]=unit(sk.n[z]*(1-f0)[:,None]+unit(w@sk.n[z])*f0[:,None]); sk.ao[z]=np.maximum(sk.ao[z],.9*f0)
f=(sk.p[:,0]>.68)&(sk.p[:,0]<.76)&(sk.p[:,2]>.1)&(np.abs(sk.p[:,1])<.075); P,N,A=sk.p[f],sk.n[f],sk.ao[f]
d=((li.p[:,None]-P[None])**2).sum(-1); w=np.where(d<1.6e-4,1/(d+2e-7)**1.5,0); W=w.sum(1); has=W>0; W[~has]=1
r=np.hypot((np.abs(li.p[:,1])-.029)/.0165,(li.p[:,0]-.7187)/.0083); t=st(1.15,1.7,r); n0=(w[...,None]*N[None]).sum(1)/W[:,None]; a0=(w*A[None]).sum(1)/W
li.n[(li.n*n0).sum(1)<0]*=-1; tt=np.maximum(t,.62)[:,None]; nn=li.n*(1-tt)+n0*tt; nn/=np.linalg.norm(nn,axis=1,keepdims=True); li.n[has]=nn[has]; b=np.minimum(1,li.ao*1.12+.12); li.ao=np.where(has,b*(1-t)+a0*t,b)
R_=lambda p: np.hypot((np.abs(p[:,1])-.029)/.0165,(p[:,0]-.7187)/.0083)
# el anillo donde el párpado se mete bajo la piel: sombra y normal seguidas, de lo de dentro a lo de fuera
ey=[m.p[:,2]>.12 for m in(sk,li)]; rr=[R_(m.p) for m in(sk,li)]; unit=lambda a: a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-9); sk.n,li.n=unit(sk.n),unit(li.n)
src=[ey[0]&(rr[0]>1.95)&(rr[0]<4),ey[1]&(rr[1]<1.02)]; P=np.r_[sk.p[src[0]],li.p[src[1]]]; N=np.r_[sk.n[src[0]],li.n[src[1]]]; A=np.r_[sk.ao[src[0]],li.ao[src[1]]]
for m,e,r in zip((sk,li),ey,rr):
    q=np.where(e&(r>=1.02)&(r<=1.95))[0]; w=1/(((m.p[q][:,None]-P[None])**2).sum(-1)+1e-7)**1.5; W=w.sum(1,keepdims=True); m.n[q]=unit(w@N); m.ao[q]=(w@A)/W[:,0]
# faldilla: el borde del párpado sigue un poco por debajo de la piel, para que no quede ninguna rendija
e=Counter(tuple(x) for f in li.t for x in((f[0],f[1]),(f[1],f[2]),(f[2],f[0]))); rim=[(a,b) for a,b in e if (b,a) not in e]; vs=sorted({v for x in rim for v in x}); ix={v:len(li.p)+i for i,v in enumerate(vs)}
q=li.p[vs]; o=np.stack([(q[:,0]-.7187)/.0083**2,(np.abs(q[:,1])-.029)*np.sign(q[:,1])/.0165**2,0*q[:,0]],1); o=unit(o); nn=li.n[vs]; o=unit(o-nn*(o*nn).sum(1,keepdims=True)); T=[]
for a,b in rim: T+=[(b,a,ix[a]),(b,ix[a],ix[b])]
li=Mesh(np.r_[li.p,q+o*.0032-li.n[vs]*.0032],np.r_[li.n,li.n[vs]],np.r_[li.t,np.array(T)],np.r_[li.ao,li.ao[vs]])
skin=sk+li+get('earL')+get('earR')+get('hip')
a,b,c=(skin.p[skin.t[:,i]] for i in range(3)); fn=np.cross(b-a,c-a); inv=(fn*(skin.n[skin.t].sum(1))).sum(1)<0; print('caras del revés',inv.sum(),'en x',skin.p[skin.t[inv]].mean((0,1)).round(3) if inv.any() else ''); skin.t[inv]=skin.t[inv][:,::-1]
print('piel',len(skin.p),len(skin.t))
# melena suelta sobre la mesa y moño
rng=np.random.default_rng(11)
def tube(C,w,h,k=6):
    n=len(C); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); up=np.array([0,0,1.]); sd=np.cross(T,up); sd/=np.linalg.norm(sd,axis=1,keepdims=True)+1e-9; u=np.cross(sd,T); P=[];NN=[]
    for i in range(n):
        for j in range(k):
            a=j/k*2*math.pi; P.append(C[i]+sd[i]*math.cos(a)*w[i]+u[i]*math.sin(a)*h[i]); q=sd[i]*math.cos(a)/w[i]+u[i]*math.sin(a)/h[i]; NN.append(q/np.linalg.norm(q))
    F=[]
    for i in range(n-1):
        for j in range(k): a,b=i*k+j,i*k+(j+1)%k; F+=[(a,b,b+k),(a,b+k,a+k)]
    return np.array(P),np.array(NN),np.array(F)
parts=[]
for g in range(54):
    v=2*(g+.5)/54-1; ph0=math.copysign(math.radians(52+76*abs(v)**.9+rng.uniform(-4,4)),v); L0=rng.uniform(.075,.135); sw0=rng.normal()*.012+math.copysign(.040,ph0); cur=rng.uniform(.004,.011); fr=rng.uniform(7,11); fz=rng.uniform(0,6)
    for k in range(5):
        ph=ph0+rng.normal()*.075; z0=rng.uniform(-.018,.078)*(1-abs(ph)/3.4); c0=np.array([.765,0,0]); d=np.array([math.cos(ph),math.sin(ph),0]); el=np.array([.080*math.cos(ph),.0704*math.sin(ph),0]); p0=c0+el*.9+[0,0,z0]; per=np.array([-d[1],d[0],0])
        L=L0*rng.uniform(.82,1.08); lay=-.0405+rng.uniform(.0005,.013); off=rng.normal()*.010
        p1=p0+d*.020+[0,0,.003]; p2=p0+d*(.024+L*.38)+per*(off+sw0*.25); p2[2]=lay+.005; p3=p0+d*L+per*(off*.35+sw0); p3[2]=lay
        if abs(ph)>1.55: p3[0]=max(p3[0],.69+rng.uniform(0,.035))
        u=np.linspace(0,1,10)[:,None]; C=(1-u)**3*p0+3*(1-u)**2*u*p1+3*(1-u)*u*u*p2+u**3*p3; C+=per*np.sin(u*fr+fz)*cur*u
        w=rng.uniform(.0052,.0088)*np.clip((1.03-u[:,0])/.35,0,1)**.7+.0004; parts.append(tube(C,w,w*.5,4))
P=[];N=[];F=[];n=0
for p,q,f in parts: P.append(p);N.append(q);F.append(f+n);n+=len(p)
P=np.concatenate(P); ao=.45+.55*st(-.045,-.01,P[:,2]); fan=Mesh(P,np.concatenate(N),np.concatenate(F),ao)
th=np.linspace(0,2*math.pi,29)[:-1]; ph=np.linspace(0,2*math.pi,15)[:-1]; P=[];N=[];F=[]
for i,a in enumerate(th):
    for j,b in enumerate(ph):
        r=.0165*(1+.13*math.sin(3*b+5*a)+.05*math.sin(9*b+11*a)); q=np.array([math.sin(b)*.9,(1)*0,0]); e=np.array([0,math.cos(a),math.sin(a)]); P.append(np.array([.868,0,.035])+e*(.017+r*math.cos(b))+np.array([1,0,0])*r*math.sin(b)); N.append(e*math.cos(b)+np.array([1,0,0])*math.sin(b))
        F+=[(i*14+j,i*14+(j+1)%14,((i+1)%28)*14+(j+1)%14),(i*14+j,((i+1)%28)*14+(j+1)%14,((i+1)%28)*14+j)]
bun=Mesh(P,N,F,np.clip(.55+.5*(np.array(P)[:,0]-.86)/.02,.35,1))
cap=get('cap')
# --- empaquetado
blob=bytearray(); head={}
def put(a): 
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,int(a.size)]
def order(m):
    # vértices por orden de uso, y los triángulos por posición: se comprime mucho mejor
    c=m.p[m.t].mean(1); lo=m.p.min(0); g=((c-lo)/.02).astype(int); k=np.lexsort((g[:,2],g[:,1],g[:,0])); t=m.t[k]; 
    u,i=np.unique(t.ravel(),return_index=True); seq=u[np.argsort(i)]; inv=np.full(len(m.p),-1); inv[seq]=np.arange(len(seq)); return Mesh(m.p[seq],m.n[seq],inv[t],m.ao[seq])
def mesh(name,m):
    m=order(m); lo,hi=m.p.min(0),m.p.max(0); q=np.round((m.p-lo)/(hi-lo)*65535).astype(np.int64); dq=np.diff(q,axis=0,prepend=0).astype(np.int64)
    n=m.n/np.maximum(np.linalg.norm(m.n,axis=1,keepdims=True),1e-9); idx=m.t.ravel(); assert len(m.p)<65536
    di=np.diff(idx,prepend=0)
    head[name]=dict(n=len(m.p),lo=lo.round(6).tolist(),hi=hi.round(6).tolist(),pos=put((dq.T.ravel()&0xffff).astype('<u2')),nor=put(np.round(n*127).astype('i1').T.copy()),ao=put(np.round(m.ao*255).astype('u1')),idx=put((di&0xffff).astype('<u2')))
def save(fn,extra):
    h=json.dumps({'v':1,'mesh':head,**extra},separators=(',',':')).encode(); h+=b' '*(-len(h)%4); d=np.array([len(h)],'<u4').tobytes()+h+bytes(blob); open(OUT+'/'+fn,'wb').write(d); print(fn,len(d)//1024,'KB; por la red',len(gzip.compress(d,9))//1024,'KB')
mesh('skin',skin)
for n in('short','receding','curly','beard','goatee','mustache'): mesh(n,get(n))
mesh('cap',cap); mesh('fan',fan); mesh('bun',bun)
def relax(q,nx,ny,it):
    # la tela, más tersa; los bordes, sin dientes
    G=q.reshape(nx,ny,3).copy(); Z0=G[...,2].copy()
    for _ in range(it):
        for e in((0,slice(None)),(nx-1,slice(None))): L=G[e]; L[1:-1]=.5*L[1:-1]+.25*(L[:-2]+L[2:])
        for e in(0,ny-1): L=G[:,e]; L[1:-1]=.5*L[1:-1]+.25*(L[:-2]+L[2:])
        I=G[1:-1,1:-1]; G[1:-1,1:-1]=.6*I+.1*(G[:-2,1:-1]+G[2:,1:-1]+G[1:-1,:-2]+G[1:-1,2:])
    G[...,2]=np.maximum(G[...,2],Z0-.001)+.0015
    return G.reshape(-1,3)
cl={}
for n in('sheetM','sheetF','bandF','proneM','proneF'):
    z=np.load(f'{S}/st/{n}.npz'); q=relax(z['q'],*z['n'],14 if n=='bandF' else 6); lo,hi=q.min(0),q.max(0); g=np.round((q-lo)/(hi-lo)*65535).astype(np.int64); d=np.diff(g,axis=0,prepend=0); cl[n]=dict(g=[int(v) for v in z['n']],lo=lo.round(6).tolist(),hi=hi.round(6).tolist(),pos=put((d.T.ravel()&0xffff).astype('<u2')))
raw=M['skin_p']; chk=[]; ix=np.linspace(0,len(raw)-1,60).astype(int)
for a in((False,1.,False,(105,105)),(True,1.08,True,(0,0)),(True,.94,False,(105,0))): p=Pose(raw,J,*a); chk.append(dict(a=[a[0],a[1],a[2],list(a[3])],K=np.round(p.K,5).tolist(),lift=round(float(p.lift),5),out=p(raw[ix]).round(5).tolist()))
json.dump(dict(rest=raw[ix].round(5).tolist(),poses=chk),open(OUT+'/check.json','w'))
rd=lambda o: [round(v,5) for v in o] if isinstance(o,list) and o and isinstance(o[0],float) else {k:rd(v) for k,v in o.items()} if isinstance(o,dict) else [rd(v) for v in o]
FN=['thumb','index','middle','ring','little']; tips={k:[rd(J['fingers'][next(n for n in J['fingers'] if sd in n and f in n)]) for f in FN] for sd,k in(('left','L'),('right','R'))}
save('cuerpo.bin',dict(cloth=cl,joints=rd({k:v for k,v in J.items() if k not in('fingers','toes')}),tips=tips))
blob=bytearray(); head={}
mesh('bone',get('bone')+get('limb'))
for n in('lungs','heart','liver','stomach','gut','kidney','brain','trachea'): mesh(n,get(n))
save('interior.bin',{})
