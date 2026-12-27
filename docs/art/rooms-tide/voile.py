# Re-use the original pole, ring spacing, framing, reflection and preset lights.
pose=np.load(D/('soft'+os.getenv('POSE','27')+'.npy'))
B.data.objects.remove(s.objects['Wind • linen'],do_unlink=True)
ny,nx=np.array(pose.shape[:2])-1
# Refine the free edge with a little curl, keeping each vertical strip at its simulated length.
for i in range(nx+1):
 u=i/nx
 path=pose[:,i,:].copy()
 for j in range(1,ny+1):
  h=j/ny
  turn=.185*u**1.7*sin(7.3*h-.6)-.087*(1-u)*sin(h*3.4)
  lift=(.13+.37*u**2)*sin(5.4*h+.125)+.088*sin(3*h+u*13)*u
  dp=Euler((-lift,-turn,0)).to_matrix()@Vector(path[j]-path[j-1])
  pose[j,i]=pose[j-1,i]+np.array(dp)
v=[];f=[]
for j,row in enumerate(pose):
 for i,pt in enumerate(row):
  u=i/nx;h=j/ny
  x,y,z=pt
  y+=.0021*sin(189*u+3*sin(8*u+3*h)+5*h)*sin(h*pi)
  v.append((x,y,z))
  if i*j:
   k=len(v)-1;f.append((k-nx-2,k-nx-1,k,k-1))
def voile(name,alpha):
 m,t,p=material(name,(.86,.822,.762),.83)
 connect(t,p,{'Sheen Weight':.23})
 trans=connect(t,add(t,'BsdfTranslucent'),{0:(.96,.942,.912,1)})
 mix=connect(t,add(t,'MixShader'),{0:.59,1:p.outputs[0],2:trans.outputs[0]})
 q=add(t,'TexCoord').outputs['Object']
 slub=noise(t,scaled(t,q,(1,1,.08)),234,2)
 facing=add(t,'LayerWeight').outputs['Facing']
 transmission=scalar(t,'MULTIPLY',scalar(t,'SUBTRACT',alpha,scalar(t,'MULTIPLY',facing,.26)),scalar(t,'ADD',.9,scalar(t,'MULTIPLY',slub,.2)))
 thin=connect(t,add(t,'MixShader'),{0:transmission,1:mix.outputs[0],2:add(t,'BsdfTransparent').outputs[0]})
 connect(t,t.nodes['Material Output'],{0:thin.outputs[0]})
 finish(t)
 return m
o=mesh('Nine rings • cotton voile',v,f,voile('Sheer cotton',.655))
o.data.materials.append(voile('Turned edge',.405))
o.data.materials.append(voile('Heading tape',.29))
for poly in o.data.polygons:
 j,i=divmod(poly.index,nx)
 poly.use_smooth=True
 poly.material_index=2 if j<2 else int(j>=ny-2 or i in (0,nx-1))
sub=o.modifiers.new('Soften folds','SUBSURF');sub.levels=2;sub.render_levels=2
for j in (2,ny-2,ny):
 tube('Stitch',pose[j].tolist(),.00096,o.data.materials[1],curved=True)
for i in range(9):
 x=-1.5+.708*i/8
 rod('Cotton loop',(x,1.026,2.739),(x,1.026,2.75),.004,o.data.materials[2])
