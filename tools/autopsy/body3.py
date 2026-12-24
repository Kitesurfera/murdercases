import bpy,bmesh,sys,math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
S=sys.argv[sys.argv.index('--')+1]
o=bpy.data.objects['skin']; bm=bmesh.new(); bm.from_mesh(o.data)
EYE=[(-.0290,1.5187),(.0290,1.5187)]
def el(x,z,ex,ez,a,b): return ((x-ex)/a)**2+((z-ez)/b)**2
kill=[v for v in bm.verts if v.co.y<-.1 and any(el(v.co.x,v.co.z,ex,ez,.0185,.0092)<1 for ex,ez in EYE)]
bmesh.ops.delete(bm,geom=kill,context='VERTS')
def comps_():
    out=[]; left=set(bm.verts)
    while left:
        s=left.pop(); st=[s]; n=[s]
        while st:
            v=st.pop()
            for e in v.link_edges:
                w=e.other_vert(v)
                if w in left: left.remove(w); st.append(w); n.append(w)
        out.append(n)
    return out
c=comps_(); c.sort(key=lambda n:-(max(v.co.x for v in n)-min(v.co.x for v in n))); print('PIEZAS',[len(n) for n in c[:4]])
bmesh.ops.delete(bm,geom=[v for n in c[1:] for v in n],context='VERTS')
# La cadera, fuera del modelo entera (por delante y por detrás): encima va siempre el paño.
band={v for v in bm.verts if .655<v.co.z<.925}; hip=[]; left=set(band)
while left:
    q=left.pop(); st_=[q]; n=[q]
    while st_:
        v=st_.pop()
        for e in v.link_edges:
            w=e.other_vert(v)
            if w in left: left.remove(w); st_.append(w); n.append(w)
    m=sum(v.co.x for v in n)/len(n); print('TROZO',len(n),round(m,3))
    if abs(m)<.14: hip+=n
bmesh.ops.delete(bm,geom=hip,context='VERTS')
c=comps_(); print('TRAS EL CORTE',sorted((len(n) for n in c),reverse=True)[:6])
bmesh.ops.delete(bm,geom=[v for n in c if len(n)<600 for v in n],context='VERTS')
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
if next(f for f in bm.faces if f.calc_center_median().y<-.19 and f.calc_center_median().z>1.4).normal.y>0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
T=BVHTree.FromBMesh(bm)
def hit(x,z):
    h=T.ray_cast(Vector((x,-1,z)),Vector((0,1,0))); return h[0].y if h[0] and h[0].y<-.1 else None
VV=[];FF=[]
for ex,ez in EYE:
    P=[]
    for r in(1.75,1.95,2.2):
        for k in range(26):
            a=k/26*2*math.pi; x=ex+.0165*r*math.cos(a); z=ez+.0072*r*1.15*math.sin(a); y=hit(x,z)
            if y is not None: P.append((x-ex,z-ez,y))
    P=np.array(P)*[100,100,1]; n=len(P)
    U=lambda r2: np.where(r2>0,r2*np.log(np.maximum(r2,1e-12)),0)
    d2=((P[:,None,:2]-P[None,:,:2])**2).sum(-1); K=U(d2)+np.eye(n)*.02; Q=np.c_[np.ones(n),P[:,:2]]
    A=np.block([[K,Q],[Q.T,np.zeros((3,3))]]); w=np.linalg.solve(A,np.r_[P[:,2],0,0,0])
    f=lambda x,z: float(U(((P[:,:2]-[x*100,z*100])**2).sum(-1))@w[:n]+w[n]+w[n+1]*x*100+w[n+2]*z*100)
    NR,NA=34,72; b=len(VV); R=1.8
    for i in range(NR+1):
        for k in range(NA):
            r=i/NR*R; a=k/NA*2*math.pi; x=.0165*r*math.cos(a); z=.0083*r*math.sin(a)
            q=max(0,1-(r/1.12)**2); y=f(x,z)-.0030*q
            lash=-.0036+.0022*(x/.0165)**2; fade=max(0,1-(abs(x)/.0158)**4)
            y+=.0010*math.exp(-((z-lash)/.0006)**2)*fade
            y+=.0011*math.exp(-((z-(.0056-.003*(x/.0165)**2))/.0010)**2)*fade
            if r>R*.8:
                h=hit(ex+x,ez+z)
                if h is not None: t=(r/R-.8)/.2; y=y*(1-t)+(h+.0004)*t
            VV.append((ex+x,y,ez+z))
    for i in range(NR):
        for k in range(NA):
            p=[b+i*NA+k,b+i*NA+(k+1)%NA,b+(i+1)*NA+(k+1)%NA,b+(i+1)*NA+k]; FF.append(p)
bm.to_mesh(o.data); bm.free()
m=bpy.data.meshes.new('lids'); m.from_pydata(VV,[],FF); lids=bpy.data.objects.new('lids',m); bpy.context.collection.objects.link(lids)
b2=bmesh.new(); b2.from_mesh(m); bmesh.ops.remove_doubles(b2,verts=b2.verts,dist=1e-6); bmesh.ops.recalc_face_normals(b2,faces=b2.faces)
for q in b2.faces: 
    if q.normal.y>0: q.normal_flip()
b2.to_mesh(m); b2.free()
for x in(o,lids):
    for p in x.data.polygons: p.use_smooth=True
bpy.ops.wm.save_as_mainfile(filepath=S+'/skin1.blend')
