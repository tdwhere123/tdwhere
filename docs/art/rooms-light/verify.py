"""Open each packed room independently in Blender 4.3."""
import bpy as b,os
from pathlib import Path
for name in ['Alaya-wood-school','Exodus','SENTINEL','do-it']:
 b.ops.wm.open_mainfile(filepath=str(Path(os.environ.get('OUT','/workspace'))/(name+'.blend')))
 s=b.context.scene
 images=[im for im in b.data.images if im.source=='FILE']
 assert images
 for im in images:assert im.packed_file and min(im.size)>0, im.name
 print(name,len(images),'packed images',len(s.objects),'objects',s.camera.name)
 assert len(b.data.cameras)>=2 and s.camera
 if name.startswith('Alaya'):
  assert not any('Cooper Hewitt' in o.name for o in s.objects)
  for frame in [1,2,3,4,1]:
   s.frame_set(frame)
   day=frame%2==1
   assert s.objects['chinese_armchair'].hide_render==(frame>2)
   assert s.objects['SchoolChair_01'].hide_render==(frame<3)
   assert s.objects['Light without an object'].hide_render==day
   assert abs(s.world.node_tree.nodes['Background'].inputs['Strength'].default_value-(.74 if day else .48))<1e-4
   assert abs(s.view_settings.exposure-(0 if day else .36))<1e-4
   for o in s.objects:
    if o.name.startswith(('chinese_console_table','Remembered books')):
     assert not o.visible_camera and o.visible_glossy
