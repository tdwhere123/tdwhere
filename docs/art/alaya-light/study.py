"""Alaya / High water. Blender 4.3 Cycles. Geometry in metres. +Y looks out."""
import bpy as B, math, random, os
from math import pi,sin,cos
from mathutils import Vector,Euler
from pathlib import Path
D=Path(os.environ.get('LIB','/workspace/scratch/light'))
random.seed(95)
B.ops.wm.read_factory_settings(use_empty=True)
s=B.context.scene
s.render.engine='CYCLES'
s.cycles.samples=int(os.getenv('SPP',8))
s.cycles.use_denoising=False
s.cycles.max_bounces=7;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=4
s.cycles.transparent_max_bounces=10;s.cycles.sample_clamp_indirect=6
s.render.resolution_percentage=100
s.render.resolution_x=s.render.resolution_y=int(os.getenv('RES',480))
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=float(os.getenv('EV','0'))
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
 im=B.data.images.load(str(D/path),check_existing=True)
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
def walls():
 m,t,p=material('Limewash • old flood line')
 a=add(t,'TexCoord').outputs['Object']
 w=add(t,'NewGeometry').outputs['Position']
 uv=add(t,'TexCoord').outputs['UV']
 c=image(t,'painted_plaster_wall/Diffuse.jpg',uv)
 patina=image(t,'blue_plaster_weathered/Diffuse.jpg',uv)
 z=connect(t,add(t,'SeparateXYZ'),{0:w}).outputs[2]
 drips=noise(t,scaled(t,w,(3,3,.55)),8)
 h=scalar(t,'ADD',z,scalar(t,'MULTIPLY',drips,.112))
 wet=ramp(t,h,[(.68,(1,1,1)),(.704,(0,0,0))])
 col=shade(t,'MIX',shade(t,'MULTIPLY',c,(1,.985,.79,1)),shade(t,'MULTIPLY',patina,(.33,.54,.57,1)),wet)
 stain=ramp(t,h,[(.18,(.20,.29,.24)),(.39,(.83,.84,.68)),(.67,(.55,.45,.32)),(.726,(.97,.97,.89))])
 normal=connect(t,add(t,'NormalMap'),{'Color':image(t,'painted_plaster_wall/nor_gl.jpg',uv,True),'Strength':.81})
 connect(t,p,{'Base Color':shade(t,'MULTIPLY',col,stain),'Normal':normal.outputs[0],'Roughness':.79})
 return m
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
wall=walls();frame=timber('Oiled window mullions',(.29,.35,.38),True)
beam=timber('Aged beams',(.41,.53,.58));sash=timber('Honey ash',(.58,.62,.55),True)
brass=material('Oxidised brass',(.39,.20,.061),.38,.82)[0]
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
def asset(key,pos,scale=1,yaw=0):
 B.ops.object.select_all(action='DESELECT')
 B.ops.import_scene.gltf(filepath=str(D/key/(key+'.gltf')))
 objects=[o for o in B.context.selected_objects if o.type=='MESH']
 for o in objects:
  o.location.rotate(Euler((0,0,yaw)));o.location=Vector(pos)+o.location*scale
  o.scale*=scale;o.rotation_mode='XYZ';o.rotation_euler.rotate_axis('Z',yaw)
 return objects
# shell and window reveal
box('Floor',(0,-.72,-.06),(3.88,6.28,.12),beam)
for side in [-1,1]:
 x=side*1.83
 box('Lime plaster',(x,-.72,1.59),(.15,4.86,3.18),wall)
 box('Jamb return',(side*1.595,1.42,1.59),(.43,.19,3.18),wall)
 box('Post',(side*1.73,1.27,1.57),(.089,.14,3.14),beam,.009)
 box('Post',(side*1.73,-.75,1.57),(.089,.14,3.14),beam,.009)
 box('Low rail',(side*1.74,-.74,.65),(.052,4.14,.045),frame)
