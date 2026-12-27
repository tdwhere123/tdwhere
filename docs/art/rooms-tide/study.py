import bpy as B, math, random, os
from math import pi,sin,cos
from mathutils import Vector,Euler,Matrix
from pathlib import Path
import numpy as np
D=Path(os.environ['LIB'])
HERE=Path(__file__).resolve().parent
which=os.environ['SET']
file=os.environ['AUX']
random.seed(608)
B.ops.wm.open_mainfile(filepath=str(Path(os.environ.get('BASE','/workspace'))/(which+'.blend')))
s=B.context.scene
s.frame_set(int(os.getenv('FRAME','1')))
# Use the modelling helpers without reloading the materials of the packed rooms.
import ast
source=HERE.parent/'rooms-light'/'materials.py'
tree=ast.parse(source.read_text())
tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef)]
exec(compile(tree,str(source),'exec'))
wall=None
src=HERE/('carriage.py' if os.getenv('PAINT') else 'voile.py' if which.startswith('Alaya') else 'crossing.py')
exec(compile(src.read_text(),str(src),'exec'))
B.ops.object.select_all(action='DESELECT')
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
 if os.getenv('MASK'):
  s.render.image_settings.color_mode='RGBA'
  s.render.film_transparent=True
  plate.is_holdout=True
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
