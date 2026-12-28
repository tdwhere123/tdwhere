import * as T from 'three'
import trunk from './scans/dead_tree_trunk_02.json'
import logBytes from './scans/dead_tree_trunk_02.bin'
import logD from './scans/dead_tree_trunk_02_diff.jpg'
import logN from './scans/dead_tree_trunk_02_nor_gl.jpg'
import logA from './scans/dead_tree_trunk_02_arm.jpg'
import sticks from './scans/dry_branches_medium_01.json'
import stickBytes from './scans/dry_branches_medium_01.bin'
import stickD from './scans/dry_branches_medium_01_diff.jpg'
import stickN from './scans/dry_branches_medium_01_nor_gl.jpg'
import stickA from './scans/dry_branches_medium_01_arm.jpg'

const V=(...a)=>new T.Vector3(...a), {sin,cos,exp}=Math
const bell=x=>exp(-x*x)
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
// Only the unstrided float attributes and unsigned indices in these two glTFs.
function read(file,bytes,id,warp){
  const p=file.meshes[id].primitives[0]
  function attribute(idx){
    const a=file.accessors[idx],b=file.bufferViews[a.bufferView]
    const Class={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    const stride={SCALAR:1,VEC2:2,VEC3:3}[a.type]
    return new T.BufferAttribute(new Class(bytes.buffer,bytes.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),a.count*stride).slice(),stride)
  }
  const g=new T.BufferGeometry(),pos=attribute(p.attributes.POSITION),nor=attribute(p.attributes.NORMAL)
  g.setAttribute('position',pos);g.setAttribute('normal',nor);g.setAttribute('uv',attribute(p.attributes.TEXCOORD_0))
  g.setIndex(attribute(p.indices))
  // Transport the scan normals with the inverse transpose of the deformation.
  const jac=new T.Matrix3(),step=.00005
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),q=warp(x,y,z)
    const a=warp(x+step,y,z).sub(q),b=warp(x,y+step,z).sub(q),c=warp(x,y,z+step).sub(q)
    jac.set(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z).invert().transpose()
    const n=V().fromBufferAttribute(nor,i).applyMatrix3(jac).normalize()
    pos.setXYZ(i,q.x,q.y,q.z);nor.setXYZ(i,n.x,n.y,n.z)
  }
  // One fork is mirrored. Keep the visible side and tangent handedness
  // consistent across renderers that cull backfaces.
  if(jac.determinant()<0){
    const index=g.index.array
    for(let i=0;i<index.length;i+=3){
      const b=index[i+1];index[i+1]=index[i+2];index[i+2]=b
    }
  }
  g.computeTangents()
  return g
}
async function surface(name,images,color){
  const loader=new T.TextureLoader()
  const [map,normalMap,arm]=await Promise.all(images.map(url=>loader.loadAsync(url)))
  for(const tex of [map,normalMap,arm]){tex.userData.mimeType='image/jpeg';tex.flipY=false;tex.anisotropy=8}
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({name,map,color,normalMap,aoMap:arm,roughnessMap:arm,roughness:.94,normalScale:new T.Vector2(.94,.94),aoMapIntensity:1,metalnessMap:arm,metalness:0})
}
function grain(x,y,z){
  const t=(x+1.9244)/4.0514
  const taper=(1-.53*smooth(.52,1,t))*(1+.21*bell((x-.13)/.22)+.14*bell((x-.97)/.16))
  const a=-.55+.83*sin(x*2.54-.4)+.21*cos(x*5)
  const h=(y-.43)*taper,d=(z+.032)*taper
  const bend=-.39+.195*bell((x+1.19)/.19)+.23*bell((x-.27)/.255)-.126*bell((x-.98)/.48)+.68*smooth(1,2.45,x)
  return V(-2.72+t*4.59,bend+h*cos(a)-d*sin(a),.095*sin(x*3.4)+h*sin(a)+d*cos(a))
}
export async function timber(root,shape){
  if(shape){
    const material=await surface('Drift',[logD,logN,logA],0xfff6e8)
    const mesh=new T.Mesh(read(trunk,logBytes,0,(x,y,z)=>shape(grain(x,y,z))),material)
    mesh.name='Bole';mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
    return
  }
  const [log,twig]=await Promise.all([surface('Drift',[logD,logN,logA],0xffe9d8),surface('Knot',[stickD,stickN,stickA],0xe6bf9a)])
  const add=(name,g,m)=>{
    const obj=new T.Mesh(g,m);obj.name=name;obj.castShadow=obj.receiveShadow=true;root.add(obj)
  }
  add('Bole',read(trunk,logBytes,0,grain),log)
  add('Spur',read(sticks,stickBytes,0,(x,y,z)=>V(-1.51+.87*(z-.35)+.92*x+.064*cos(10*z),-.485-.71*(z-.35)+.92*x,.21+1.18*y-.28*(z-.35))),twig)
  add('BrokenFork',read(sticks,stickBytes,2,(x,y,z)=>V(-.31-1.43*(z-.65),-.29+1.78*(x+.02)+.70*(.65-z),-.04+1.83*(y+.1))),twig)
  add('Leader',read(sticks,stickBytes,1,(x,y,z)=>V(.73+(z+.45)*1.77,-.64+1.97*x+1.18*(z+.45),-.107+1.46*y)),twig)
}
