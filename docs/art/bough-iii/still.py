"""Render a still from the exported GLB using Blender 4.3 Cycles."""
import os, bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.getenv("BOUGH_GLB","bough-iii.glb")))
scene=bpy.context.scene
scene.frame_set(202)
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.getenv('SAMPLES','16'))
scene.cycles.max_bounces=5
scene.cycles.use_denoising=False
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.resolution_x=1800
scene.render.resolution_y=1100
scene.render.resolution_percentage=int(os.getenv('SIZE','100'))
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
world=bpy.data.worlds.new("Indigo")
scene.world=world
world.use_nodes=True
nodes=world.node_tree.nodes
links=world.node_tree.links
env=nodes['Background']
env.inputs['Color'].default_value=(.43,.52,.68,1)
env.inputs['Strength'].default_value=.37
bg=nodes.new('ShaderNodeBackground')
bg.inputs['Color'].default_value=(.006,.016,.036,1)
ray=nodes.new('ShaderNodeLightPath')
def blend(nodes,links,a,b,weight,out):
 m=nodes.new('ShaderNodeMixShader')
 links.new(a,m.inputs[1]);links.new(b,m.inputs[2])
 if isinstance(weight,float):m.inputs[0].default_value=weight
 else:links.new(weight,m.inputs[0])
 links.new(m.outputs[0],out)
blend(nodes,links,env.outputs[0],bg.outputs[0],ray.outputs['Is Camera Ray'],nodes['World Output'].inputs['Surface'])
for mat in bpy.data.materials:
 if mat.name not in ['Blush silk','New growth','Rose buds']:continue
 nodes=mat.node_tree.nodes;links=mat.node_tree.links
 bsdf=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
 dest=next(n for n in nodes if n.type=='OUTPUT_MATERIAL')
 translucent=nodes.new('ShaderNodeBsdfTranslucent')
 links.new(bsdf.inputs['Base Color'].links[0].from_socket,translucent.inputs[0])
 blend(nodes,links,bsdf.outputs[0],translucent.outputs[0],.235 if mat.name=='Blush silk' else .18,dest.inputs[0])
def aim(obj,dest):
 obj.rotation_euler=(Vector(dest)-obj.location).to_track_quat('-Z','Y').to_euler()
def softbox(pos,color,strength,size):
 bpy.ops.object.light_add(type='AREA',location=pos)
 obj=bpy.context.object
 obj.data.color=color;obj.data.energy=strength;obj.data.shape='DISK';obj.data.size=size
 aim(obj,(0,0,0))
softbox((-.3,-.29,.44),(1,.884,.801),4.6,.25)
softbox((.19,.31,.34),(1,.79,.62),6.7,.19)
softbox((.42,-.44,.01),(.68,.81,1),1.92,.32)
shots={
 'full':((-.110,-1.224,.152),(0,0,.002),49,0),
 'wood':((-.249,-.321,.048),(-.169,-.02,-.044),46,15),
 'bloom':((.131,-.226,.067),(.154,-.05,.032),51,21)
}
name=os.getenv('SHOT','full')
def make_camera(name):
 pos,target,lens,aperture=shots[name]
 bpy.ops.object.camera_add(location=pos)
 cam=bpy.context.object
 cam.name='Camera • '+name
 aim(cam,target)
 cam.data.lens=lens
 cam.data.clip_start=.001
 cam.data.dof.use_dof=bool(aperture)
 if aperture:
  cam.data.dof.focus_distance=(cam.location-Vector(target)).length-.012
  cam.data.dof.aperture_fstop=aperture
 return cam

if os.getenv("SAVE_BLEND"):
 scene.frame_start=0
 scene.frame_end=384
 scene.render.fps=24
 cameras={key:make_camera(key) for key in shots}
 scene.camera=cameras['full']
 for f,label in [(0,'Buds'),(106,'Unfold'),(202,'Bloom'),(282,'Falling'),(384,'Spent')]:
  scene.timeline_markers.new(label,frame=f)
 bpy.ops.object.select_all(action='DESELECT')
 scene.frame_set(202)
 scene.render.filepath='//renders/bough-iii-'
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    sp=area.spaces.active
    sp.clip_start=.001
    sp.overlay.show_overlays=False
    sp.region_3d.view_distance=.75
    sp.region_3d.view_perspective='CAMERA'
    sp.shading.type='SOLID'
    sp.shading.color_type='TEXTURE'
 bpy.ops.file.pack_all()
 bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.environ['SAVE_BLEND']),compress=True)
else:
 scene.camera=make_camera(name)
 scene.render.filepath=os.path.abspath(os.getenv('IMAGE',name+'.png'))
 bpy.ops.render.render(write_still=True)