box('Ceiling',(0,-.5,3.13),(3.8,5,.16),wall)
for y in (-1.4,-.05,1.19):box('Cross beam',(0,y,2.96),(3.62,.162,.205),beam,.01)
box('Under window',(0,1.42,.336),(2.76,.19,.672),wall)
box('Lintel',(0,1.42,2.95),(2.76,.19,.46),wall)
box('Window ledge',(0,1.303,.69),(2.88,.35,.067),sash,.008)
box('Window apron',(0,1.292,.645),(2.82,.119,.073),frame)
for i in range(7):
 x=(i-3)*.451
 w=.066 if i in (0,6) else .042 if i%2==0 else .024
 box('Stile',(x,1.4,1.72),(w,.091,2.024),frame)
 box('Bead',(x,1.354,1.72),(w*.58,.018,2.018),sash)
 if i in (2,4):
  box('Escutcheon',(x,1.34,1.37),(.025,.016,.116),brass)
  rod('Latch',(x,1.31,1.37),(x+.075,1.31,1.37),.008,brass)
for z,h in [(.761,.078),(1.61,.028),(2.22,.065),(2.69,.086)]:
 box('Transom',(0,1.4,z),(2.77,.088,h),frame)
 box('Bead',(0,1.352,z+.24*h),(2.77,.02,.37*h),sash)
# An unoccupied chair. The table exists in reflected rays only.
chair=asset('chinese_armchair',(.502,-.246,.003),.781,-.48) if not os.getenv('ROCK') else asset('Rockingchair_01',(.53,-.13,-.126),1.20,-.82)
if os.getenv('MUSEUM') or os.getenv('SAVE'):
 museum=asset('seat',(.491,-.34,.001),.001,-.482)
 for o in museum:
  o.name='Cooper Hewitt • 1924-6-1'
  nt=o.data.materials[0].node_tree
  norm=next(n for n in nt.nodes if n.type=='NORMAL_MAP')
  norm.space='OBJECT'
  original=norm.inputs['Color'].links[0].from_socket
  split=connect(nt,add(nt,'SeparateXYZ'),{0:original})
  rgb=connect(nt,add(nt,'CombineXYZ'),{0:split.outputs[0],1:scalar(nt,'SUBTRACT',1.,split.outputs[2]),2:split.outputs[1]})
  connect(nt,norm,{'Color':rgb.outputs[0],'Strength':.72})
  print('Museum chair',o.dimensions[:],len(o.data.polygons))
 if os.getenv('MUSEUM'):
  for o in chair:o.hide_render=True
table=asset('chinese_console_table',(-.518,.561,.001),.817,.055)
def memory(ob):
 ob.visible_camera=bool(os.getenv('DESK'));ob.visible_shadow=False;ob.visible_diffuse=False;ob.visible_transmission=False
for o in table:o.scale.z*=1.43;memory(o)
# A slim stack of books stands out against the window in the reflected room.
for i in range(3):
 col=[(.46,.055,.017),(.03,.083,.071),(.53,.066,.015)][i]
 leather=material('Faded cover',col,.67)[0];paper=material('Pages',(.91,.825,.629),.83)[0]
 for dz,th,ma in [(0,.003,leather),(.018,.033,paper),(.036,.003,leather)]:
  o=box('Remembered books',(-.598,.521,.778+.04*i+dz),(.29,.22,th),ma,.001);o.rotation_euler.z=.22-.13*i;memory(o)
fern=asset('fern_02',(0,0,0))
leaf=fern[0].data.materials[0].node_tree
shader=next(n for n in leaf.nodes if n.type=='BSDF_PRINCIPLED')
connect(leaf,shader,{'Alpha':image(leaf,'fern_02/alpha.png',lin=True)})
for i,o in enumerate(sorted(fern,key=lambda x:x.name)):
 o.location=[(-1.28,1.29,.712),(1.51,.96,.159),(-1.54,.65,.165),(-1.5,-.97,.105)][i]
 o.scale*= [.62,1.28,1.4,1.42][i];o.rotation_euler.z+=1.84*i
