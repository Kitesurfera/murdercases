import bpy,sys,json,math,time
import numpy as np
A=sys.argv[sys.argv.index('--')+1:]; S,WHAT=A[0],A[1]; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from pose import *
J=json.load(open(S+'/st/joints.json')); sc=bpy.context.scene; col=sc.collection
def get(o): a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
R={o.name:get(o) for o in bpy.data.objects if o.type=='MESH'}
CF={ # nombre: mujer, boca abajo, x0,x1, medio ancho, altura, celdas
 'sheetM':(0,0,-.322,.165,.262,.225,72,52),'sheetF':(1,0,-.318,.178,.262,.215,64,52),'bandF':(1,0,.262,.460,.250,.25,26,54),'proneM':(0,1,-.48,.20,.262,.28,66,52),'proneF':(1,1,-.46,.20,.262,.25,64,52)}
fem,pr,x0,x1,hw,z,nx,ny=CF[WHAT]; P=Pose(R['skin'],J,bool(fem),1.,bool(pr),(0,0) if pr else (105,105))
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.name not in('skin','hip'): bpy.data.objects.remove(o)
for n in('skin','hip'):
    o=bpy.data.objects[n]; q=P(R[n])
    if WHAT=='bandF': # el paño del pecho cae sobre un volumen liso
        for s in(-1,1): q[:,2]+=.026*np.exp(-(((q[:,0]-.352)/.075)**2+((q[:,1]-s*.075)/.070)**2))*(q[:,2]>.09)
    o.data.vertices.foreach_set('co',q.ravel()); o.data.update(); m=o.modifiers.new('c','COLLISION'); s=o.collision; s.thickness_outer=.004; s.cloth_friction=45; s.damping=.6
def grid(n,x0,x1,y0,y1,z,nx,ny):
    V=[(x0+(x1-x0)*i/nx,y0+(y1-y0)*j/ny,z) for i in range(nx+1) for j in range(ny+1)]; F=[(i*(ny+1)+j,(i+1)*(ny+1)+j,(i+1)*(ny+1)+j+1,i*(ny+1)+j+1) for i in range(nx) for j in range(ny)]
    m=bpy.data.meshes.new(n); m.from_pydata(V,[],F); m.update(); o=bpy.data.objects.new(n,m); col.objects.link(o); return o
top=grid('top',-1.02,1.,-.4,.4,-.045,24,10); top.modifiers.new('c','COLLISION'); top.collision.thickness_outer=.004; top.collision.cloth_friction=45
cl=grid('cloth',x0,x1,-hw,hw,z,nx,ny); rng=np.random.default_rng(len(WHAT)*7+fem)
for v in cl.data.vertices: v.co.z+=.008*math.sin(v.co.x*17+v.co.y*9)+rng.normal()*.0006
m=cl.modifiers.new('cl','CLOTH'); q=m.settings; q.quality=5; q.mass=.2; q.tension_stiffness=40; q.compression_stiffness=40; q.shear_stiffness=20; q.bending_stiffness=.9 if WHAT!='bandF' else 2.5; q.air_damping=1.5
k=m.collision_settings; k.collision_quality=2; k.distance_min=.003; k.use_self_collision=False
E_=56; sc.frame_start=1; sc.frame_end=E_; m.point_cache.frame_end=E_; t=time.time()
for f in range(1,E_+1): sc.frame_set(f)
e=bpy.data.meshes.new_from_object(cl.evaluated_get(bpy.context.evaluated_depsgraph_get())); cl.modifiers.clear(); cl.data=e
q=get(cl); np.savez(f'{S}/st/{WHAT}.npz',q=q,n=[nx+1,ny+1]); print('PAÑO',WHAT,round(time.time()-t,1),q.min(0).round(3),q.max(0).round(3))
for n in('skin','hip','top'): bpy.data.objects[n].modifiers.clear()
for o in bpy.data.objects:
    if o.type!='MESH': continue
    for p in o.data.polygons: p.use_smooth=True
    mt=bpy.data.materials.new(o.name); mt.diffuse_color={'cloth':(.12,.35,.35,1),'top':(.5,.52,.55,1)}.get(o.name,(.6,.43,.35,1)); o.data.materials.clear(); o.data.materials.append(mt)
from mathutils import Vector
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); col.objects.link(co); sc.camera=co; cam.type='ORTHO'; cam.ortho_scale=1.15 if WHAT!='bandF' else .7
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='MATERIAL'; sc.display.shading.show_cavity=True; sc.render.resolution_x=640; sc.render.resolution_y=400
at=(-.12,0,.05) if WHAT!='bandF' else (.35,0,.08); loc=(at[0]-.35,-1.2,1.2); co.location=loc; co.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'{S}/st/c_{WHAT}.png'; bpy.ops.render.render(write_still=True)
