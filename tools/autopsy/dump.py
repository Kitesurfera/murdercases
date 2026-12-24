import bpy,sys
import numpy as np
S=sys.argv[sys.argv.index('--')+1]; out={}
for o in bpy.data.objects:
    if o.type!='MESH': continue
    m=o.data; m.calc_loop_triangles(); a=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',a); n=np.empty(len(m.vertices)*3); m.vertices.foreach_get('normal',n); t=np.empty(len(m.loop_triangles)*3,'i'); m.loop_triangles.foreach_get('vertices',t)
    out[o.name+'_p']=a.reshape(-1,3); out[o.name+'_n']=n.reshape(-1,3); out[o.name+'_t']=t.reshape(-1,3)
np.savez(S+'/st/mesh.npz',**out)
