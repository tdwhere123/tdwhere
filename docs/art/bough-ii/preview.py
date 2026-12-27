# Offline inspection render for the exported Bough GLB with its own clip.
import os,io,json,struct,sys,subprocess,time
import moderngl as gl,numpy as np
from math import sin,cos,tan,pi
from PIL import Image
source=os.environ.get('BOUGH_GLB','bough-ii.glb')
b=open(source,'rb').read()
k=20+struct.unpack_from('<I',b,12)[0]
g=json.loads(b[20:k])
def view(i):
 v=g['bufferViews'][i]
 j=k+8+v.get('byteOffset',0)
 return b[j:j+v['byteLength']]
def arr(i):
 a=g['accessors'][i]
 return np.frombuffer(view(a['bufferView']),{5123:'u2',5125:'u4',5126:'f4'}[a['componentType']],count=a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]).reshape((a['count'],-1))
ctx=gl.create_standalone_context(backend='egl')
prog=ctx.program(vertex_shader="""#version 330
in vec3 P,N,C,M,L,D,E;
in vec2 U;
uniform mat4 vp,model;
uniform vec2 w;
out vec3 norm,c,world;
out vec2 uv;
void main(){
 vec4 x=model*vec4(P+w.x*M+w.y*L,1);
 gl_Position=vp*x;world=x.xyz;c=C;uv=U;
 norm=mat3(model)*(N+w.x*D+w.y*E);
}
""",fragment_shader="""#version 330
in vec3 norm,c,world;
in vec2 uv;
out vec4 color;
uniform sampler2D diff,normalTex,armTex;
uniform sampler2DShadow depthMap;
uniform mat4 lightVP;
uniform int shadowMode,hasAO;
uniform vec3 tint;
uniform int tex,wood,silk;
uniform vec3 camera;
void main(){
 if(shadowMode==1){color=vec4(1.);return;}
 vec3 N=normalize(norm),V=normalize(camera-world);
 if(!gl_FrontFacing)N=-N;
 vec3 base=c*tint;
 vec3 l=(lightVP*vec4(world+N*.00022,1)).xyz*.5+.5;
 l.z-=.00048;
 float sh=texture(depthMap,l)*.28;
 for(int i=0;i<6;i++){
   float w=float(i)*2.39996;
   sh+=.12*texture(depthMap,l+vec3(cos(w),sin(w),0.)*(.0005+float(i)*.000167));
 }
 float ao=hasAO==1?texture(armTex,uv).r:1.;
 if(tex==1)base*=pow(texture(diff,uv).rgb,vec3(2.2));
 if(wood==1){
   vec3 a=dFdx(world),b=dFdy(world);
   vec2 j=dFdx(uv),k=dFdy(uv);
   vec3 T=normalize(a*k.y-b*j.y)*sign(j.x*k.y-j.y*k.x);
   vec3 B=normalize(b*j.x-a*k.x)*sign(j.x*k.y-j.y*k.x);
   vec3 n=texture(normalTex,uv).rgb*2.-1.;
   N=normalize(N*n.z+.77*(T*n.x+B*n.y));
 }
 vec3 A=normalize(vec3(-.57,.72,.39)),B=normalize(vec3(.37,.56,-.78));
 float a=max(0.,dot(N,A)),z=max(0.,dot(N,B));
 float spec=pow(max(0.,dot(N,normalize(A+V))),23.);
 vec3 light=vec3(.172,.195,.225)*ao+N.y*.064+vec3(.93,.85,.77)*a*sh+vec3(.73,.63,.48)*z*.75;
 if(silk==1)light=light*.72+vec3(.22,.16,.165)+vec3(.18,.14,.12)*max(0.,-dot(A,N));
 vec3 x=base*light+spec*sh*(wood==1?.019:.009);
 x*=.94;
 x=clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+.14),0.,1.);
 color=vec4(pow(x,vec3(.45455)),1);
}
""")
texs=[]
for obj in g['textures']:
 im=Image.open(io.BytesIO(view(g['images'][obj['source']]['bufferView']))).convert('RGB')
 tex=ctx.texture(im.size,3,im.tobytes());tex.build_mipmaps();texs.append(tex)
prog['normalTex']=1
prog['depthMap']=2
prog['armTex']=3
dummy=ctx.depth_texture((8,8))
depth=ctx.depth_texture((2048,2048))
depth.repeat_x=False;depth.repeat_y=False
shadow=ctx.framebuffer(depth_attachment=depth)

