"""Check packed data, the shot match and visibility presets after reopening the files."""
import bpy as b, os
from pathlib import Path
base=Path(os.environ.get('BASE','/workspace'))
out=Path(os.environ.get('OUT',base/'Tide'))
for key in ['Alaya-wood-school','Exodus']:
 b.ops.wm.open_mainfile(filepath=str(base/(key+'.blend')))
 s=b.context.scene
 mat=s.camera.matrix_world.copy()
 lens=s.camera.data.lens
 name=key+('-fjord' if key=='Exodus' else '')
 b.ops.wm.open_mainfile(filepath=str(out/(name+'.blend')))
 s=b.context.scene
 assert s.camera.matrix_world==mat and s.camera.data.lens==lens
 images=[im for im in b.data.images if im.source=='FILE']
 assert images
 for im in images:assert im.packed_file and min(im.size)>0, im.name
 print(name,len(images),'packed images',len(s.objects),'objects',s.camera.name)
 if key=='Exodus':
  assert not set(s.objects.keys()).intersection(['Moon','Far train','Night rain','Star'])
  assert len(s.objects['Cross swell'].data.polygons)==340*380
  assert s.camera.data.clip_end>960
  for cam in (s.camera,s.objects['02  Table']):
   # The highest ray through the top gasket must still hit the textured part.
   y=1.092
   top=cam.location.z+(1.634-cam.location.z)*(942-cam.location.y)/(y-cam.location.y)
   print('Sky clearance',cam.name,-5.6+197*586/887-top)
   assert top < -5.6+197*586/887
  assert any(im.name.startswith('fjord') for im in images)
 else:
  assert 'Wind • linen' not in s.objects
  voile=s.objects['Nine rings • cotton voile']
  assert len(voile.data.polygons)==80*120
  corners=[voile.data.vertices[i*10].co for i in range(9)]
  for i,co in enumerate(corners):
   assert (co-s.objects['Torus' if i==0 else 'Torus.%03d'%i].location).length<.035
  for frame in [1,2,3,4]:
   s.frame_set(frame)
   day=frame%2==1
   assert s.objects['chinese_armchair'].hide_render==(frame>2)
   assert s.objects['SchoolChair_01'].hide_render==(frame<3)
   assert s.objects['Light without an object'].hide_render==day
   assert abs(s.world.node_tree.nodes['Background'].inputs['Strength'].default_value-(.74 if day else .48))<1e-4
   for o in s.objects:
    if o.name.startswith(('chinese_console_table','Remembered books')):
     assert not o.visible_camera and o.visible_glossy
b.ops.wm.open_mainfile(filepath=str(out/'Exodus-painted.blend'))
s=b.context.scene
assert s.frame_end==6 and len(s.timeline_markers)==6
assert sum(ob.name.startswith('Channel') for ob in s.objects)==8
assert abs(s.objects['Cushion'].dimensions.y-.896)<.002
assert not s.objects['Outside • Pond'].is_holdout
for img in b.data.images:
 if img.source=='FILE':assert img.packed_file and min(img.size)>0
for i in range(1,7):
 s.frame_set(i)
 nd=b.data.materials['Passing paintings'].node_tree.nodes
 toggles=[int(n.inputs[0].default_value) for n in nd if n.type=='MIX_RGB']
 assert toggles==[int(j==i) for j in range(2,7)],(i,toggles)
print('Verified six passing paintings and two short seats')
