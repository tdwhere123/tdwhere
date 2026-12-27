"""Rebuild indexed surface samples in a temporary directory. Not required at runtime."""
import hashlib, pathlib, shutil, os, subprocess, tempfile
from pathlib import Path

import json, numpy as np,scipy.sparse as sp
def read(name,mid,pr=0):
 a=json.load(open(name+'.gltf'))
 buf=open(name+'.bin','rb').read()
 def attr(k):
  acc=a['accessors'][k];v=a['bufferViews'][acc['bufferView']]
  s={'VEC3':3,'SCALAR':1,'VEC2':2}[acc['type']]
  return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2'}[acc['componentType']],count=s*acc['count'],offset=v.get('byteOffset',0)+acc.get('byteOffset',0)).reshape(-1,s)
 m=a['meshes'][mid]['primitives'][pr]
 p,uv=[attr(m['attributes'][k]) for k in ['POSITION','TEXCOORD_0']]
 f=attr(m['indices']).reshape(-1,3)
 n,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(f.size),(f.ravel(),np.roll(f,1,axis=1).ravel())),(len(p),len(p))),directed=False)
 return p,uv,f,lab
from PIL import Image
from scipy.ndimage import map_coordinates as samp
from scipy.interpolate import RBFInterpolator
pet='periwinkle_plant'
leaf='pachira_aquatica_01'
def atlas(k,ch):
 return np.asarray(Image.open(k+'_'+ch+'.jpg').convert('L'))/255.
def lookup(data,pts):
 return samp(data,(pts.T[::-1]*data.shape[0]/460)-.5,order=1)
def unit(v):
 return v/np.linalg.norm(v)
def extract(plant):
 ispet=plant==pet
 p,u,f,l=read(plant,1 if ispet else 4)
 u=u*460
 mask=atlas(plant,'opacity' if ispet else 'leaves_alpha')
 disp=atlas(plant,'Displacement' if ispet else 'leaves_disp')
 if ispet:
  ids=(u[:,0]>128)&(u[:,0]<245)&(u[:,1]>109)&(u[:,1]<228)
  ctr=np.array([186.7,165.9])
  arcs=[(-14,49),(49,125),(125,192),(192,269),(269,346)]
  m,n,L=20,26,67
 else:
  ids=l==19
  ctr=np.array([132.8,176.2])
  arcs=[(-19,58),(58,128),(142,218),(218,278),(278,342)]
  m,n,L=12,24,165
 xx,idx=np.unique(u[ids].round(2),axis=0,return_index=True)
 fit=RBFInterpolator(xx,p[ids][idx],smoothing=1.9)
 out=[]
 for lo,hi in arcs:
  axis=np.deg2rad((lo+hi)*.5)
  ey=np.array([np.cos(axis),np.sin(axis)])
  ex=np.array([-ey[1],ey[0]])
  def row(t):
   a,b=np.tan(np.deg2rad([lo,hi])-axis)*t
   x=np.linspace(a,b,501)
   pts=ctr+ey*t+ex*x[:,None]
   ok=lookup(mask,pts)>.68
   if not ok.any():return
   xx=x[ok]
   if not ispet:
    xx=min(np.split(xx,np.flatnonzero(np.diff(xx)>1.1)+1),key=lambda v:abs(v.mean()))
   if not ispet and abs(xx.mean())>t*.295+4:return
   return xx[0],xx[-1]
  # A second leaflet can enter the angular wedge beyond the real tip.
  start=3.8 if ispet else 5
  for tip in np.arange(start+2,L if ispet else {-19:84,58:77,142:128,218:163,278:134}[lo],.2):
   if row(tip) is None:break
  tip-=.4
  v=np.linspace(0,1,n+1)**.93
  t=start+(tip-start)*(.5-.5*np.cos(v*np.pi))
  rows=np.array([row(a) for a in t])
  s=np.linspace(0,1,m+1)[None,:]
  x=rows[:,:1]+(rows[:,1:]-rows[:,:1])*(.018+.964*s)
  uv=ctr+ey*t[:,None,None]+ex*x[:,:,None]
  q=fit(uv.reshape(-1,2)).reshape(len(t),m+1,3)
  q-=q[0,m//2].copy()
  size=np.linalg.norm(q[-1,m//2])
  y=unit(q[-1,m//2]);z=unit(np.cross((q[:,m]-q[:,0]).mean(0),y))
  if ispet and z[1]<0:z=-z;q=q[:,::-1];uv=uv[:,::-1]
  x3=np.cross(y,z)
  pos=q@np.stack([x3,y,z]).T/size
  heights=lookup(disp,uv.reshape(-1,2)).reshape(len(t),m+1)
  pos[:,:,2]+=(heights-heights[0,m//2])*(.12 if ispet else .049)
  print(plant,lo,round(tip,1),np.round(np.ptp(pos,axis=(0,1)),2),np.round(pos[len(t)//2,m//2],2))
  out.append(np.concatenate((pos,uv/460),axis=2))
 return np.asarray(out,dtype='<f4')
def rebuild():
 folder=Path(__file__).resolve().parent/'botany'
 with tempfile.TemporaryDirectory() as directory:
  os.chdir(directory)
  for name,source in json.loads((folder/'sources.json').read_text()).items():
   path=Path(name)
   if (folder/name).exists():
    shutil.copyfile(folder/name,path)
   else:
    subprocess.run(['curl','-fsSL','--retry','2',source['url'],'-o',name],check=True)
   if hashlib.md5(path.read_bytes()).hexdigest()!=source['md5']:
    raise ValueError('Unexpected asset contents in '+name)
  extract(pet).tofile(folder/'corolla.bin')
  extract(leaf).tofile(folder/'blade.bin')
  os.chdir(folder)
if __name__=='__main__':rebuild()
