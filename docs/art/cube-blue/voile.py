"""Bake the folds once in cloth UV space. Transparency stays view dependent at runtime."""
import bpy as B,os,gzip,json
from pathlib import Path
import numpy as np
src=Path(os.getenv("BASE","/workspace/Tide"))
out=Path(os.environ["LIB"])
B.ops.wm.open_mainfile(filepath=str(src/"Alaya-wood-school.blend"))
s=B.context.scene
o=next(o for o in s.objects if o.name.startswith('Nine rings'))
m=o.data

nx=min([i for i in m.polygons[0].vertices if i>1])-1
ny=len(m.vertices)//(nx+1)-1
print('grid',nx,ny,flush=True)
assert (nx+1)*(ny+1)==len(m.vertices)
uv=m.uv_layers.new(name='Cotton')
lookup={}
for v in m.vertices:
 j,i=divmod(v.index,nx+1)
 x,y,z=o.matrix_world@v.co
 key=tuple(round(a*6000) for a in (x,z,-y))
 lookup[key]=(i/nx,1-j/ny)
for l in m.loops:
 j,i=divmod(l.vertex_index,nx+1)
 uv.data[l.index].uv=(i/nx,1-j/ny)
source=Path('../cube-light/assets')
raw=bytearray(gzip.decompress((source/'home.bin').read_bytes()))
pos=0
for name,count,indices in json.loads((source/'home.json').read_text()):
 vs=np.ndarray((count,8),dtype='<i2',buffer=raw,offset=pos)
 if name in ('Sheer cotton','Turned edge','Heading tape'):
  for v in vs:
   key=tuple(v[:3])
   if key not in lookup:
    if name=='Heading tape':continue
    key=min(lookup,key=lambda p:sum((int(a)-b)**2 for a,b in zip(key,p)))
   v[6:8]=np.round(np.array(lookup[key])*4096)
 pos=(pos+count*16+indices*(4 if count>65535 else 2)+3)&~3
Path('assets/home.bin').write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
B.ops.object.select_all(action='DESELECT')
o.select_set(True)
B.context.view_layer.objects.active=o
im=B.data.images.new("Radiance",width=384,height=640,float_buffer=True)
for mat in m.materials:
 tree=mat.node_tree
 output=tree.nodes['Material Output'].inputs[0]
 mix=output.links[0].from_node.inputs[1].links[0].from_socket
 tree.links.new(mix,output)
 target=tree.nodes.new('ShaderNodeTexImage')
 target.image=im
 tree.nodes.active=target
for obj in s.objects:
 if obj.name.startswith(('Haze','Stitch')):obj.hide_render=True
s.cycles.samples=24
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.render.bake.margin=2
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
for frame,label in [(4,'blue'),(3,'sun')]:
 s.frame_set(frame)
 B.ops.object.bake(type='COMBINED',use_clear=True)
 im.save_render(str(out/(label+'.png')),scene=s)
