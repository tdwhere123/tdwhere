def add(t,typ,**kwargs):
 n=t.nodes.new('ShaderNode'+typ)
 for a,v in kwargs.items():setattr(n,a,v)
 return n
def connect(t,node,inputs):
 for k,v in inputs.items():
  if hasattr(v,'node'):t.links.new(v,node.inputs[k])
  else:node.inputs[k].default_value=v
 return node
def material(name,col=(.28,.23,.16),rough=.45,metal=0):
 m=B.data.materials.new(name);m.use_nodes=True;t=m.node_tree
 p=t.nodes.get('Principled BSDF')
 connect(t,p,{'Base Color':(*col,1),'Roughness':rough,'Metallic':metal})
 return m,t,p
def image(t,path,uv=None,lin=False):
 im=B.data.images.load(str(ORIG/path),check_existing=True)
 if lin:im.colorspace_settings.name='Non-Color'
 n=add(t,'TexImage',image=im)
 if uv:t.links.new(uv,n.inputs[0])
 return n.outputs[0]
def shade(t,mode,a,b,f=1):
 return connect(t,add(t,'MixRGB',blend_type=mode),{0:f,1:a,2:b}).outputs[0]
def ramp(t,v,points):
 n=connect(t,add(t,'ValToRGB'),{0:v});r=n.color_ramp
 for i,(pos,col) in enumerate(points):
  el=r.elements[i] if i<2 else r.elements.new(pos)
  el.position=pos;el.color=(*col,1)
 return n.outputs[0]
def noise(t,uv,scale,detail=4):
 return connect(t,add(t,'TexNoise'),{0:uv,'Scale':scale,'Detail':detail,'Roughness':.63}).outputs[0]
def scaled(t,uv,f):return connect(t,add(t,'VectorMath',operation='MULTIPLY'),{0:uv,1:f}).outputs[0]
def scalar(t,op,a,b):return connect(t,add(t,'Math',operation=op),{0:a,1:b}).outputs[0]
def finish(t):
 # A readable path from input textures to the material output in the saved file.
 seen=set();rows={}
 def place(n,depth):
  if n in seen:return
  seen.add(n);r=rows.get(depth,0);rows[depth]=r+1
  n.location=(400-depth*330,400-570*r)
  for i in n.inputs:
   for l in i.links:place(l.from_node,depth+1)
 for n in t.nodes:
  if n.type in ('OUTPUT_MATERIAL','OUTPUT_WORLD'):place(n,0)
def timber(name,tint,scan=False):
 m,t,p=material(name)
 uv=add(t,'TexCoord').outputs['UV']
 folder='wood/Wood092_2K-JPG_' if scan else 'wood_table_worn/'
 color=image(t,folder+('Color' if scan else 'Diffuse')+'.jpg',uv)
 n=image(t,folder+('NormalGL' if scan else 'nor_gl')+'.jpg',uv,True)
 r=image(t,folder+('Roughness' if scan else 'Rough')+'.jpg',uv,True)
 normal=connect(t,add(t,'NormalMap'),{'Color':n,'Strength':.73}).outputs[0]
 if scan:
  disp=image(t,folder+'Displacement.jpg',uv,True)
  normal=connect(t,add(t,'Bump'),{'Normal':normal,'Distance':.0009,'Height':disp,'Strength':.42}).outputs[0]
 connect(t,p,{'Base Color':shade(t,'MULTIPLY',color,(*tint,1)),'Normal':normal,'Roughness':r})
 return m
def mesh(name,v,f,mat):
 me=B.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
 ob=B.data.objects.new(name,me);s.collection.objects.link(ob)
 if mat:me.materials.append(mat)
 return ob
def box(name,xyz,dim,mat,b=.003):
 x,y,z=[i*.5 for i in dim]
 v=[(i*x,j*y,k*z) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
 o=mesh(name,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],mat)
 o.location=xyz
 uv=o.data.uv_layers.new().data;dx,dy=random.random(),random.random()
 for face in o.data.polygons:
  axis=[i for i in range(3) if abs(face.normal[i])<.5]
  if mat!=wall:axis.sort(key=lambda i:-dim[i])
  u,v=axis
  for idx in face.loop_indices:
   p=o.data.vertices[o.data.loops[idx].vertex_index].co
   k=2.85 if mat==wall else 1.25
   uv[idx].uv=(dx+p[u]/k,dy+p[v]/k)
 if b:
  be=o.modifiers.new('Rounded arris','BEVEL');be.width=b;be.segments=3;be.harden_normals=True
 return o
def rod(name,start,end,r,mat):
 a=Vector(start);b=Vector(end)
 B.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=(a-b).length,location=(a+b)/2)
 o=B.context.object;o.name=name;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 o.data.materials.append(mat);return o
def light(name,kind,point,target,power,color,size):
 l=B.data.lights.new(name,kind);o=B.data.objects.new(name,l);s.collection.objects.link(o)
 o.location=point;o.rotation_euler=(Vector(target)-Vector(point)).to_track_quat('-Z','Y').to_euler()
 l.color=color;l.energy=power
 if kind=='SUN':l.angle=size
 else:l.shape='DISK';l.size=size
 return o
