"""Blender 4.3. Extract evaluated world-space triangles, split normals by surface."""
from pathlib import Path
import numpy as np, bpy as b, json, gzip, os
from collections import defaultdict
folder=Path(os.getenv('BASE','/workspace'))
out=Path('assets')
out.mkdir(exist_ok=True)
for name,key in [('SENTINEL','sent'),('do-it','bench')]:
 b.ops.wm.open_mainfile(filepath=str(folder/(name+'.blend')))
 s=b.context.scene

 # The authoring files use Z-up and look along +Y. Convert once to WebGL's Y-up.
 groups=defaultdict(list)
 dg=b.context.evaluated_depsgraph_get()
 for obj in s.objects:
  if obj.type not in {'CURVE','MESH','FONT'} or obj.hide_render or not obj.visible_camera:continue
  if obj.name.startswith('Outage'):continue
  ev=obj.evaluated_get(dg)
  m=ev.to_mesh()
  if not m or not len(m.polygons):continue
  m.calc_loop_triangles()
  def field(src,attr,n,dtype=np.float32):
   a=np.empty((len(src),n),dtype=dtype);src.foreach_get(attr,a.ravel());return a
  tri=field(m.loop_triangles,'loops',3,np.int32)
  indices=field(m.loops,'vertex_index',1,np.int32)[:,0]
  model=np.array(ev.matrix_world,dtype=np.float32)[:3]
  xyz=field(m.vertices,'co',3)@model[:,:3].T+model[:,3]
  normal=field(m.corner_normals,'vector',3)@np.linalg.inv(model[:,:3])
  normal/=np.maximum(1e-7,np.linalg.norm(normal,axis=1)[:,None])
  def up(arr):return arr[:,[0,2,1]]*[1,1,-1]
  attrib=np.concatenate([up(xyz[indices])*(2400 if obj.location.y>5 else 6000),up(normal)*32760],axis=1)
  attrib=np.clip(np.round(attrib),-32767,32767).astype('<i2')
  slots=field(m.loop_triangles,'material_index',1,np.int32)[:,0]
  for slot in np.unique(slots):
   label=m.materials[slot].name.split('.')[0]
   if obj.location.y>5:label='city/'+label
   if obj.name.startswith(('Hobbed brass','Web','Scribed ring','Rivet')):
    big=(np.linalg.norm(xyz[:,[0,2]].mean(axis=0)-[-.118,1.164])<.226)
    label='gear24' if big else 'gear14'
   groups[label].append(attrib[tri[slots==slot]].reshape(-1,6))
  ev.to_mesh_clear()
 data=bytearray();info=[]
 for label,chunks in groups.items():
  vertices,idx=np.unique(np.concatenate(chunks),axis=0,return_inverse=True)
  info.append([label,len(vertices),idx.size])
  data.extend(vertices.tobytes())
  data.extend(idx.astype('<u4' if len(vertices)>65535 else '<u2').tobytes())
  while len(data)%4:data.append(0)
 print(key,info)
 (out/(key+'.bin')).write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
 (out/(key+'.json')).write_text(json.dumps(info,ensure_ascii=False))
