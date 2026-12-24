# Huesos del tronco y la cabeza, y órganos: cada pieza se simplifica por separado (juntas, las paredes finas del
# cráneo, las costillas y los pulmones se pegaban y se rompían). Sustituye los de st/s1.blend.
import bpy,sys,collections
import numpy as np
S=sys.argv[sys.argv.index('--')+1]; D=S+'/dl'; col=bpy.context.scene.collection
el=collections.defaultdict(list)
for l in open(D+'/partof_element_parts.txt').read().split('\n')[1:]:
    p=l.split('\t')
    if len(p)>2: el[p[1]].append(p[2].strip())
B='humerus radius ulna femur tibia fibula patella'.split(); END=' scaphoid; lunate; triquetral; pisiform; trapezium; trapezoid; capitate; hamate; talus; calcaneus; cuboid bone; navicular bone; cuneiform bone; navicular bone of foot'.split(';')
limb={i for n in el if any(n in(f'right {b}',f'left {b}') for b in B) or 'phalanx of' in n or 'metacarpal bone' in n or 'metatarsal bone' in n or any(n.endswith(x) for x in END) for i in el[n]}
G={'bone':(['skeletal system'],40000),'lungs':(['right lung','left lung'],6000),'heart':(['heart'],4200),'liver':(['liver'],2600),'gut':(['small intestine','large intestine'],6500),'kidney':(['right kidney','left kidney'],1200),'brain':(['brain'],5000),'trachea':(['trachea'],1800),'stomach':(['stomach'],1200)}
def load(i):
    v=[];f=[]
    for l in open(f'{D}/x/partof_BP3D_4.0_obj_99/{i}.obj'):
        if l.startswith('v '): v.append([float(t)/1000 for t in l.split()[1:4]])
        elif l.startswith('f '):
            q=[int(t.split('/')[0])-1 for t in l.split()[1:]]; f+=[(q[0],q[k],q[k+1]) for k in range(1,len(q)-1)]
    v=np.array(v); return np.stack([v[:,2]-.8,-v[:,0],-v[:,1]],1),np.array(f)
for g,(names,n) in G.items():
    ids=sorted({i for x in names for i in el[x]}-(limb if g=='bone' else set())); E=[load(i) for i in ids]
    ar=np.array([.5*np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1).sum() for v,f in E])
    big={'lungs':.12,'liver':.12,'heart':.10,'brain':.04}.get(g,0); k=ar>=big*ar.max(); E=[e for e,x in zip(E,k) if x]; ar=ar[k] # sin los vasos y bronquios sueltos
    w=ar**.8*np.array([1.7 if g=='bone' and v[:,0].mean()>.6 and v[:,2].mean()>.0 else 1 for v,f in E]); w/=w.sum()
    V=[];F=[];n0=0
    for (v,f),q in zip(E,w):
        m=bpy.data.meshes.new('t'); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('t',m); col.objects.link(o)
        a=o.modifiers.new('w','WELD'); a.merge_threshold=1e-5; r=max(40,n*q)/len(f)
        if r<1: d=o.modifiers.new('d','DECIMATE'); d.ratio=r; d.use_collapse_triangulate=True
        e=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); e.calc_loop_triangles()
        V.append(np.array([x.co for x in e.vertices])); F+=[tuple(j+n0 for j in t.vertices) for t in e.loop_triangles]; n0+=len(e.vertices)
    for x in([g] if g!='lungs' else ['lungL','lungR','lungs']):
        if x in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[x])
    m=bpy.data.meshes.new(g); m.from_pydata(np.concatenate(V).tolist(),[],F); o=bpy.data.objects.new(g,m); col.objects.link(o)
    for p in m.polygons: p.use_smooth=True
    print('PIEZAS',g,len(ids),'quedan',len(E),'tri',sum(len(f) for _,f in E),'->',len(F),'vert',n0)
bpy.ops.wm.save_as_mainfile(filepath=S+'/st/s1.blend')