trees=asset('pachira_aquatica_01',(0,0,0))
for o in trees:
 i='abcd'.index(o.name[-1])
 if 'leaves' in o.name:
  leaf=o.data.materials[0].node_tree
  shader=next(n for n in leaf.nodes if n.type=='BSDF_PRINCIPLED')
  if i==0:connect(leaf,shader,{'Alpha':image(leaf,'pachira_aquatica_01/alpha.png',lin=True)})
 o.location=[(-1.67,.97,.125),(1.64,1.099,.155),(1.438,1.69,2.36),(-2.96,3.86,-.43)][i]
 o.scale*= [1.135,.864,1.121,1.749][i]
 o.rotation_euler=Euler([(0,.07,-.1),(0,-.2,-.64),(0,-1.34,-.16),(0,.25,-.28)][i])
# A translucent voile with unequal pleats, a stitched hem and a billowing sweep.
cloth,t,p=material('Voile',(.81,.789,.68),.8)
trans=connect(t,add(t,'BsdfTranslucent'),{0:(.99,.945,.82,1)})
mix=connect(t,add(t,'MixShader'),{0:.53,1:p.outputs[0],2:trans.outputs[0]})
connect(t,t.nodes['Material Output'],{0:connect(t,add(t,'MixShader'),{0:.44,1:mix.outputs[0],2:add(t,'BsdfTransparent').outputs[0]}).outputs[0]})
rod('Brass pole',(-1.58,1.026,2.777),(1.58,1.026,2.777),.014,brass)
def curtain(side,w,n):
 nx,ny=172,86;v=[];f=[]
 for j in range(ny+1):
  h=j/ny
  for i in range(nx+1):
   a=i/nx;phase=a*pi*2*n+.62*sin(15*a+h*4)+h*.51
   bow=sin(pi*h*.94)
   wind=(.21+.79*a)*h**2
   x=side*(1.501-w*a*(.94+.27*h)-.08*bow)-.15*bow+.605*wind+.043*h*sin(6*a+h*5)
   y=1.032+.045*sin(phase)+.012*sin(phase*2.1+h)-.29*bow-wind*(.85+.15*cos(phase*.32))
   z=2.745-2.52*h+wind*(.58+.096*sin(phase*.37)+.036*sin(phase))+h*.021*cos(phase)+wind*.091*sin(16*a+5*h)
   v.append((x,y,z))
   if i*j:
    k=len(v)-1;f.append((k-nx-2,k-nx-1,k,k-1))
 o=mesh('Wind • linen',v,f,cloth)
 for poly in o.data.polygons:poly.use_smooth=True
 for i in range(n+1):
  x=side*(1.5-w*i/n)
  B.ops.mesh.primitive_torus_add(major_radius=.025,minor_radius=.003,location=(x,1.026,2.769),rotation=(0,pi/2,0),major_segments=20,minor_segments=6)
  B.context.object.data.materials.append(brass)
curtain(-1,.708,8)
# Water, subtle crossed ripples; actual ray-traced reflection of the room.
water,t,p=material('Still rain',(.012,.068,.072),.033)
connect(t,p,{'IOR':1.333,'Metallic':.56,'Coat Weight':.44,'Coat Roughness':.036,'Coat IOR':1.333})
v=add(t,'NewGeometry').outputs['Position']
a=noise(t,scaled(t,v,(.55,1.8,1)),9,2.3)
b=noise(t,scaled(t,v,(.68,1.41,1)),2.8,2)
bump=connect(t,add(t,'Bump'),{'Height':b,'Distance':.012,'Strength':.42})
connect(t,p,{'Normal':connect(t,add(t,'Bump'),{'Height':a,'Distance':.003,'Strength':.31,'Normal':bump.outputs[0]}).outputs[0]})
# The surface uses shallow radial wave trains at the points of impact.
pool=[];cells=[];nx=410;ny=380
for i in range(ny+1):
 y=-2.58+i*4/ny
 for j in range(nx+1):
  x=-1.83+j*3.66/nx
  h=0.
  for X,Y,R in [(-1.08,-1.26,.146),(.316,-1.36,.142),(-.875,-1.918,.228),(.97,.025,.12),(.443,-.12,.306)]:
   d=math.hypot(x-X,y-Y)
   if d<R+.1:
    h+=.00051*math.exp(-((d-R+.059)/.066)**2)*sin(108*(d-R))
  pool.append((x,y,.163+h))
  if j*i:
   k=len(pool)-1;cells.append((k-nx-2,k-nx-1,k,k-1))
