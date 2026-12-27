# Clear the miniature exterior only. Keep the carriage, props and the main camera transform.
for ob in list(s.objects):
 if ob.name.partition('.')[0] in {'Sea','Sky','Star','Moon','Far train','Roof line','Other windows','Night rain'}:
  B.data.objects.remove(ob,do_unlink=True)
s.name='EXODUS • The last light'
s.camera.data.dof.aperture_fstop=18
s.camera.data.clip_end=5000
c=B.data.objects['02  Table']
c.location=(.058,-1.67,1.281)
c.rotation_euler=(Vector((0,.662,1.102))-c.location).to_track_quat('-Z','Y').to_euler()
c.data.lens=74;c.data.clip_end=5000;c.data.dof.aperture_fstop=22;c.data.dof.focus_distance=2.57
# A distant panorama behind a full-size stretch of open water.
m,t,p=material('Twilight • fjord')
im=add(t,'TexImage',image=B.data.images.load(str(HERE/'fjord.png')),extension='EXTEND')
connect(t,im,{0:add(t,'TexCoord').outputs['UV']})
rgb=connect(t,add(t,'HueSaturation'),{'Color':im.outputs[0],'Saturation':1.02,'Value':1.08}).outputs[0]
e=connect(t,add(t,'Emission'),{0:rgb,1:1.30})
connect(t,t.nodes['Material Output'],{0:e.outputs[0]})
m.cycles.emission_sampling='NONE'
finish(t)
seaLevel=-5.6
Y=942
width=432
height=197
left=-218
base=seaLevel-height*(1-586/887)
# Out-of-frame sky continues upward for rays reflected off the waves.
v=[(-1300,Y,base),(1300,Y,base),(1300,Y,1400),(-1300,Y,1400)]
o=mesh('Fjord • far horizon',v,[(0,1,2,3)],m)
uv=o.data.uv_layers.new().data
for i,(x,y,z) in enumerate(v):uv[i].uv=((x-left)/width,(z-base)/height)
# Subdivision increases towards the train. Blend long swells and fine surface detail.
m,t,p=material('Sound • rippled water',(.011,.022,.045),.062,.853)
uv=add(t,'NewGeometry').outputs['Position']
small=noise(t,scaled(t,uv,(1.3,6,1)),1.05,3)
wind=noise(t,scaled(t,uv,(.17,.6,1)),1.54,4)
far=connect(t,add(t,"SeparateXYZ"),{0:uv}).outputs[1]
atten=connect(t,add(t,"MapRange"),{0:far,1:64,2:238,3:1.,4:.07}).outputs[0]
n0=connect(t,add(t,'Bump'),{'Height':wind,'Distance':.034,'Strength':scalar(t,'MULTIPLY',atten,.49)})
n1=connect(t,add(t,'Bump'),{'Normal':n0.outputs[0],'Height':small,'Distance':.011,'Strength':scalar(t,'MULTIPLY',atten,.39)})
connect(t,p,{'Normal':n1.outputs[0],'IOR':1.333,'Coat Weight':.34,'Coat IOR':1.333,'Roughness':scalar(t,'ADD',.027,scalar(t,'MULTIPLY',atten,.039)),'Coat Roughness':.049})
finish(t)
# Combine an angular spectrum of swells. Attenuate wavelengths below the grid resolution.
nx=340;ny=380
rng=np.random.default_rng(998)
Ygrid=14*np.geomspace(1,68,ny+1)[:,None]
Xgrid=Ygrid*np.linspace(-.41,.41,nx+1)
wave=np.zeros_like(Xgrid)
for period,amp,spread in [(12,.024,.82),(6,.018,.67),(2.9,.011,.76),(1.3,.006,.68)]:
 for angle,length,phase in zip(rng.normal(.14,spread,14),period*rng.uniform(.60,1.53,14),rng.uniform(0,2*pi,14)):
  phi=2*pi*(sin(angle)*Xgrid+cos(angle)*Ygrid)/length
  wave+=amp*np.sin(phi+phase)/(14**.5)/(1+(.033*Ygrid/length)**4)
verts=np.stack([Xgrid,np.broadcast_to(Ygrid,Xgrid.shape),seaLevel+wave],axis=-1).reshape(-1,3).tolist()
faces=[]
for j in range(1,ny+1):
 for i in range(1,nx+1):
  k=j*(nx+1)+i
  faces.append((k-nx-2,k-nx-1,k,k-1))
o=mesh('Cross swell',verts,faces,m)
for face in o.data.polygons:face.use_smooth=True
# Flecks of shore light following the promontory. Irregular bays, no continuous dotted line.
lit=[glow('Pier lamp',(1,.50,.151),i) for i in (1.6,2.9,5.)]
for x0,y0,count in [(65,682,9),(99,680,4),(-103,773,6),(35,595,3)]:
 for i in range(count):
  x=x0+random.uniform(-8,8);y=y0+random.uniform(-7,7)
  z=seaLevel+random.uniform(.7,2.1)
  r=random.uniform(.12,.38)
  box('Distant harbour',(x,y,z),(2*r,.25,1.48*r),random.choice(lit),0)
# A few traces of rain near the gasket, leaving the view clear.
drop,t,p=material('Rain beads',(.94,.96,.99),.095)
connect(t,p,{'Transmission Weight':1,'IOR':1.333})
finish(t)
v=[];f=[]
for i in range(414):
 x=random.uniform(-.792,.792);z=random.uniform(.836,1.603)
 if abs(x)<.623 and z<1.532 and random.random()<.84:continue
 r=.00036+.00136*random.random()**3
 length=1+.72*random.random()**3
 for j in range(6):
  b=pi*(j/5-.5)
  for k in range(10):
   a=2*pi*k/10
   v.append((x+r*cos(a)*cos(b),1.155+.38*r*sin(a)*cos(b),z+length*r*sin(b)))
   if j:
    h=len(v)-11;u=h+1 if k<9 else h-9
    f.append((h,u,u+10,h+10))
o=mesh('Rain • window edges',v,f,drop)
for face in o.data.polygons:face.use_smooth=True
# Cold skylight through the compartment window.
l=B.data.objects['Window'].data
l.energy=58;l.color=(.24,.52,1)
B.data.objects['Aisle'].data.energy=9
B.data.objects['Cool rim'].data.energy=6