mesh=[]
for m in g['meshes']:
 p=m['primitives'][0];a=p['attributes'];pts=arr(a['POSITION']);zero=pts*0
 at=[pts,arr(a['NORMAL']),arr(a['COLOR_0']) if 'COLOR_0' in a else zero+1,arr(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else zero[:,:2]]
 for key in ['POSITION','NORMAL']:
  at.extend([arr(t[key]) for t in p['targets']] if 'targets' in p else [zero,zero])
 data=ctx.buffer(np.column_stack(at).astype('f4').tobytes())
 mat=g['materials'][p['material']]
 geom=ctx.vertex_array(prog,[(data,'3f 3f 3f 2f 3f 3f 3f 3f','P','N','C','U','M','L','D','E')],ctx.buffer(arr(p['indices']).astype('u4').tobytes()))
 mesh.append((geom,mat['pbrMetallicRoughness'].get('baseColorTexture',{}).get('index'),mat.get('normalTexture',{}).get('index'),'silk' in mat['name'],mat.get('occlusionTexture',{}).get('index'),tuple(mat['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1])[:3])))
anim=g['animations'][0]
nodes=g['nodes'];tracks=[]
for channel in anim['channels']:
 s=anim['samplers'][channel['sampler']]
 times=arr(s['input']).ravel()
 tracks.append((nodes[channel['target']['node']],channel['target']['path'],times,arr(s['output']).reshape(len(times),-1)))
def mv(M):return M.T.astype('f4').tobytes()
def draw(idx,parent):
 node=nodes[idx]
 x,y,z,w=node.get('rotation',[0,0,0,1])
 mat=np.eye(4)
 mat[:3,:3]=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])*node.get('scale',[1,1,1])
 mat[:3,3]=node.get('translation',[0,0,0]);mat=parent@mat
 if 'mesh' in node:
  vao,tex,normal,silk,ao,tint=mesh[node['mesh']]
  prog['hasAO']=int(ao!=None)
  prog['tint'].value=tint
  if ao!=None:texs[ao].use(3)
  if tex!=None:texs[tex].use(0)
  if normal!=None:texs[normal].use(1)
  prog['tex']=int(tex!=None);prog['wood']=int(normal!=None);prog['silk']=int(silk)
  prog['model'].write(mv(mat));prog['w'].value=tuple(node.get('weights',[0.,0.]))
  vao.render()
 for i in node.get('children',[]):draw(i,mat)
def unit(x):return x/np.linalg.norm(x)
W,H=1280,800
ctx.enable(gl.DEPTH_TEST)
screen=ctx.simple_framebuffer((W,H),components=3,samples=2)
resolve=ctx.simple_framebuffer((W,H),components=3)
def render(t):
 for node,key,ts,vs in tracks:
  i=ts.searchsorted(t)
  if i==0 or i==len(ts):v=vs[0 if i==0 else -1]
  else:
   h=(t-ts[i-1])/(ts[i]-ts[i-1]);v=vs[i-1]*(1-h)+vs[i]*h
  node[key]=unit(v) if key=='rotation' else v
 u=min(1,max(0,(t-4.4)/4.9));r=u*u*(3-2*u)
 phi=-.269+.47*t/16;d=.212+.581*r
 ctr=np.array([.148*(1-r),.021-.022*r,.042*(1-r)])
 if t<2.5:
  # Slow tracking shot along the splintered grain before cutting to the flowers.
  ctr=np.array([-.183+.031*t,-.048+.005*t,.016])
  d=.305+.048*t
  phi=-.31+.105*t
 eye=ctr+np.array([sin(phi),.145,cos(phi)])*d
 f=unit(eye-ctr);x=unit(np.cross([0,1,0],f));y=np.cross(f,x)
 view=np.eye(4);view[:3,:3]=np.array([x,y,f]);view[:3,3]=-view[:3,:3]@eye
 v=1/tan(14*pi/180)
 proj=np.array([[v*H/W,0,0,0],[0,v,0,0],[0,0,-1.001,-.004],[0,0,-1,0]])
 sun=unit(np.array([-.57,.72,.39]))
 side=unit(np.cross([0,1,0],sun));top=np.cross(sun,side)
 sm=np.eye(4);sm[:3,:3]=np.array([side/.317,top/.32,-sun/.51])
 prog['lightVP'].write(mv(sm));prog['vp'].write(mv(sm))
 dummy.use(2);prog['shadowMode']=1;shadow.use();shadow.clear(depth=1.)
 draw(0,np.eye(4))
 prog['shadowMode']=0;depth.use(2)
 prog['vp'].write(mv(proj@view));prog['camera'].value=tuple(eye)
 screen.use();screen.clear(7/255,22/255,46/255)
 draw(0,np.eye(4));ctx.copy_framebuffer(resolve,screen)
 return resolve.read(components=3,alignment=1)
start=time.time()
if len(sys.argv)>1:
 enc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x800','-r','24','-i','-','-vf','vflip','-an','-c:v','libx264','-preset','veryfast','-threads','2','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE)
 for i in range(384):
  enc.stdin.write(render(i/24))
  if i%48==0:print(i,time.time()-start,flush=True)
 enc.stdin.close();sys.exit(enc.wait())
for t in (4,9.4,12):
 img=Image.frombytes('RGB',(W,H),render(t),'raw','RGB',0,-1);img.save(f't{t}.png')
print(time.time()-start)