surface=mesh('Pool',pool,cells,water)
for q in surface.data.polygons:q.use_smooth=True
# Small fallen petals. No flower or branch is attached to the chair.
rose=material('Rose porcelain',(.816,.283,.196),.48)[0]
for cx,cy,count in [(-1.243,.14,4),(-.44,-1.661,3),(-.99,-.695,2),(.126,-.676,2),(.823,-1.682,4),(-.411,-.449,1)]:
 for j in range(count):
  x=cx+random.uniform(-.137,.137);y=cy+random.uniform(-.232,.232)
  size=random.uniform(.65,1.27)
  v=[];f=[]
  for k in range(10):
   r=k/9
   for l in range(7):
    a=l/3-1
    v.append((size*.013*sin(r*pi*.914)*a,size*.037*r,size*(.004*a*a+.005*sin(4.5*r)+.004)))
    if k*l:
     q=len(v)-1;f.append((q-8,q-7,q,q-1))
  ob=mesh('Petal',v,f,rose);ob.location=(x,y,.163);ob.rotation_euler.z=random.uniform(-pi,pi)
# Light from the canopy, a warm directional key and a broad cool bounce.
world=s.world=B.data.worlds.new('Park • after rain');world.use_nodes=True;t=world.node_tree
env=add(t,'TexEnvironment',image=B.data.images.load(str(D/'epping_forest_01/garden.hdr')))
uv=add(t,'TexCoord').outputs['Generated']
mapping=connect(t,add(t,'Mapping'),{0:uv,'Rotation':(0,.064,float(os.getenv('ROT','-2.80')))})
connect(t,env,{0:mapping.outputs[0]})
connect(t,t.nodes['Background'],{'Color':env.outputs[0],'Strength':.74})
def light(name,kind,point,target,power,color,size):
 l=B.data.lights.new(name,kind);o=B.data.objects.new(name,l);s.collection.objects.link(o)
 o.location=point;o.rotation_euler=(Vector(target)-Vector(point)).to_track_quat('-Z','Y').to_euler()
 l.color=color;l.energy=power
 if kind=='SUN':l.angle=size
 else:l.shape='DISK';l.size=size
 return o
light('Rain break','SUN',(-3.42,4,3.28),(0,0,0),9.1,(1,.807,.575),.036)
light('North sky','AREA',(-.55,1.93,2.2),(.35,0,1),63,(.71,.91,1),2.8)
light('Sea bounce','AREA',(-.5,-2.95,1.61),(.6,0,.89),27,(.35,.678,.89),3.2)
light('Skylight','AREA',(-1.585,-1.96,2.31),(.43,-.09,.97),17,(.55,.76,.9),1.99)
# Diffusion in the air is sparse and local to the window.
# Afternoon light from a second opening just left of the observer.
light('Side window','AREA',(-1.629,-1.702,2.46),(.48,-.16,.93),float(os.getenv('KEY','227')),(1,.706,.399),.21)
def flag(y,z,w,h):
 o=box('Off-camera flag',(-1.252,y,z),(.036,w,h),beam,0)
 o.visible_camera=False;o.visible_glossy=False;o.visible_diffuse=False
flag(-2.06,2.15,.832,.98)
flag(-.815,2.15,.709,.98)
flag(-1.41,2.463,.59,.33)
flag(-1.41,1.739,.59,.39)
flag(-1.487,2.066,.029,.58)
flag(-1.343,2.066,.021,.58)
flag(-1.41,2.149,.59,.016)
if os.getenv('AIR','1')=='1':
 vol,t,p=material('Morning mist')
 t.nodes.remove(p)
 mist=connect(t,add(t,'VolumeScatter'),{'Color':(.8,.846,.85,1),'Density':.008,'Anisotropy':.47})
 connect(t,t.nodes['Material Output'],{'Volume':mist.outputs[0]})
 box('Haze',(0,-.613,1.63),(3.49,3.79,2.93),vol,0)
 s.cycles.volume_bounces=1
