"""Run on a freshly reopened .blend."""
import bpy as b
s=b.context.scene
images=[im for im in b.data.images if im.source=='FILE']
assert images and all(im.packed_file for im in images)
for im in images:assert min(im.size)>0,im.name
assert len(b.data.cameras)==4
for o in s.objects:
 if o.name.startswith(('chinese_console_table','Remembered books')):
  assert not o.visible_camera and o.visible_glossy
assert len([ob for ob in s.objects if ob.name.startswith('Remembered books')])==9
for frame in [1,2,3,4,1]:
 f=1 if frame in (1,3) else 2
 s.frame_set(frame)
 seat=b.data.objects["Cooper Hewitt • 1924-6-1"]
 assert seat.hide_render==(frame<=2)
 print('seat extent',seat.dimensions[:],seat.scale[:],seat.hide_viewport)
 if frame>2:assert abs(seat.dimensions.z-.9964)<.003
 assert b.data.objects["chinese_armchair"].hide_render==(frame>2)
 light=b.data.objects['Light without an object']
 bg=s.world.node_tree.nodes['Background']
 print('LOOK',f,light.hide_render,b.data.lights['Side window'].energy,bg.inputs['Strength'].default_value,s.view_settings.exposure)
 assert light.hide_render==(f==1)
 assert b.data.objects['Opaline lamp'].hide_render==(f==1)
 assert abs(b.data.lights['Side window'].energy-(227 if f==1 else 55))<.0001
 assert abs(bg.inputs['Strength'].default_value-(.74 if f==1 else .48))<.0001
 assert abs(s.view_settings.exposure-(0 if f==1 else .36))<.0001
print(len(images),'packed images',len(s.objects),'scene objects')
