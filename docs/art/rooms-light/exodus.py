# EXODUS / a sleeping car past the end of land
s.name='EXODUS • The crossing'
sky((.014,.07,.19),.29)
s.view_settings.exposure=.32
navy=fabric('Marine mohair',(.003,.072,.066))
welt=fabric('Petrol piping',(.011,.112,.109))
leather=flat('Chestnut leather',(.096,.026,.007),.71)
linen=flat('Ceiling cloth',(.42,.37,.302),.73)
gold=glow('Wick',(1,.521,.145),4.7)
# compartment 2.18 metres across
box('Floor',(0,0,-.05),(2.26,2.63,.10),dark)
box('Carpet',(0,0,.002),(.69,2.55,.014),fabric('Wool',(.053,.014,.01)))
for sign in [-1,1]:
 x=sign
 box('Side',(x*1.12,0,1.14),(.085,2.50,2.30),wood)
 for j in range(10):
  y=-1.054+.226*j
  box('Panelling',(x*1.067,y,1.49),(.026,.22,.944),wood,.006)
  if j%2==0:box('Stringing',(x*1.053,y-.11,1.51),(.006,.005,.91),brass)
 # Tall banquettes with broad seat rolls, bolster and welt seams
 box('Seat carcass',(x*.75,.24,.171),(.654,1.78,.35),dark,.018)
 box('Toe kick',(x*.43,.24,.12),(.052,1.784,.204),wood,.01)
 box('Rail',(x*.409,.24,.292),(.012,1.762,.01),brass)
 box('Cushion',(x*.742,.23,.402),(.698,1.794,.175),navy,.078)
 box('Back pad',(x*.975,.23,.889),(.18,1.79,1.143),navy,.074)
 for j in range(8):
  y=-.555+j*.224
  o=box('Channel',(x*.879,y,.882),(.195,.231,.93),navy,.093);o.rotation_euler.y=x*.083
  ball('Button',(x*.787,y,.934),(.012,.015,.015),welt)
  tube('Seat seam',[(x*.928,y-.112,.459),(x*.59,y-.112,.492),(x*.438,y-.112,.474),(x*.393,y-.112,.412)],.0021,welt,curved=True)
 for h in (.354,.443):rod('Roll piping',(x*.399,-.61,h),(x*.399,1.079,h),.004,welt)
 box('Headrest',(x*.898,.23,1.334),(.221,1.795,.215),leather,.074)
 for h in [1.272,1.38]:rod('Welt',(x*.787,-.59,h),(x*.787,1.047,h),.003,oak)
 rod('Crown rail',(x*.928,-.67,1.457),(x*.928,1.099,1.457),.019,brass)
 # Riveted overhead rack
 for j in range(7):
  a=x*(.65+.061*j);rod('Rack tube',(a,-.721,1.701),(a,1.126,1.701),.011,brass)
 for y in [-.705,.176,1.075]:
  tube('Bracket',[(x*1.076,y,1.704),(x*.668,y,1.704),(x*.618,y,1.734),(x*.616,y,1.838)],.018,brass,curved=True)
  rod('Strut',(x*.663,y,1.69),(x*1.07,y,1.549),.013,brass)
 rod('Baggage rail',(x*.616,-.71,1.828),(x*.616,1.097,1.828),.014,brass)
 for j in range(26):rod('Rack bars',(x*.628,-.699+j*.071,1.708),(x*.628,-.699+j*.071,1.827),.003,brass)
 prop('vintage_suitcase',(x*.871,.237 if x==1 else .61,1.716),1.045,(pi/2,0,pi*.5*x),lambda n:n.startswith('vintage_suitcase_0'+str(1 if x==1 else 2)))
box('Headliner',(0,0,2.21),(2.25,2.6,.1),linen)
for y in [-.797,.078,.998]:
 tube('Arched beam',[(-1.074,y,1.75),(-1,y,1.956),(-.707,y,2.092),(0,y,2.142),(.707,y,2.092),(1,y,1.956),(1.074,y,1.75)],.039,wood,curved=True)
for x in [-.396,.396]:
 box('Architrave',(x,0,2.139),(.075,2.36,.051),wood,.019)
 box('Line',(x,0,2.115),(.008,2.36,.008),brass)
box('Apron',(0,1.17,.393),(2.20,.1,.791),wood)
box('Valance',(0,1.17,1.945),(2.2,.1,.569),wood)
for x in [-1,1]:
 box('Rebate',(x*.973,1.169,1.223),(.274,.105,.92),dark)
for y,w,h,b,m in [(1.11,1.69,.898,.057,dark),(1.079,1.686,.892,.031,wood),(1.053,1.68,.89,.009,brass),(1.092,1.61,.825,.011,ink)]:
 border(0,y,1.221,w,h,.081,b,m)
