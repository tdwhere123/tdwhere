"""Off-axis Cycles lighting. Keep indirect light from moving parts, clear primary rays."""
import bpy as B,os
from pathlib import Path
key=os.environ['AUX']
bench=key.startswith('bench')
file='do-it' if bench else 'SENTINEL'
B.ops.wm.open_mainfile(filepath=str(Path(os.getenv('BASE','/workspace'))/(file+'.blend')))
s=B.context.scene
D=Path(os.environ['LIB'])
cam=s.camera
side=1 if key.endswith('R') else -1 if key.endswith('L') else 0
x=side*1.14
focus=cam.location.y*-1-.83
cam.location.x+=x
cam.rotation_euler=(1.570796327,0,0)
cam.data.dof.use_dof=False
cam.data.lens=34 if side else 39
cam.data.shift_x=((-0.084/3.075 if bench else -.115/2.923)-x/focus)*cam.data.lens/36
cam.data.shift_y=(-.446/3.075 if bench else -.286/2.923)*cam.data.lens/36
for o in s.objects:
 if o.name.startswith(('Hobbed brass','Scribed ring','Web','Rivet','Outage')):o.visible_camera=False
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