packing=bool(os.getenv('SAVE'))
if packing:
 daytime_objects=set(s.objects)
 daytime_light={l.name:(l.energy,tuple(l.color)) for l in B.data.lights}
if os.getenv('MUSEUM') and not packing:B.data.lights['Sea bounce'].energy=59
if os.getenv('DUSK') or packing:
 # Only the pool shows the light source. Illumination still reaches the living room.
 t=world.node_tree
 connect(t,t.nodes['Background'],{'Color':shade(t,'MULTIPLY',env.outputs[0],(.081,.235,.63,1)),'Strength':.48})
 for name,energy,col in [('Rain break',1.82,(.249,.55,1)),('North sky',35,(.19,.50,1)),('Sea bounce',12,(.15,.43,.77)),('Skylight',6,(.33,.50,.79)),('Side window',55,(.37,.54,1))]:
  lightdata=B.data.lights[name]
  lightdata.energy=energy;lightdata.color=col
 if 'Morning mist' in B.data.materials:
  next(n for n in B.data.materials['Morning mist'].node_tree.nodes if n.type=='VOLUME_SCATTER').inputs['Density'].default_value=.019
 s.view_settings.exposure=.36
 x,y=-.066,.535
 def lathe(title,profile,mat):
  v=[];f=[];count=80
  for j,(h,r) in enumerate(profile):
   for i in range(count):
    a=i*pi*2/count
    v.append((x+r*cos(a),y+r*sin(a),.774+h))
    if j:
     a=(j-1)*count+i;b=(j-1)*count+(i+1)%count
     f.append((a,b,b+count,a+count))
  ob=mesh(title,v,f,mat)
  for poly in ob.data.polygons:poly.use_smooth=True
  memory(ob)
 lathe('Foot',[(0,.001),(0,.072),(.007,.075),(.018,.074),(.026,.048),(.035,.025),(.06,.012),(.115,.012),(.12,.027),(.13,.042)],brass)
 shadeglass,tree,bs=material('Apricot glass',(.96,.662,.381),.32)
 connect(tree,bs,{'Emission Color':(1,.406,.085,1),'Emission Strength':6})
 lathe('Opaline lamp',[(.127,.033),(.132,.091),(.142,.106),(.169,.112),(.204,.096),(.24,.057),(.25,.026),(.251,.001)],shadeglass)
 lathe('Rim',[(.128,.035),(.132,.091),(.14,.107),(.144,.107)],brass)
 lathe('Cap',[(.25,.029),(.255,.029),(.272,.007),(.278,.001)],brass)
 bulb=B.data.lights.new('Light without an object','POINT')
 bulb.energy=39;bulb.color=(1,.392,.094);bulb.shadow_soft_size=.119
 emitter=B.data.objects.new(bulb.name,bulb);s.collection.objects.link(emitter)
 emitter.location=(x,y,.952)
 light('Pool bounce','AREA',(-.41,-.933,.292),(.469,-.29,.69),10.1,(1,.491,.167),.751)
