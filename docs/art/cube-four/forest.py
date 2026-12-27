import bpy as b, os
from pathlib import Path
b.ops.wm.open_mainfile(filepath=str(Path(os.getenv('BASE','/workspace'))/'do-it.blend'))
s=b.context.scene
for o in s.objects:
 if o.type!="CAMERA":o.animation_data_clear();o.hide_render=True
s.camera.rotation_euler=(1.570796327,0,0)
s.camera.data.lens=15
s.camera.data.dof.use_dof=False
s.render.resolution_percentage=100
s.render.resolution_x=1600;s.render.resolution_y=800
s.cycles.samples=2
s.cycles.use_denoising=False
s.render.image_settings.file_format='PNG'
s.render.filepath=os.environ['LIB']+'/forest.png'
b.ops.render.render(write_still=True)
