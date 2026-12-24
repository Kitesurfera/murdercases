import bpy,sys,json
import numpy as np
A=sys.argv[sys.argv.index('--')+1:]; S,WHAT=A[0],A[1]; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from pose import *
J=json.load(open(S+'/st/joints.json')); sc=bpy.context.scene
def get(o): a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
R={o.name:get(o) for o in bpy.data.objects if o.type=='MESH'}; P=Pose(R['skin'],J,False,1.,False,(105,105))
BODY=['skin','lids','earL','earR','hip']; HAIR=['short','receding','curly','cap','beard','goatee','mustache']; IN=['bone','limb','lungs','heart','liver','stomach','gut','kidney','brain','trachea']
for n in BODY+HAIR+IN:
    o=bpy.data.objects[n]; o.data.vertices.foreach_set('co',P(R[n]).ravel()); o.data.update()
sc.render.engine='CYCLES'; sc.cycles.samples=24; W=bpy.data.worlds.new('w'); sc.world=W; W.light_settings.distance=.22
out={}
def ao(names,also):
    for o in bpy.data.objects: o.hide_render=o.name not in names+also; o.select_set(False)
    for n in names:
        o=bpy.data.objects[n]; mt=bpy.data.materials.new(n); mt.use_nodes=True; o.data.materials.clear(); o.data.materials.append(mt)
        a=o.data.color_attributes.new('C','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=a; o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); o.select_set(False)
        v=np.empty(len(a.data)*4,'f'); a.data.foreach_get('color',v); out[n]=v.reshape(-1,4)[:,0].copy(); print('AO',n,out[n].mean().round(3))
if WHAT=='body':
    ao(BODY,[]); 
    for h in HAIR: ao([h],BODY)
else: ao(IN,[])
np.savez(f'{S}/st/ao_{WHAT}.npz',**out)
