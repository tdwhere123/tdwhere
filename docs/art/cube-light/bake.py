"""Render radiance samples from two off-axis eyes plus additional clean plates of the window reveal."""
import bpy as B,os
from pathlib import Path
key=os.environ['AUX']
train=key.startswith('car')
file='Exodus-painted' if train else 'Alaya-wood-school'
B.ops.wm.open_mainfile(filepath=str(Path(os.getenv('BASE','/workspace/Tide'))/(file+'.blend')))
s=B.context.scene
s.frame_set(1 if train else 3 if 'day' in key else 4)
D=Path(os.environ['LIB'])
cam=s.camera
side=1 if key.endswith('R') else -1 if key.endswith('L') else 0
x=side*(.96 if train else 1.54)
focus=2.19 if train else 3.84
cam.location.x+=x
cam.rotation_euler=(1.570796327,0,0)
cam.data.dof.use_dof=False
cam.data.lens=41 if train else 37
cam.data.shift_x=((0 if train else .02156)-x/focus)*cam.data.lens/36
cam.data.shift_y=(-.03668 if train else -.02464)*cam.data.lens/36
for o in s.objects:
 if o.name.startswith(('Nine rings','Stitch','Cotton loop','Haze')):o.visible_camera=False
 if o.name.startswith('Haze'):o.hide_render=True
 if o.name.startswith('Pool'):o.visible_camera=False
s.render.resolution_percentage=100
s.render.resolution_x=s.render.resolution_y=int(os.environ['RES'])
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.cycles.samples=int(os.environ['SPP'])
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=2
s.cycles.use_denoising=False
s.view_layers[0].cycles.denoising_store_passes=True
s.use_nodes=True
tree=s.node_tree
layer=next(n for n in tree.nodes if n.type=='R_LAYERS')
for k in ('Albedo','Normal'):
 out=tree.nodes.new('CompositorNodeOutputFile')
 out.base_path=str(D)
 out.format.file_format='OPEN_EXR';out.format.color_depth='32';out.format.color_mode='RGB'
 out.file_slots[0].path=key+k
 tree.links.new(layer.outputs['Denoising '+k],out.inputs[0])
s.render.filepath=str(D/(key+'-raw.png'))
B.ops.render.render(write_still=True)
for k in ('Albedo','Normal'):
 (D/(key+k+str(s.frame_current).zfill(4)+'.exr')).rename(D/(key+k+'0001.exr'))
