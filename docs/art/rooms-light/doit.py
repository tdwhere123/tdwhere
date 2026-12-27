s.name='do-it • Meshing bench'
sky((1,1,1),.65)
t=s.world.node_tree
env=add(t,'TexEnvironment',image=B.data.images.load(str(ORIG/'epping_forest_01/garden.hdr')))
uv=add(t,'TexCoord').outputs['Generated']
mapping=connect(t,add(t,'Mapping'),{0:uv,'Rotation':(0,.11,-1.11)})
connect(t,env,{0:mapping.outputs[0]})
connect(t,t.nodes['Background'],{'Color':env.outputs[0]})
paint=flat('Green enamel',(.027,.097,.084),.4,.16)
blue=flat('Prussian blue',(.012,.034,.083),.32,.28)
paper=flat('Contact print',(.046,.128,.24),.84)
steel=flat('Gunmetal',(.062,.077,.084),.34,.73)
box('Floor',(0,0,-.05),(4,6,.10),dark)
box('Apron',(0,.87,.497),(3.3,.16,1),paint)
box('Sill',(0,.82,1),(3.26,.29,.046),oak)
for x in [-1.48,1.48]:
 box('Return',(x,0,1.48),(.16,2,3),wall)
 box('Plaster',(x,.87,1.84),(.61,.16,1.72),wall)
for i in range(-3,4):
 box('Mullion',(.39*i,.88,1.92),(.046 if i%3 else .105,.123,1.8),wood)
for z in [1.045,1.59,2.13,2.67]:
 box('Rail',(0,.88,z),(2.37,.09,.042),wood)
for i in range(7):
 box('Laminated beech',(0,-.269+.125*i,.791),(2.18,.124,.106),oak,.002)
for x in [-.91,.91]:
 for y in [-.22,.403]:
  box('Trestle',(x,y,.375),(.137,.14,.75),wood)
  rod('Pin',(x,y-.079,.624),(x,y-.065,.624),.02,steel)
 box('Runner',(x,.1,.22),(.092,.746,.10),oak)
box('Lower shelf',(0,.11,.284),(1.91,.46,.056),wood)
box('Drawer carcass',(0,.05,.59),(1.69,.65,.31),dark)
for j in range(2):
 for i in range(3):
  x=.558*(i-1);z=.522+j*.14
  box('Drawer',(x,-.285,z),(.553,.045,.133),wood,.005)
  box('Label frame',(x,-.31,z+.016),(.108,.007,.045),brass)
  box('Label',(x,-.314,z+.016),(.10,.002,.037),milk)
  lettering(['M  4','M  6','M  8','24 T','14 T','1 : 1'][i+j*3],(x,-.316,z+.016),.019,ink)
  tube('Pull',[(x+u,-.309+v,z-.027) for u,v in [(-.068,0),(-.064,-.029),(.064,-.029),(.068,0)]],.006,brass,False,True)
prop('old_drill_press',(-.757,.162,.844),.95,(0,0,.33))
prop('metal_toolbox',(.814,.23,.844),1,(0,0,-.06))
prop('hand_plane_no4',(-.528,-.214,.844),1,(0,0,.29))
box('Bench plate',(.038,.054,.865),(.722,.262,.041),steel,.009)
box('Wear strip',(.038,-.066,.883),(.696,.016,.007),brass)
def circle(x,y,z,r,material,w=.002):
 tube('Scribed ring',[(x+r*cos(a*pi/72),y,z+r*sin(a*pi/72)) for a in range(144)],w,material,True)
