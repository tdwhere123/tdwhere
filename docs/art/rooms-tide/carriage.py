# Earlier "five hours" painting on the far side of the observation carriage.
for ob in list(s.objects):
 if ob.name.partition('.')[0] in {
  'Sea','Sky','Star','Moon','Far train','Roof line','Other windows','Night rain',
  'Window plaque','Moulding','Rebate','Valance','Sill','Inlay','Apron','Seat carcass',
  'Toe kick','Rail','Cushion','Back pad','Channel','Button','Seat seam','Roll piping',
  'Headrest','Welt','Crown rail'} or ob.type=='FONT':
  B.data.objects.remove(ob,do_unlink=True)
s.name='Exodus • passing paintings'
s.camera.location=(0,-2.54,1.207)
s.camera.rotation_euler=(Vector((0,.65,1.09))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.lens=52;s.camera.data.dof.aperture_fstop=16
wood=B.data.materials['Walnut'];dark=B.data.materials['Rosewood'];brass=B.data.materials['Patina']
navy=B.data.materials['Marine mohair'];welt=B.data.materials['Petrol piping']
leather=B.data.materials['Chestnut leather'];ink=B.data.materials['Bakelite']
for x in [-1,1]:
 # A short, four-channel seat on either side of the table, set back from the aisle.
 box('Seat carcass',(x*.781,.482,.18),(.591,.876,.35),dark,.018)
 box('Toe kick',(x*.499,.482,.124),(.051,.885,.21),wood,.012)
 box('Rail',(x*.469,.482,.26),(.014,.884,.01),brass)
 box('Cushion',(x*.772,.482,.404),(.61,.896,.17),navy,.072)
 box('Back pad',(x*.983,.491,.786),(.165,.916,.97),navy,.046)
 for j in range(4):
  y=.155+j*.224
  ob=box('Channel',(x*.903,y,.805),(.155,.23,.772),navy,.072)
  ob.rotation_euler.y=x*.078
  ball('Button',(x*.832,y,.867),(.012,.014,.014),welt)
  if j>0:
   tube('Seat seam',[(x*.928,y-.112,.459),(x*.59,y-.112,.49),(x*.516,y-.112,.479),(x*.47,y-.112,.422)],.0021,welt,curved=True)
 box('Headrest',(x*.925,.487,1.209),(.186,.935,.164),leather,.057)
 for h in (1.17,1.25):
  rod('Welt',(x*.83,.062,h),(x*.83,.919,h),.0028,brass)
 rod('Crown rail',(x*.937,.035,1.303),(x*.937,.945,1.303),.015,brass)
 # Exposed end panel, steam-bent return on the armrest.
 box('End panel',(x*.786,.035,.266),(.562,.049,.42),wood,.028)
 border(x*.786,.009,.258,.458,.306,.038,.003,brass)
 box('End inset',(x*.786,.007,.258),(.43,.016,.276),dark,.025)
 tube('Arm rest',[(x*.99,.047,1.184),(x*.933,.047,.81),(x*.837,.047,.696),(x*.577,.047,.696),(x*.529,.047,.65),(x*.529,.047,.454)],.021,brass,curved=True)
 rod('Leather grip',(x*.816,.047,.699),(x*.59,.047,.699),.03,leather)
for x in [-1,1]:
 box('Rebate',(x*1.045,1.169,1.358),(.152,.105,1.239),dark)
box('Apron',(0,1.17,.37),(2.20,.1,.743),wood)
box('Valance',(0,1.17,2.096),(2.2,.1,.271),wood)
for y,w,h,b,m in [(1.11,1.96,1.238,.046,dark),(1.079,1.958,1.231,.029,wood),(1.053,1.947,1.224,.009,brass),(1.092,1.894,1.168,.011,ink)]:
 border(0,y,1.353,w,h,.105,b,m)
box('Sill',(0,1.068,.74),(2.09,.156,.036),wood,.01)
box('Inlay',(0,.984,.74),(2.05,.009,.007),brass)
# Ground at a distance, with the same horizon and time series as the old site.
m,t,p=material('Passing paintings')
uv=add(t,'TexCoord').outputs['UV']
frames=[D/('pond%d.png'%i) for i in [4,1,2,3,0]]+[HERE.parents[2]/'src/assets/ground/home-painted-2560.webp']
for i,path in enumerate(frames):
 node=add(t,'TexImage',image=B.data.images.load(str(path)),extension='EXTEND')
 connect(t,node,{0:uv})
 if not i:rgb=node.outputs[0]
 else:
  mix=connect(t,add(t,'MixRGB'),{1:rgb,2:node.outputs[0]})
  for k in range(1,7):
   mix.inputs[0].default_value=float(k==i+1)
   mix.inputs[0].keyframe_insert(data_path='default_value',frame=k)
  rgb=mix.outputs[0]
emit=connect(t,add(t,'Emission'),{0:rgb,1:1.01})
connect(t,t.nodes['Material Output'],{0:emit.outputs[0]})
m.cycles.emission_sampling='NONE';finish(t)
s.frame_end=6
for j,n in enumerate(['Dusk','Night','Dawn','Day','Rain','Zhujiajian']):
 s.timeline_markers.new(n,frame=j+1)
s.frame_set(1)
plate=mesh('Outside • Pond',[(-10,12,-4.55),(10,12,-4.55),(10,12,8.0),(-10,12,8.0)],[(0,1,2,3)],m)
corners=plate.data.uv_layers.new().data
for i,(x,z) in enumerate([(-1,-1),(1,-1),(1,1),(-1,1)]):
 corners[i].uv=(.5+x*1.28,.5+z*1.28)
l=B.data.objects['Window'].data
l.energy=40;l.color=(.38,.48,.87)
B.data.objects['Aisle'].data.energy=8
B.data.objects['Cool rim'].data.energy=5
