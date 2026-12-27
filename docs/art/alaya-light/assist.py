"""Export Cycles' denoising passes as linear float auxiliary data for OIDN."""
import bpy as B, os, numpy as np
from pathlib import Path
folder=Path(os.environ['LIB'])
for k in ('Albedo','Normal'):
 name=os.environ['AUX']+k
 im=B.data.images.load(str(folder/(name+'0001.exr')))
 im.colorspace_settings.name='Non-Color'
 w,h=im.size
 data=np.empty(w*h*4,dtype=np.float32)
 im.pixels.foreach_get(data)
 with open(folder/(name+'.pfm'),'wb') as f:
  f.write(f'PF\n{w} {h}\n-1.0\n'.encode())
  data.reshape((h,w,4))[:,:,:3].astype('<f4').tofile(f)
