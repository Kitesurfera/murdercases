# La postura: del cuerpo de referencia (tumbado, sin sexo ni complexión) al de la víctima. Lo mismo, línea a línea,
# está en src/ar/autopsyPose.ts (tests/autopsy.test.ts compara los dos con los puntos que se guardan en el paquete).
import numpy as np
def st(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def lerp(xs,ys,x): return np.interp(x,xs,ys)
FX=[-.88,-.45,-.05,.05,.17,.30,.45,.55,.60,.645,.70,.78,.85]
FW=[ .93, .97,1.03,1.03,.87,.87,.90,.90,.86,.86,.93,.95,.95]
EDGE_X=[-.2,.05,.25,.4,.5]; EDGE=[.2,.2,.185,.18,.18]
def female(q):
    x,y,z=q.T; s=np.sign(y); a=np.abs(y); w=lerp(FX,FW,x); e=np.where((x>-.22)&(x<.52),lerp(EDGE_X,EDGE,x),9.)
    y2=s*(np.minimum(a,e)*w+np.maximum(a-e,0)*.9)
    c=.09; d=np.where(x>.62,.965,np.where(a>e,.9,lerp([-.9,-.3,.0,.17,.35,.5,.62],[.93,.96,.98,.93,.90,.90,.92],x)))
    z2=c+(z-c)*d
    return np.stack([x*.945+.02,y2*.965,z2*.965+.0015],1)
def build(q,b):
    k=b-1; k=np.where(k<0,k*.5,k); x,y,z=q.T
    t=st(-.25,.05,x)*(1-st(.42,.56,x)); arm=st(.17,.21,np.abs(y))*st(-.25,-.15,x)*(1-st(.40,.5,x))
    belly=np.exp(-((x-.17)/.13)**2)
    y2=y*(1+k*(.9*t*(1-arm)+.9*belly*(1-arm)+.35*arm+.5*(1-t)*(x<.0)+.45*(x>.55)))
    z2=z+np.maximum(z-.05,0)*k*(2.2*belly+.8*t)*(1-arm)*(np.abs(y)<.25)
    return np.stack([x,y2,z2],1)
def arm_w(x,y):
    e=lerp(EDGE_X,EDGE,x); return st(-.008,.008,np.abs(y)-e)*(x>-.25)*(1-st(.47,.53,x))
TABLE=-.045; FOAM=.045
def shape(q,fem,b):
    if fem: q=female(q)
    return build(q,b)
class Pose:
    def __init__(s,skin,J,fem=False,b=1.,prone=False,tw=(0,0)):
        s.fem,s.b,s.prone,s.tw=fem,b,prone,tw; s.J={k:shape(np.array([J[k]]),fem,b)[0] for k in('elbowL','elbowR','wristL','wristR')}; s.R=J; s.K=[0,0]; s.lift=0
        p=s(skin)
        if prone:
            m=(np.abs(skin[:,1])<.16)&(skin[:,0]>.1)&(skin[:,0]<.48); s.lift=TABLE+FOAM-p[m,2].min(); p=s(skin)
        for i,sd in enumerate((-1,1)):
            t=arm_w(skin[:,0],skin[:,1]); m=(skin[:,1]*sd>.1)&(skin[:,0]<.02)&(t>.99); d=s.reach(skin[:,0]); s.K[i]=((p[m,2]-TABLE)/d[m]).min()
    @staticmethod
    def reach(x): d=np.clip(.5-x,0,1); return d*d/(d+.12)
    def __call__(s,rest,flesh=True):
        p=shape(rest,s.fem,s.b if flesh else 1.); x,y=rest[:,0],rest[:,1]; aw=arm_w(x,y); o=p.copy()
        for i,(sd,k) in enumerate(((-1,'L'),(1,'R'))):
            el,wr=s.J['elbow'+k],s.J['wrist'+k]; e0,w0=s.R['elbow'+k],s.R['wrist'+k]; m=(y*sd>.1)&(aw>0)
            t=(e0[0]-x)/(e0[0]-w0[0]); a=np.radians(s.tw[i])*st(-.3,1.05,t)*aw*-sd
            f=(p[:,0]-el[0])/(wr[0]-el[0]); cy=el[1]+(wr[1]-el[1])*f; cz=el[2]+(wr[2]-el[2])*f; dy,dz=p[:,1]-cy,p[:,2]-cz; c,n=np.cos(a),np.sin(a)
            o[:,1]=np.where(m,cy+dy*c-dz*n,o[:,1]); o[:,2]=np.where(m,cz+dy*n+dz*c,o[:,2])
        if s.prone: o=o*[1,-1,-1]+[0,0,s.lift]
        o[:,2]-=np.where(y<0,s.K[0],s.K[1])*s.reach(x)*aw
        return o