box('Sill',(0,1.072,.773),(1.92,.175,.034),wood,.012)
box('Inlay',(0,.99,.774),(1.841,.009,.007),brass)
for j in range(9):box('Vent',(0,1.112,.106+j*.035),(.73,.021,.023),ink)
# Walnut folding table.
box('Railway table',(0,.667,.729),(.72,.84,.055),wood,.027)
box('Edge inlay',(0,.667,.727),(.722,.842,.006),brass,.003)
spun('Pedestal',(0,.65,.011),[(0,.17),(.02,.17),(.031,.152),(.05,.088),(.08,.053),(.63,.053),(.706,.126)],brass)
lamp=(-.195,.677,.759)
spun('Lamp foot',lamp,[(0,.081),(.01,.081),(.017,.077),(.019,.056),(.035,.047),(.049,.027),(.051,.011),(.24,.011),(.269,.031),(.29,.024)],brass)
lampshade=spun('Pleated silk',lamp,[(.197,.134),(.371,.072)],gold,148,.006)
lampshade.visible_shadow=False
gt=gold.node_tree
facing=add(gt,'LayerWeight').outputs['Facing']
tint=ramp(gt,facing,[(0,(1,.565,.184)),(.82,(.52,.145,.019))])
connect(gt,next(n for n in gt.nodes if n.type=='EMISSION'),{0:tint})
for z,r in [(.197,.138),(.365,.079)]:spun('Shade trim',lamp,[(z,r),(z+.006,r)],brass)
spun('Finial',lamp,[(.375,.011),(.395,.013),(.398,.005)],brass)
point((-.195,.667,1.018),32,(1,.443,.134),.088)
prop('binder_notebook',(.094,.758,.757),.88,(0,0,-.104),lambda n:n=='binder_notebook')
prop('tea_set_01',(.151,.454,.758),1.14,(0,0,0),lambda n:'saucer_circular_03' in n)
prop('tea_set_01',(.151,.454,.766),1.12,(0,0,-1.42),lambda n:'cup_small_01' in n)
# View across a black ocean. Distant shore lights, ocean and moon are in world space.
m,t,p=material('Nocturne')
q=add(t,'NewGeometry').outputs['Position']
z=connect(t,add(t,'SeparateXYZ'),{0:q}).outputs[2]
n=noise(t,scaled(t,q,(.29,.23,.54)),1.22,6)
c=ramp(t,scalar(t,'MULTIPLY',z,.114),[(0,(.064,.121,.195)),(.205,(.009,.024,.078)),(.524,(.003,.009,.029)),(.93,(.003,.01,.044))])
c=shade(t,'MULTIPLY',c,ramp(t,n,[(.22,(.32,.5,.58)),(.71,(1.46,1.49,1.4))]))
e=connect(t,add(t,'Emission'),{0:c,1:.68});connect(t,t.nodes['Material Output'],{0:e.outputs[0]})
off=connect(t,add(t,'VectorMath',operation='DISTANCE'),{0:q,1:(1.74,14.95,2.284)}).outputs[1]
halo=ramp(t,scalar(t,'MULTIPLY',off,.568),[(0,(.6,.78,1)),(.284,(.032,.067,.125)),(.96,(0,0,0))])
connect(t,e,{0:shade(t,'ADD',c,halo)})
m.cycles.emission_sampling='NONE'
box('Sky',(0,15,3),(22,.1,18),m)
star=glow('Pale stars',(.79,.866,1),4.7)
for i in range(154):
 x=random.uniform(-4.6,4.6);z=random.uniform(1.1,5.05);r=.0026+.008*random.random()**4
 mesh('Star',[(x-r,12.7,z),(x,12.7,z+r),(x+r,12.7,z),(x,12.7,z-r)],[(0,1,2,3)],star)
ball('Moon',(1.47,12.26,2.102),(.273,.273,.273),glow('Lunar disc',(.85,.96,1),5.2))
box('Far train',(0,11.404,.963),(12.42,.069,.134),flat('Midnight enamel',(.042,.059,.061)),.003)
box('Roof line',(0,11.367,1.028),(12.42,.011,.004),glow('Thin light',(.58,.62,.72),.32),0)
for j in range(74):
 x=-5.95+j*.157
 if random.random()<.22:continue
 box('Other windows',(x,11.34,.947+sin(x*2)*.02),(.078,.021,.041),glow('Distant light',(1,.565,.21),random.uniform(.28,1.68)),0)
sea,t,p=material('Dark water',(.007,.023,.047),.096,.70)
w=add(t,'NewGeometry').outputs['Position']
a=noise(t,scaled(t,w,(.68,4.5,1)),4,3)
bump=connect(t,add(t,'Bump'),{'Height':a,'Distance':.065,'Strength':.38})
connect(t,p,{'Normal':bump.outputs[0]})
box('Sea',(0,8,.835),(20,13.4,.12),sea,0)
# Droplets suspended on the window glass.
drop,t,p=material('Condensation',(.88,.94,1),.07)
connect(t,p,{'Transmission Weight':.99,'IOR':1.333})
V=[];F=[]
for i in range(492):
 x=random.uniform(-.812,.812);z=random.uniform(.831,1.618)
 r=.00085+.0062*random.random()**4;stretch=1+random.random()**4*1.81
 for j in range(6):
  b=pi*(j/5-.5)
  for k in range(8):
   a=2*pi*k/8
   V.append((x+r*cos(a)*cos(b),1.155+.53*r*sin(a)*cos(b),z+r*stretch*sin(b)))
   if j:
    h=len(V)-9;u=h+1 if k<7 else h-7
    F.append((h,u,u+8,h+8))
drops=mesh('Night rain',V,F,drop)
for f in drops.data.polygons:f.use_smooth=True
box('Window plaque',(0,1.102,1.83),(.289,.026,.09),brass,.01)
lettering('N°   07',(0,1.084,1.83),.052,ink)
light('Window','AREA',(.29,1.66,1.42),(0,-.18,.79),20,(.196,.339,1),1.65)
light('Cool rim','AREA',(-.03,-1.54,1.38),(0,.71,.91),7,(.314,.425,.59),1.83)
light('Aisle','AREA',(.2,-.39,2.052),(0,.1,.41),14,(1,.556,.286),.806)
B.data.objects['Window'].visible_glossy=False
B.data.objects['Window'].data.specular_factor=0
s.camera=camera('01  Crossing',(.007,-2.8,1.227),(0,.654,1.099),51)
s.camera.data.dof.aperture_fstop=8
camera('02  Table',(.31,-.516,1.116),(0,.61,.904),39)
