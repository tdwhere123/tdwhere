"""Fetch Poly Haven CC0 assets. Validate the downloadable files against the upstream catalog."""
import pathlib, json, subprocess, hashlib, sys, concurrent.futures
D=pathlib.Path(sys.argv[1]).resolve()
D.mkdir(exist_ok=True,parents=True)
def get(url,p,key=None):
 p.parent.mkdir(exist_ok=True,parents=True)
 if not p.exists() or (key and key!=hashlib.md5(p.read_bytes()).hexdigest()):
  subprocess.run(['curl','-A','tdwhere-3D-Personal-Portfolio/1.0','-fsSL','--retry','2','--max-time','65',url,'-o',str(p)],check=True)
 if key and key!=hashlib.md5(p.read_bytes()).hexdigest():raise ValueError(p)
 return p
def load(name):
 try:
  root=D/name
  f=json.loads(get('https://api.polyhaven.com/files/'+name,root/'files.json').read_text())
  if 'gltf' in f and 'fbx' in f:
   file=f['gltf']['2k']['gltf']
   urls={name+'.gltf':file,**file['include']}
   if 'Alpha' in f:urls['alpha.png']=f['Alpha']['2k']['png']
   if 'leaves_alpha' in f:urls['alpha.png']=f['leaves_alpha']['2k']['png']
  elif 'hdri' in f:
   urls={'garden.hdr':f['hdri']['4k']['hdr']}
  else:
   urls={k+'.jpg':f[k]['2k']['jpg'] for k in ('Diffuse','nor_gl','Rough') if k in f}
  for path,data in urls.items():get(data['url'],root/path,data['md5'])
  print('OK',name,list(urls),flush=True)
 except Exception as e:print('FAILED',name,str(e)[:280],flush=True);return False
 return True
assets=sys.argv[2:] or ['Rockingchair_01','chinese_console_table','fern_02','painted_plaster_wall','wood_table_worn','epping_forest_01','chinese_armchair','blue_plaster_weathered','pachira_aquatica_01']
with concurrent.futures.ThreadPoolExecutor(6) as pool:
 if not all(list(pool.map(load,assets))):sys.exit(1)
if len(sys.argv)==2:
 import zipfile
 file=get('https://ambientcg.com/get?file=Wood092_2K-JPG.zip',D/'wood.zip')
 assert hashlib.sha256(file.read_bytes()).hexdigest()=='4c392495ec8689024659de2099f538089556d77dd7c2f2c2d70a707fa7d29d54'
 with zipfile.ZipFile(file) as z:
  for k in ['Color','Displacement','NormalGL','Roughness']:
   z.extract('Wood092_2K-JPG_'+k+'.jpg',D/'wood')
 get('https://3d-api.si.edu/content/document/57d30b85-3549-40dc-99c3-255249867462/p0-Part-100k-4096.glb',D/'cooper.glb')
 assert hashlib.sha256((D/'cooper.glb').read_bytes()).hexdigest()=='c2435f728e925034db165c3e988e5c11ad7bf69531e4d9e3684efbac21b52a8d'