def camera(name,pos,focus,lens):
 c=B.data.cameras.new(name);o=B.data.objects.new(name,c);s.collection.objects.link(o)
 o.location=pos;o.rotation_euler=(Vector(focus)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
 c.lens=lens;c.clip_start=.025;c.dof.use_dof=True;c.dof.focus_distance=(Vector(pos)-Vector(focus)).length;c.dof.aperture_fstop=5.6
 return o
def flat(name,color,r=.5,metal=0):
 return material(name,color,r,metal)[0]
wall=flat('Muted plaster',(.315,.286,.23),.82)
wood=timber('Walnut',(.56,.365,.257))
oak=timber('Golden oak',(.83,.63,.48),True)
dark=timber('Rosewood',(.164,.116,.092))
brass=flat('Patina',(.55,.28,.074),.31,.88)
chrome=flat('Steel',(.32,.33,.335),.33,.86)
ink=flat('Bakelite',(.009,.012,.011),.38)
milk=flat('Ivory',(.85,.775,.59))
def fabric(name,color):
 m,t,p=material(name,color,.72)
 st=add(t,'TexCoord').outputs['Object']
 v=noise(t,st,310,2)
 fiber=connect(t,add(t,'Bump'),{'Strength':.24,'Height':v,'Distance':.001}).outputs[0]
 connect(t,p,{'Normal':fiber,'Sheen Weight':.26,'Sheen Roughness':.37,'Base Color':shade(t,'MULTIPLY',(*color,1),v,.39)})
 return m
def glow(name,col,energy):
 m,t,p=material(name)
 emit=connect(t,add(t,'Emission'),{'Color':(*col,1),'Strength':energy})
 connect(t,t.nodes['Material Output'],{0:emit.outputs[0]})
 m.cycles.emission_sampling='NONE'
 return m
def sky(color,k):
 s.world=B.data.worlds.new('Surround');s.world.use_nodes=True
 s.world.node_tree.nodes['Background'].inputs[0].default_value=(*color,1)
 s.world.node_tree.nodes['Background'].inputs[1].default_value=k
def ball(name,pos,dim,mat):
 B.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=1,location=pos)
 ob=B.context.object;ob.scale=dim;ob.data.materials.append(mat);ob.name=name
 for f in ob.data.polygons:f.use_smooth=True
 return ob
def tube(name,points,r,mat,closed=False,curved=False):
 c=B.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;c.use_fill_caps=True
 sp=c.splines.new('BEZIER' if curved else 'POLY')
 if curved:
  sp.bezier_points.add(len(points)-1)
  for v,co in zip(sp.bezier_points,points):
   v.co=co;v.handle_left_type=v.handle_right_type='AUTO'
 else:
  sp.points.add(len(points)-1)
  for v,co in zip(sp.points,points):v.co=(*co,1)
 sp.use_cyclic_u=closed
 ob=B.data.objects.new(name,c);s.collection.objects.link(ob);c.materials.append(mat)
 return ob
def border(x,y,z,w,h,r,b,mat):
 pts=[]
 for j in range(4):
  u=1 if j in (0,3) else -1;v=1 if j<2 else -1
  for i in range(11):
   a=pi/2*(j+i/10)
   pts.append((x+u*(w/2-r)+r*cos(a),y,z+v*(h/2-r)+r*sin(a)))
 return tube('Moulding',pts,b,mat,True)
def spun(name,pos,profile,mat,count=64,ribs=0):
 v=[];f=[]
 for j,(h,r) in enumerate(profile):
  for i in range(count):
   a=2*pi*i/count;rad=r+(i%2)*ribs
   v.append((rad*cos(a),rad*sin(a),h))
   if j:
    k=(j-1)*count+i;l=(j-1)*count+(i+1)%count;f.append((k,l,l+count,k+count))
 o=mesh(name,v,f,mat);o.location=pos
 for p in o.data.polygons:p.use_smooth=not ribs
 return o
def point(pos,w,col,r):
 l=B.data.lights.new('Spill','POINT');l.color=col;l.energy=w;l.shadow_soft_size=r
 o=B.data.objects.new(l.name,l);s.collection.objects.link(o);o.location=pos
def prop(key,pos,scale=1,rot=(0,0,0),pick=None):
 before=set(s.objects)
 B.ops.import_scene.gltf(filepath=str(D/key/(key+'.gltf')))
 imported=list(set(s.objects)-before)
 B.context.view_layer.update()
 parts=[]
 for ob in imported:
  if ob.type=='MESH' and (not pick or pick(ob.name)):
   parts.append((ob,Euler(rot).to_matrix().to_4x4()@ob.matrix_world.copy()))
 for ob,trans in parts:ob.parent=None;ob.matrix_world=trans
 for ob in imported:
  if all(ob!=part for part,_ in parts):B.data.objects.remove(ob,do_unlink=True)
 corners=[tr@Vector(c) for o,tr in parts for c in o.bound_box]
 lo=Vector(tuple(min(v[i] for v in corners) for i in range(3)))
 hi=Vector(tuple(max(v[i] for v in corners) for i in range(3)))
 mid=(lo+hi)/2;mid.z=lo.z
 print('SIZE',key,tuple(round(x*scale,3) for x in hi-lo))
 for o,tr in parts:o.matrix_world=Matrix.Translation(Vector(pos)-mid*scale)@Matrix.Scale(scale,4)@tr
 return [o for o,tr in parts]
def lettering(string,center,size,mat):
 c=B.data.curves.new('Type','FONT');c.body=string;c.align_x='CENTER';c.align_y='CENTER';c.size=size;c.space_character=1.15
 ob=B.data.objects.new(string,c);s.collection.objects.link(ob)
 ob.location=center;ob.rotation_euler.x=pi/2;c.materials.append(mat)
 return ob
