"""Resolve a light curtain under gravity and a passing breeze, then store one pose."""
import bpy as b
from math import sin, cos, pi
import numpy as np,os
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
nx=80;ny=120;verts=[];faces=[]
# The nine rings gather the heading into eight uneven folds.
for j in range(ny+1):
 h=j/ny
 for i in range(nx+1):
  u=i/nx
  a=u*16*pi
  amp=.034+.007*cos(8*u)+.004*sin(18*u)
  x=-1.5+.708*u+.16*h**2*u+.003*sin(2*a)
  y=1.026+amp*sin(a+.32*sin(pi*8*u)+h*.9*sin(u*7))-(.02+.21*u)*h*h
  z=2.74-2.443*h+.014*sin(u*14)*h+.038*h*u**3-.012*(1-cos(a))*.5*(1-h)**4
  verts.append((x,y,z))
  if i*j:
   k=len(verts)-1
   faces.append((k-nx-2,k-nx-1,k,k-1))
me=b.data.meshes.new('Fine voile');me.from_pydata(verts,[],faces);me.update()
o=b.data.objects.new('Drape',me);s.collection.objects.link(o)
group=o.vertex_groups.new(name='Gather')
group.add(list(range(0,nx+1,10)),1.,'REPLACE')
cl=o.modifiers.new('Gravity','CLOTH')
k=cl.settings
k.quality=6;k.mass=.09;k.air_damping=2.5
k.tension_stiffness=68;k.compression_stiffness=58;k.shear_stiffness=21;k.bending_stiffness=.105
k.bending_damping=.3;k.vertex_group_mass=group.name
cl.collision_settings.use_collision=False
for frame in range(1,38):
 # A brief draught, followed by the weight of the hem recovering.
 s.gravity=(2.28+1.81*sin(frame/6),-3.4-2.8*sin(frame/7),-9.81)
 s.frame_set(frame)
 dg=b.context.evaluated_depsgraph_get()
 ev=o.evaluated_get(dg)
 if frame in (14,21,27,32,37):
  v=np.array([p.co[:] for p in ev.data.vertices])
  print(frame,v.min(axis=0),v.max(axis=0),v[-1],flush=True)
  np.save(Path(os.environ['LIB'])/('soft%d.npy'%frame),v.reshape(ny+1,nx+1,3))
