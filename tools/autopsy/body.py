# Cuerpo tumbado: X a lo largo (cabeza en +), Y a lo ancho, Z arriba. Párpados cerrados, cadera lisa, sábana simulada.
import bpy,bmesh,sys,collections,math
import numpy as np
from mathutils import Vector, kdtree
S=sys.argv[sys.argv.index('--')+1]; D=S+'/dl'
el=collections.defaultdict(list)
for l in open(D+'/partof_element_parts.txt').read().split('\n')[1:]:
    p=l.split('\t')
    if len(p)>2: el[p[1]].append(p[2].strip())
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(name,ids,keep):
    V=[];F=[];n0=0
    for i in sorted(set(ids)):
        v=[];f=[]
        for l in open(f'{D}/x/partof_BP3D_4.0_obj_99/{i}.obj'):
            if l.startswith('v '): v.append([float(t) for t in l.split()[1:4]])
            elif l.startswith('f '):
                q=[int(t.split('/')[0])-1+n0 for t in l.split()[1:]]
                for k in range(1,len(q)-1): f.append((q[0],q[k],q[k+1]))
        V+=v;F+=f;n0+=len(v)
    m=bpy.data.meshes.new(name); m.from_pydata((np.array(V)/1000).tolist(),[],F); o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o)
    w=o.modifiers.new('w','WELD'); w.merge_threshold=.0002
    if keep and keep<len(F): d=o.modifiers.new('d','DECIMATE'); d.ratio=keep/len(F)
    bake(o); return o
def bake(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=e
def lie(o):
    n=len(o.data.vertices); a=np.empty(n*3); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    b=np.stack([a[:,2]-.8,a[:,0],-a[:,1]],1); o.data.vertices.foreach_set('co',b.ravel()); o.data.update()
skin=load('skin',el['skin'],150000)
bm=bmesh.new(); bm.from_mesh(skin.data)
# --- ojos: se cierran los huecos con un parche sobre el globo ocular
loops=[]; seen=set()
for e in bm.edges:
    if e.is_boundary and e.index not in seen:
        st=[e]; L=[]
        while st:
            x=st.pop()
            if x.index in seen: continue
            seen.add(x.index); L.append(x)
            for v in x.verts: st+= [y for y in v.link_edges if y.is_boundary and y.index not in seen]
        loops.append(L)
for L in loops:
    c=sum((v.co for e in L for v in e.verts),Vector())/(2*len(L)); print('HUECO',len(L),[round(t,3) for t in c])
comps=[]; left=set(bm.verts)
while left:
    st=[left.pop()]; n=[st[0]]
    while st:
        v=st.pop()
        for e in v.link_edges:
            w=e.other_vert(v)
            if w in left: left.remove(w); st.append(w); n.append(w)
    comps.append(n)
for n in sorted(comps,key=len)[::-1][:8]: c=sum((v.co for v in n),Vector())/len(n); print('PIEZA',len(n),[round(t,3) for t in c])
bm.free()
bpy.ops.wm.save_as_mainfile(filepath=S+'/skin0.blend')