def camera(name,pos,focus,lens):
 c=B.data.cameras.new(name);o=B.data.objects.new(name,c);s.collection.objects.link(o)
 o.location=pos;o.rotation_euler=(Vector(focus)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
 c.lens=lens;c.clip_start=.025;c.dof.use_dof=True;c.dof.focus_distance=(Vector(pos)-Vector(focus)).length;c.dof.aperture_fstop=5.6
 return o
cam=camera('01 • High water',(-.148,-4.43,1.065),(-.057,-.21,.961),45)
cam2=camera('02 • Seat',(1.305,-2.025,.88),(.485,-.219,.738),53)
cam4=camera('04 • Pergolesi',(1.075,-1.882,.777),(.468,-.308,.605),54)
cam3=camera('03 • Memory',(-.31,-3.07,.78),(-.23,.15,.269),46)
s.camera=[cam,cam2,cam3,cam4][int(os.getenv('CAM',1))-1]
for m in list(B.data.materials)+[world]:
 if m.use_nodes:finish(m.node_tree)
if os.environ.get('SAVE'):
 # Two frame markers are independent lighting presets. No scripts run on load.
 def pair(data,key,a,b):
  for frame,val in ((1,a),(2,b),(3,a),(4,b)):
   setattr(data,key,val)
   data.keyframe_insert(data_path=key,frame=frame)
 for l in B.data.lights:
  if l.name in daytime_light:
   power,rgb=daytime_light[l.name]
   pair(l,'energy',power,l.energy);pair(l,'color',rgb,tuple(l.color))
   if l.name=='Sea bounce':l.energy=59;l.keyframe_insert(data_path='energy',frame=3)
 for o in set(s.objects)-daytime_objects:pair(o,'hide_render',True,False)
 for o in s.objects:
  if o.name.startswith(('Off-camera','Haze')):o.display_type='WIRE'
  if not o.visible_camera and o.type=='MESH' and o.name!='Haze':o.display_type='WIRE'
 tone=world.node_tree.nodes['Background']
 pair(tone.inputs['Color'].links[0].from_node.inputs[0],'default_value',0.,1.)
 pair(tone.inputs['Strength'],'default_value',.74,.48)
 if 'Morning mist' in B.data.materials:pair(mist.inputs['Density'],'default_value',.008,.019)
 pair(s.view_settings,'exposure',0.,.36)
 for obs,reverse in [(chair,False),(museum,True)]:
  for o in obs:
   for f in (1,2,3,4):
    o.hide_render=(f>2)!=reverse
    o.keyframe_insert(data_path='hide_render',frame=f)
    o.hide_viewport=o.hide_render
    o.keyframe_insert(data_path='hide_viewport',frame=f)
 s.frame_start=1;s.frame_end=4
 s.timeline_markers.new('01  After rain',frame=1)
 s.timeline_markers.new('02  Blue hour',frame=2)
 s.timeline_markers.new('03  Cooper Hewitt • Day',frame=3)
 s.timeline_markers.new('04  Cooper Hewitt • Dusk',frame=4)
 s.frame_set(1)
 s.name='ALAYA • After rain'
 notes=B.data.texts.new('Read me')
 notes.write('Frame 1   After rain     /     Frame 2   Blue hour\nFrames 3 and 4   Cooper Hewitt, Smithsonian Design Museum, 1924-6-1 (CC0)\nF12 in Cycles for the water, lighting and reflected desk.\nCameras 01, 02 and 03 show the full room, wood and water respectively.\nAll assets packed. CC0 asset credits in the project README.\n')
 B.ops.object.select_all(action='DESELECT')
 for screen in B.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    sp=area.spaces.active;sp.clip_start=.01;sp.overlay.show_overlays=False;sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='TEXTURE'
 s.cycles.samples=128;s.render.resolution_x=s.render.resolution_y=1600
 B.ops.file.pack_all();B.ops.wm.save_as_mainfile(filepath=os.getenv('SAVE'),compress=True)
else:
 if os.environ.get('AUX'):
  s.view_layers[0].cycles.denoising_store_passes=True
  s.use_nodes=True
  tree=s.node_tree
  layer=next(n for n in tree.nodes if n.type=='R_LAYERS')
  for key in ('Albedo','Normal'):
   out=tree.nodes.new('CompositorNodeOutputFile')
   out.base_path=str(D)
   out.format.file_format='OPEN_EXR';out.format.color_depth='32';out.format.color_mode='RGB'
   out.file_slots[0].path=os.environ['AUX']+key
   tree.links.new(layer.outputs['Denoising '+key],out.inputs[0])
 s.render.filepath=os.getenv('OUT',str(D/'test.png'))
 B.ops.render.render(write_still=True)
