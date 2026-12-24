import bpy,bmesh,sys,math,collections,json
import numpy as np
from mathutils import Vector,noise,Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
S=sys.argv[sys.argv.index('--')+1]; D=S+'/dl'; LIB=S+'/human_base_meshes_bundle.blend'
col=bpy.context.scene.collection; skin=bpy.data.objects['skin']; lids=bpy.data.objects['lids']
def obj(n,m): o=bpy.data.objects.new(n,m); col.objects.link(o); return o
def ev(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=e
def dec(o,n,vg=None):
    t=sum(len(p.vertices)-2 for p in o.data.polygons)
    if t<=n: return
    d=o.modifiers.new('d','DECIMATE'); d.ratio=n/t; d.use_collapse_triangulate=True
    if vg: d.vertex_group=vg; d.vertex_group_factor=1.; d.invert_vertex_group=True
    ev(o)
bm=bmesh.new(); bm.from_mesh(skin.data); T=BVHTree.FromBMesh(bm); bm.normal_update()
with bpy.data.libraries.load(LIB) as (a,b): b.objects=['GEO-ear_male_primitive_realistic.L','GEO-ear_male_primitive_realistic.R']
ears=[]
for e in b.objects:
    col.objects.link(e); bpy.context.view_layer.update(); 
    for m in e.modifiers:
        if m.type=='SUBSURF': m.levels=2; m.render_levels=2
    ev(e); mw=e.matrix_world.copy(); e.data.transform(mw); e.parent=None; e.matrix_world.identity()
    C=np.array([v.co for v in e.data.vertices]); s=1 if e.name.endswith('.L') else -1; c=(C.min(0)+C.max(0))/2; yy,zz=-.078,1.507
    h=T.ray_cast(Vector((s*.3,yy,zz)),Vector((-s,0,0)))[0]; inner=C[:,0].min() if s>0 else C[:,0].max()
    e.data.transform(Matrix.Translation(Vector((h.x-inner-s*.006,yy-c[1],zz-c[2])))); e.name='ear'+('L' if s>0 else 'R')
    q=bmesh.new(); q.from_mesh(e.data); bmesh.ops.recalc_face_normals(q,faces=q.faces); q.to_mesh(e.data); q.free(); ears.append(e)
# --- pelo y barba: capas sobre la piel
def scalp(p,front,temple,sq=.06):
    y,z,x=p.y,p.z,abs(p.x); f=front-.35*max(0,x-.035)+temple*max(0,min(1,(x-.012)/.03))*max(0,1-max(0,x-.045)/.03)
    if y<-.165: lim=f
    elif y<-.095: lim=f+(1.530-f)*((y+.165)/.07)**1.3
    elif y<-sq: lim=1.535
    else: lim=1.535-(1.535-1.462)*min(1,(y+.06)/.035)
    return (z-lim)/.012
def shell(name,mask,thick,n,cuts=2,zmin=1.44,fr=(420,300,90),lump=None):
    hb=bm.copy(); hb.verts.ensure_lookup_table()
    bmesh.ops.delete(hb,geom=[f for f in hb.faces if all(mask(v.co)<-1.2 for v in f.verts) or f.calc_center_median().z<zmin],context='FACES')
    bmesh.ops.delete(hb,geom=[v for v in hb.verts if not v.link_faces],context='VERTS')
    bmesh.ops.subdivide_edges(hb,edges=hb.edges[:],cuts=cuts,use_grid_fill=True); hb.normal_update()
    L=[(v,v.co.copy(),v.normal.copy()) for v in hb.verts]
    for v,p,nn in L:
        e=noise.noise(Vector((p.x*fr[0],p.y*fr[1],p.z*fr[2])))*.55; k=max(0,min(1,(mask(p)+e)*.55)); v.co=p+nn*((k**.7)*thick(p)-.0009)
    m=bpy.data.meshes.new(name); hb.to_mesh(m); hb.free(); o=obj(name,m); dec(o,n); print('CAPA',name,len(o.data.polygons)); return o
top=lambda p:max(0,min(1,(p.z-1.55)/.07))
def strands(p,s=1): q=Vector((p.x*260+p.y*70,p.y*40,p.z*60))*s; return noise.noise(q)*.5+noise.noise(q*2.3)*.3
shell('short',lambda p:scalp(p,1.598,0),lambda p:.0035+.0085*top(p)+.0024*strands(p),5200)
shell('receding',lambda p:scalp(p,1.622,.022),lambda p:.003+.0045*top(p)+.0018*strands(p),4600)
shell('curly',lambda p:scalp(p,1.594,0),lambda p:.013+.017*top(p)+.009*noise.noise(p*95)+.005*noise.noise(p*190),7000)
shell('cap',lambda p:scalp(p,1.600,0,.045),lambda p:.005+.009*top(p)+.0022*strands(p),5200)
# barba (mandíbula, mentón y labio de arriba); la boca, libre
mouth=lambda p:((p.x/.027)**2+((p.z-1.4495)/.0065)**2)
def full(p):
    x=abs(p.x); y=p.y
    if y>-.075 or p.z<1.375: return -3
    side=1.462+.55*max(0,x-.045) if x>.03 else 1.437+0*x
    up=1.475 if x<.028 else side
    if mouth(p)<1.25: return -3
    if p.z>1.4495 and x<.028: return (1.4685-p.z)/.004
    lo=1.392 if y<-.12 else 1.392+.25*(y+.12)
    return min((side-p.z)/.012,(p.z-lo)/.010) if p.z<1.4495 or x>=.028 else -3
def goat(p): x=abs(p.x); return min(full(p),(.030-x)/.005) if p.z<1.4495 or x<.032 else -3
def stache(p):
    x=abs(p.x)
    if p.y>-.12: return -3
    return min((p.z-(1.4545-.10*x))/.003,(1.4690-.16*x-p.z)/.003,(.031-x)/.004)
shell('beard',full,lambda p:.0055+.0028*noise.noise(Vector((p.x*300,p.y*300,p.z*90))),3600,2,1.36,(500,500,200))
shell('goatee',goat,lambda p:.0060+.0025*noise.noise(Vector((p.x*300,p.y*300,p.z*90))),1800,2,1.36,(500,500,200))
shell('mustache',stache,lambda p:.0045+.0018*noise.noise(Vector((p.x*420,p.y*300,p.z*120))),1000,3,1.36,(500,500,200))
# --- cadera lisa
rim=np.array([v.co for v in bm.verts if v.is_boundary and v.co.y<.1 and (abs(v.co.z-.925)<.02 or abs(v.co.z-.655)<.02) and abs(v.co.x)<.2])
def ring(P,z,n=48):
    c=(P.min(0)+P.max(0))/2; h=(P.max(0)-P.min(0))/2; return [Vector((c[0]+h[0]*math.copysign(abs(math.cos(t))**.8,math.cos(t)),c[1]+h[1]*math.copysign(abs(math.sin(t))**.8,math.sin(t)),z)) for t in np.linspace(0,2*math.pi,n,False)]
R0=ring(rim[rim[:,2]>.8],.952); R1=ring(rim[rim[:,2]<.8],.63); hb=bmesh.new(); NR=16; vs=[]; c0=sum(R0,Vector())/48; c1=sum(R1,Vector())/48
for i in range(NR+1):
    t=i/NR; c=c0*(1-t)+c1*t; row=[]
    for a,b_ in zip(R0,R1):
        p=a.lerp(b_,t); d=p-c; d.z=0; row.append(hb.verts.new(p+d.normalized()*(.013*math.sin(math.pi*t)-.0035)))
    vs.append(row)
for i in range(NR):
    for k in range(48): hb.faces.new((vs[i][k],vs[i][(k+1)%48],vs[i+1][(k+1)%48],vs[i+1][k]))
bmesh.ops.recalc_face_normals(hb,faces=hb.faces); m=bpy.data.meshes.new('hip'); hb.to_mesh(m); hb.free(); obj('hip',m); bm.free()
# --- huesos de brazos y piernas
el=collections.defaultdict(list)
for l in open(D+'/partof_element_parts.txt').read().split('\n')[1:]:
    p=l.split('\t')
    if len(p)>2: el[p[1]].append(p[2].strip())
B='humerus radius ulna femur tibia fibula patella'.split(); END=' scaphoid; lunate; triquetral; pisiform; trapezium; trapezoid; capitate; hamate; talus; calcaneus; cuboid bone; navicular bone; cuneiform bone; navicular bone of foot'.split(';')
names=[n for n in el if any(n in(f'right {b}',f'left {b}') for b in B) or 'phalanx of' in n or 'metacarpal bone' in n or 'metatarsal bone' in n or any(n.endswith(x) for x in END)]
def load(i):
    v=[];f=[]
    for l in open(f'{D}/x/partof_BP3D_4.0_obj_99/{i}.obj'):
        if l.startswith('v '): v.append([float(t)/1000 for t in l.split()[1:4]])
        elif l.startswith('f '):
            q=[int(t.split('/')[0])-1 for t in l.split()[1:]]; f+=[(q[0],q[k],q[k+1]) for k in range(1,len(q)-1)]
    return np.array(v),f
V=[];F=[];n0=0;per={}
for n in names:
    P=[]
    for i in el[n]:
        v,f=load(i); P.append(v)
        V.append(v); F+=[tuple(j+n0 for j in t) for t in f]; n0+=len(v)
    if P: per[n]=np.concatenate(P)
m=bpy.data.meshes.new('limb'); m.from_pydata(np.concatenate(V).tolist(),[],F); o=obj('limb',m); w=o.modifiers.new('w','WELD'); w.merge_threshold=.0002; ev(o)
lie=lambda a:np.stack([a[:,2]-.8,-a[:,0],-a[:,1]],1)
J={'fingers':{},'toes':{}}
for sd,k in(('left','L'),('right','R')):
    u=lie(per[sd+' ulna']); h=lie(per[sd+' humerus']); r=lie(per[sd+' radius'])
    J['elbow'+k]=((h[h[:,0]<h[:,0].min()+.015].mean(0)+u[u[:,0]>u[:,0].max()-.02].mean(0))/2).tolist(); J['wrist'+k]=((r[r[:,0]<r[:,0].min()+.012].mean(0)+u[u[:,0]<u[:,0].min()+.012].mean(0))/2).tolist()
    t=lie(per[sd+' tibia']); J['tibia'+k]=t.mean(0).tolist(); J['ankle'+k]=t[t[:,0]<t[:,0].min()+.02].mean(0).tolist()
    for n,P in per.items():
        if n.startswith('distal phalanx') and sd in n: 
            q=lie(P); tip=q[q[:,0]<q[:,0].min()+.004].mean(0); base=q[q[:,0]>q[:,0].max()-.004].mean(0); J['toes' if 'toe' in n else 'fingers'][n]=[tip.tolist(),base.tolist()]
print('JUNTAS',json.dumps(J)[:1800])
json.dump(J,open(S+'/st/joints.json','w'))
for o in list(bpy.data.objects):
    if o.name.startswith('GEO-'): bpy.data.objects.remove(o)
for n,t in(('limb',21000),):
    o=bpy.data.objects[n]; w=o.modifiers.new('w','WELD'); w.merge_threshold=.0006; ev(o); dec(o,t)
# --- piel: más malla en la cara, las manos y los pies
N=np.array([v.co for v in skin.data.vertices]); KN=KDTree(len(N))
for i,p in enumerate(N): KN.insert(p,i)
KN.balance(); HN=np.array([v.normal for v in skin.data.vertices])
g=skin.vertex_groups.new(name='k'); face=(N[:,2]>1.40)&(N[:,1]<-.07); hand=(np.abs(N[:,0])>.21)&(N[:,2]<.86); foot=N[:,2]<.05
W=np.where(face,1,np.where(hand,.85,np.where(foot,.6,.12)))
for val in np.unique(W): g.add([int(i) for i in np.nonzero(W==val)[0]],float(val),'REPLACE')
dec(skin,30000,'k'); dec(lids,2600)
np.savez(S+'/st/hi.npz',N=lie(N),HN=lie(HN))
for o in bpy.data.objects:
    if o.type!='MESH': continue
    a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); q=lie(a.reshape(-1,3)); o.data.vertices.foreach_set('co',q.ravel()); o.data.update()
    for p in o.data.polygons: p.use_smooth=True
    print('OBJ',o.name,len(o.data.vertices),len(o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=S+'/st/s1.blend')
