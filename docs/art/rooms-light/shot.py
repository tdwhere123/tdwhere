import bpy as B, math, random, os
from math import pi,sin,cos
from mathutils import Vector,Euler,Matrix
from pathlib import Path
D=Path(os.environ['LIB'])
ORIG=Path(os.environ['ORIG'])
HERE=Path(__file__).resolve().parent
which=os.environ['SET']
file=os.environ['AUX']
random.seed(48)
def school():
 B.ops.wm.open_mainfile(filepath=os.environ.get('ROOM','/workspace/Alaya.blend'))
 s=B.context.scene
 assert not any('Cooper Hewitt' in o.name for o in s.objects)
 wood=B.data.objects['chinese_armchair']
 B.ops.object.select_all(action='DESELECT')
 B.ops.import_scene.gltf(filepath=str(D/'SchoolChair_01/SchoolChair_01.gltf'))
 chair=B.data.objects['SchoolChair_01']
 chair.rotation_euler.z=-.47
 chair.scale=(.965,)*3
 chair.location=(.47,-.411,-min(c[2] for c in chair.bound_box)*.965)
 # Repeat the two previous light settings after frame 2 to compare the chairs.
 for action in list(B.data.actions):
  for fc in action.fcurves:
   keys=[tuple(pt.co) for pt in fc.keyframe_points]
   for x,y in keys:fc.keyframe_points.insert(x+2,y)
 for ob,second in [(wood,False),(chair,True)]:
  for n in range(1,5):
   ob.hide_viewport=ob.hide_render=(n>=3)!=second
   for k in ['hide_render','hide_viewport']:ob.keyframe_insert(data_path=k,frame=n)
 s.frame_end=4
 s.timeline_markers.new('03  Classroom / Rain',frame=3)
 s.timeline_markers.new('04  Classroom / Evening',frame=4)
 for tt in B.data.texts:
  if tt.name.startswith('Read me'):tt.write('Frames 3 and 4: school chair, same camera and lighting, CC0 Poly Haven SchoolChair_01.\n')
 s.frame_set(int(os.getenv('FRAME','3')))
 return s
if which=='school':
 s=school()
else:
 B.ops.wm.read_factory_settings(use_empty=True)
 s=B.context.scene
 s.render.engine='CYCLES'
 s.view_settings.view_transform='AgX'
 s.view_settings.look='AgX - Medium High Contrast'
 for name in ('materials',which):
  src=HERE/(name+'.py')
  exec(compile(src.read_text(),str(src),'exec'))
 for m in list(B.data.materials)+[s.world]:
  if m.use_nodes:finish(m.node_tree)
 B.ops.object.select_all(action='DESELECT')
 for screen in B.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    sp=area.spaces.active;sp.clip_start=.01;sp.overlay.show_overlays=False
    sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='TEXTURE'
if os.getenv("DETAIL"):
 s.camera=next(o for o in s.objects if o.type=="CAMERA" and o.name.startswith("02"))
s.cycles.use_denoising=False
s.cycles.max_bounces=6
s.cycles.diffuse_bounces=3
s.cycles.glossy_bounces=4
s.cycles.transparent_max_bounces=10
s.cycles.sample_clamp_indirect=5
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
if os.getenv('SAVE'):
 s.cycles.samples=96;s.render.resolution_x=s.render.resolution_y=1440
 s.render.filepath='//renders/'+which+'-'
 B.ops.file.pack_all()
 B.ops.wm.save_as_mainfile(filepath=os.environ['SAVE'],compress=True)
if not os.getenv('ONLY_SAVE'):
 s.cycles.samples=int(os.getenv('SPP','6'))
 s.render.resolution_x=s.render.resolution_y=int(os.getenv('RES','440'))
 s.view_layers[0].cycles.denoising_store_passes=True
 s.use_nodes=True
 tree=s.node_tree
 layer=next(n for n in tree.nodes if n.type=='R_LAYERS')
 for key in ('Albedo','Normal'):
  out=tree.nodes.new('CompositorNodeOutputFile')
  out.base_path=str(D)
  out.format.file_format='OPEN_EXR';out.format.color_depth='32';out.format.color_mode='RGB'
  out.file_slots[0].path=file+key
  tree.links.new(layer.outputs['Denoising '+key],out.inputs[0])
 s.render.filepath=str(D/(file+'-raw.png'))
 B.ops.render.render(write_still=True)
 for key in ('Albedo','Normal'):
  (D/(file+key+str(s.frame_current).zfill(4)+'.exr')).rename(D/(file+key+'0001.exr'))