# Oxide around the teeth and much finer polishing marks on the face.
t=brass.node_tree
uv=add(t,"TexCoord").outputs["Object"]
oxide=noise(t,uv,23,5)
patina=ramp(t,oxide,[(.22,(.10,.085,.038)),(.52,(.51,.244,.052)),(.82,(.75,.44,.135))])
fine=noise(t,uv,394,2)
marks=connect(t,add(t,"Bump"),{"Strength":.17,"Distance":.00027,"Height":fine})
connect(t,t.nodes["Principled BSDF"],{"Base Color":patina,"Roughness":scalar(t,"MULTIPLY",fine,.68),"Normal":marks.outputs[0]})
def wheel(x,z,n,phase):
 pitch=.0095*n
 box('Pillar',(x,.115,(z+.887)/2),(.065,.081,z-.886),paint,.011)
 box('Foot',(x,.113,.906),(.161,.104,.042),paint,.008)
 rod('Bearing',(x,.177,z),(x,.058,z),.058,steel)
 rod('Journal',(x,.177,z),(x,-.056,z),.020,chrome)
 rod('Hub',(x,.05,z),(x,-.038,z),.044,brass)
 rod('Boss',(x,-.038,z),(x,-.047,z),.034,steel)
 v=[];f=[]
 for i in range(n):
  for u,h in [(-.5,-1.2),(-.36,-1.2),(-.318,-.93),(-.24,.1),(-.144,1),(.144,1),(.24,.1),(.318,-.93),(.36,-1.2)]:
   a=phase+(i+u)*2*pi/n
   for r,y in [(pitch-.05,-.025),(pitch+h*.019,-.025),(pitch+h*.019,.016),(pitch-.05,.016)]:
    v.append((x+r*cos(a),y,z+r*sin(a)))
 for i in range(0,len(v),4):
  for j in range(4):
   k=(i+4)%len(v);l=(j+1)%4
   f.append((i+j,i+l,k+l,k+j))
 ob=mesh('Hobbed brass • %dT'%n,v,f,brass)
 b=ob.modifiers.new('Deburr','BEVEL');b.width=.0012;b.segments=3
 for r in [pitch-.044,pitch-.031]:circle(x,-.025,z,r,brass,.0016)
 for i in range(6):
  a=phase+pi*i/3;r=pitch-.044
  o=box('Web',(x+.5*r*cos(a),0,z+.5*r*sin(a)),(r,.027,.024),brass,.005)
  o.rotation_euler.y=-a
  rod('Rivet',(x+r*cos(a),-.028,z+r*sin(a)),(x+r*cos(a),-.024,z+r*sin(a)),.005,chrome)
a=.39
wheel(-.118,1.164,24,a)
wheel(-.118+.361*cos(a),1.164+.361*sin(a),14,a+pi/14)
box('Plan',(.032,-.192,.8447),(.58,.199,.0012),paper)
for x,r in [(-.082,.079),(.048,.049)]:
 for j in range(3):
  tube('Construction',[(x+(r-j*.009)*cos(u*pi/45),-.192+(r-j*.009)*sin(u*pi/45),.8456) for u in range(90)],.0006,milk,True)
for i in range(8):
 rod('Index',(.179,-.27+i*.01,.846),(.3,-.27+i*.01,.846),.0005,milk)
rod('Pencil',(.127,-.136,.849),(.26,-.21,.849),.004,brass)
# Ceiling pendant
rod('Cord',(.667,.272,1.941),(.667,.272,3),.005,ink)
spun('Enamel',(.667,.272,1.747),[(0,.19),(.006,.192),(.025,.177),(.08,.12),(.13,.085),(.15,.044),(.198,.04),(.205,0)],blue)
ball('Bulb',(.667,.272,1.778),(.054,.054,.062),glow('Porcelain',(1,.73,.41),3))
point((.667,.272,1.709),9,(1,.65,.31),.09)
light('Sun','SUN',(.96,1.7,2.4),(0,0,1),8.5,(1,.66,.33),.065)
light('Skylight','AREA',(-.78,.684,1.81),(0,0,1.04),58,(.79,.91,1),1.1)
light('Bounce','AREA',(-1.37,-1.7,1.42),(0,0,1),44,(1,.82,.63),1.47)
s.camera=camera('01  Atelier',(.084,-3.03,1.528),(0,.045,1.082),43)
s.camera.data.dof.aperture_fstop=2.35
camera('02  Tooth contact',(.54,-.794,1.435),(.092,0,1.257),51)
