# SENTINEL / the final human reviewer
s.name='SENTINEL • Section 7'
sky((.042,.12,.161),.24)
s.view_settings.exposure=.47
finishgreen=flat('Control room enamel',(.05,.113,.11),.37,.22)
paper=flat('Uncoated paper',(.69,.64,.504),.78)
cream=flat('Aged ABS',(.377,.366,.274),.44)
jade=glow('Phosphor',(.128,1,.521),2.16)
grid=glow('Graticule',(.075,.493,.21),.28)
night=glow('Last light',(.075,.22,.245),.37)
ruby=glow('Alarm',(.99,.033,.005),3.36)
box('Floor',(0,0,-.06),(2.62,3,.12),ink)
box('Roof',(0,0,2.398),(2.62,3,.12),finishgreen)
box('Spandrel',(0,1.184,.53),(2.65,.115,1.06),finishgreen)
box('Sill',(0,1.109,1.047),(2.485,.259,.056),chrome)
for side in [-1,1]:
 x=side*1.224
 box('Cabinet',(x,0,1.194),(.083,2.316,2.39),ink)
 for j in range(5):
  y=-.91+j*.452
  box('Access door',(x*.953,y,1.176),(.052,.444,2.304),finishgreen,.009)
  for k in range(10):box('Vent',(x*.932,y,1.63+.025*k),(.029,.289,.011),ink,.004)
  for z in [1.29,2.04]:
   for v in [-.157,.157]:ball('Bolt',(x*.929,y+v,z),(.006,.009,.009),chrome)
  box('Handle',(x*.921,y-.179,1.062),(.042,.018,.159),chrome,.006)
 for i in range(3):
  rod('Conduit',(x*(.876-.079*i),-1.417,2.214),(x*(.876-.079*i),1.134,2.214),.038,chrome)
  for y in [-.59,.04,.745]:rod('Joint',(x*(.876-.079*i),y,2.214),(x*(.876-.079*i),y+.04,2.214),.047,ink)
 box('Window post',(x*.879,1.154,1.67),(.171,.081,1.27),ink)
# A few windows still have power.
box('Haze',(0,10,3),(13,.04,10),night)
flats=[flat('Silhouette',(.034,.081,.101)),flat('Concrete',(.104,.152,.167))]
lit=[glow('Distant lamp',(.51,.92,.86),.83),glow('Distant lamp',(1,.55,.221),1.2)]
for j in range(13):
 x=-3.58+j*.596;h=random.uniform(1.93,3.76);y=random.uniform(6,7.43)
 box('Block',(x,y,h/2),(.61,.49,h),random.choice(flats),0)
 for r in range(14):
  for k in range(4):
   if random.random()<.19:
    box('Window',(x-.209+.143*k,y-.251,h-.16-r*.148),(.078,.011,.063),random.choice(lit),0)
for x in [-.956,-.478,0,.478,.956]:
 box('Frame',(x,1.187,1.691),(.036,.078,1.334),ink)
for i in range(9):
 slat=box('Slat',(0,.956,1.559+i*.086),(2.238,.114,.006),finishgreen,.002)
 slat.rotation_euler.x=-.33
for x in [-.919,.923]:
 for y in [.908,1.003]:rod('Cord',(x,y,1.563),(x,y,2.32),.003,ink)
box('Bottom rail',(0,.956,1.524),(2.25,.111,.029),chrome)
# Desk
desk=prop('metal_office_desk',(0,.14,.012))
for ob in desk:
 if ob.name.endswith('drawer_03'):ob.location.y-=.129
prop('vintage_radio_transceiver',(.556,.231,.80),1.04,(0,0,-.14))
prop('retro_multimeter',(-.643,.22,.802),1.26,(0,0,.223))
# Terminal casing
x=-.148
box('Plinth',(x,.109,.851),(.59,.474,.1),ink,.022)
box('Service panel',(x,.133,.881),(.631,.527,.139),cream,.018)
box('Chassis',(x,.169,1.155),(.604,.522,.457),cream,.035)
box('Surround',(x,-.098,1.155),(.552,.051,.414),ink,.024)
screen,t,p=material('Bottle glass')
coord=add(t,'NewGeometry').outputs['Position']
z=connect(t,add(t,'SeparateXYZ'),{0:coord}).outputs[2]
line=scalar(t,'ADD',.72,scalar(t,'MULTIPLY',.26,scalar(t,'SINE',scalar(t,'MULTIPLY',z,1131),0)))
connect(t,p,{'Base Color':(.003,.022,.015,1),'Emission Color':(.008,.20,.079,1),'Emission Strength':line,'Roughness':.24})
box('CRT',(x,-.127,1.16),(.494,.023,.349),screen,.011)
border(x,-.136,1.16,.504,.36,.033,.011,ink)
lettering('SENTINEL   /   86',(x-.086,-.140,1.284),.021,jade)
lettering('07',(x+.176,-.14,1.271),.066,jade)
for j in range(10):
 a=x-.209+j*.0463
 box('Scale',(a,-.139,1.153),(.001,.0003,.16),grid,0)
for j in range(5):
 box('Scale',(x,-.139,1.076+j*.039),(.419,.0004,.001),grid,0)
wave=[]
for i in range(321):
 u=i/320
 h=.008*sin(24*u)+.003*sin(45*u)+.037*sin(165*u)*math.exp(-((u-.338)/.088)**2)+.039*math.exp(-((u-.578)/.011)**2)
 if u>.671:h*=.047
 wave.append((x-.207+.414*u,-.141,1.149+h))
tube('Outage',wave,.00186,jade)
lettering('02 : 17 : 04      /      LINE  OPEN',(x,-.141,1.032),.014,jade)
for i in range(18):box('Vents',(x-.272+.008*i,-.132,.868),(.004,.014,.054),ink,.001)
for i in range(3):ball('Heartbeat',(x+.198+i*.031,-.137,.886),(.008,)*3,jade if i==1 else ink)
box('Drive',(x+.023,-.131,.887),(.18,.009,.013),ink)
# Sculpted caps, return key and space bar
box('Keyboard',(x,-.239,.815),(.561,.172,.027),cream,.008)
for j in range(5):
 for i in range(17):
  if j==0 and 4<=i<=11:continue
  box('Key',(x-.247+.031*i,-.301+j*.031,.834+.002*j),(.028,.026,.017),ink if i<15 else cream,.004)
box('Space',(x-.013,-.301,.834),(.243,.027,.018),ink,.004)
for side in [-1,1]:
 tube('Signal cable',[(x+.251*side,.225,.874),(x+.371*side,.418,.834),(x+.45*side,.5,.821),(x+.541*side,.351,.846)],.009,ink,curved=True)
# The last paper dossier
for i in range(17):
 ob=box('Report',(.573,-.135,.804+i*.0025),(.396,.261,.0023),paper,.0008)
 ob.rotation_euler.z=.076+.019*sin(i*7)
for i in range(12):
 box('Text line',(.579,-.225+i*.013,.846),(.26 if i%4 else .16,.0017,.0006),ink,0).rotation_euler.z=.076
prop('binder_notebook',(-.706,-.106,.801),1.005,(0,0,-.281),lambda n:n.endswith('closed'))
# Red rotating beacon
rod('Bracket',(.794,.713,1.079),(.794,.713,1.128),.106,ink)
spun('Fresnel lens',(.794,.713,1.127),[(0,.079),(.123,.077),(.147,.063),(.157,.041),(.161,0)],ruby)
for j in range(7):spun('Ring',(.794,.713,1.131+j*.016),[(0,.08),(.004,.081)],flat('Claret',(.38,.009,.004),.23))
point((.697,.524,1.351),13,(1,.035,.006),.159)
light('Tube','AREA',(-.456,-.322,2.186),(0,0,0),12,(.37,.85,.753),.741)
light('Window','AREA',(.5,1.594,1.898),(0,-.312,1.102),38,(.262,.585,.72),1.336)
light('Street','SUN',(-2.29,3,1.51),(0,0,0),1.9,(.309,.599,.731),.013)
light('CRT spill','AREA',(x,-.169,1.141),(x,-.338,.86),3.5,(.161,1,.471),.316)
point((x,-.368,1.053),3.2,(.18,.917,.61),.169)
light('Afterglow','AREA',(.874,-1.32,.98),(.197,.13,1.02),3,(.425,.662,.689),1.27)
s.camera=camera('01  Blackout',(.083,-2.923,1.369),(-.032,0,1.083),46)
camera('02  Review',(-.367,-1.173,1.204),(-.098,0,1.098),47)
