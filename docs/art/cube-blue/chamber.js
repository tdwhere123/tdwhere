import {probes} from './projections.js'
import * as T from 'three'
import home from './assets/home.bin'
import train from '../cube-light/assets/train.bin'
import inventoryA from '../cube-light/assets/home.json'
import inventoryB from '../cube-light/assets/train.json'
import {bake} from '../after-rain/indirect.js'
import {noise} from '../after-rain/tide.js'
import {vertexShader,fragmentShader} from './lighting.js'
import {garden,pool,painting} from './outside.js'
import sources from 'room-textures'

const palette={
 'Limewash • old flood line':[5,'wall'],
 'Aged beams':[0,'wood',0xc6b4ab],
 'Oiled window mullions':[0,'ash',0xa38a76],
 'Honey ash':[0,'ash',0xe9c8ad],
 'Oxidised brass':[1,null,0xc38a47],
 'Sheer cotton':[3,null,0xffffff,.34],
 'Turned edge':[3,null,0xffffff,.55],
 'Heading tape':[3,null,0xffffff,.69],
 SchoolChair_01:[8,'SchoolChair_01'],
 chinese_armchair:[9,'chinese_armchair'],
 'Faded cover':[0,null,0x69402e],Pages:[0,null,0xefeac8],
 'Apricot glass':[2], 'Rose porcelain':[0,null,0xffccc0],
 'fern_02':[4,'fern_02'],pachira_aquatica_01_leaves:[4,'pachira_aquatica_01_leaves'],
 Patina:[1,null,0xf7b360],Rosewood:[0,'wood',0xb09196],Wool:[0,null,0x4f231c],
 Walnut:[0,'wood',0xf6c6b3],Bakelite:[0,null,0x18100b],Desk:[7,'wood'],
 'Marine mohair':[6,null,0x1e514d],'Petrol piping':[6,null,0x163831],
 'Chestnut leather':[6,null,0x863b1a],Wick:[2],'Ceiling cloth':[0,null,0xc09777]
}
async function decode(bytes,inventory){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=await new Response(stream).arrayBuffer()
 let offset=0
 return inventory.map(([name,vertices,indices])=>{
  const g=new T.BufferGeometry(),raw=new Int16Array(data,offset,8*vertices)
  offset+=raw.byteLength
  const type=vertices>65535?Uint32Array:Uint16Array
  const index=new type(data,offset,indices)
  offset=(offset+index.byteLength+3)&~3
  const xyz=new Float32Array(vertices*3),normal=new Float32Array(vertices*3),uv=new Float32Array(vertices*2)
  for(let i=0;i<vertices;i++){
   for(let k=0;k<3;k++){
    xyz[i*3+k]=raw[i*8+k]/6000
    normal[i*3+k]=raw[i*8+k+3]/32760
   }
   for(let k=0;k<2;k++)uv[i*2+k]=raw[i*8+k+6]/4096
  }
  g.setAttribute('position',new T.BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.BufferAttribute(normal,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(index,1))
  return {name,g}
 })
}
async function load(){
 const textures={}
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries(sources).map(async ([key,path])=>{
  const tex=await loader.loadAsync(path)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=/^(pond|sea)/.test(key)?T.MirroredRepeatWrapping:T.RepeatWrapping
  if(/^(home|day|car|dusk|blue|sun)/.test(key))tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  tex.anisotropy=4
  textures[key]=tex
 }))
 const plain=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
 plain.needsUpdate=true;textures.none=plain
 return textures
}
// Normalise metre-space geometry only for the two-scale occupancy field.
function contacts(parts,extent){
 const fixed=parts.filter(({name})=>!/ghost|cotton|edge|Heading|leaves|fern|armchair|Wick/.test(name))
 const count=fixed.reduce((a,{g})=>a+g.index.count,0)
 const position=new Float32Array(3*count)
 let k=0
 for(const {g} of fixed){
  const a=g.attributes.position.array
  for(const i of g.index.array){
   position[k++]=a[i*3]/extent
   position[k++]=a[i*3+1]/extent-.5
   position[k++]=a[i*3+2]/extent-.5
  }
 }
 return bake({attributes:{position:{array:position},dye:{array:new Uint8Array(4*count)}}})
}
function chamber(parts,textures,car){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera()
 const dest=new T.WebGLRenderTarget(384,384,{samples:2,colorSpace:T.SRGBColorSpace})
 const extent=car?2.35:3.66
 const lighting=probes(car,parts,textures)
 const shared={clothDay:{value:textures.sun},clothNight:{value:textures.blue},...lighting.uniforms,time:{value:0},grain:{value:noise},dusk:{value:1},reflected:{value:0},extent:{value:extent},occ:{value:contacts(parts,extent)}}
 const memory=[]
 for(const {name,g} of parts){
  const tag=name.replace('ghost/','')
  let [kind,map,tint=0xffffff,opacity=1]=palette[tag]||[0,tag]
  if(name.startsWith("ghost/")&&kind!==2)kind=9
  if(map&&!textures[map])throw Error('Missing material '+map)
  const uniforms={...shared,kind:{value:kind},tint:{value:new T.Color(tint)},opacity:{value:opacity},tex:{value:textures[map||'none']}}
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,defines:car?{TRAIN:1}:{},transparent:kind===3,depthWrite:kind!==3})
  mat.forceSinglePass=true
  if(kind===4)mat.alphaToCoverage=true
  const mesh=new T.Mesh(g,mat);mesh.name=name;scene.add(mesh)
  if(name.startsWith('ghost/'))memory.push(mesh)
 }
 const paneVertex='varying vec3 p; void main(){vec4 wp=modelMatrix*vec4(position,1.);p=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}'
 const mesh=(geo,frag,uni)=>{
  const o=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{...shared,...uni},vertexShader:paneVertex,fragmentShader:frag,side:T.DoubleSide}))
  scene.add(o);return o
 }
 const pictures=['pond4','pond1','pond2','pond3','pond0','sea'].map(k=>textures[k])
 const outside={forest:{value:textures.duskGarden},dayForest:{value:textures.dayGarden},work:{value:pictures[5]},other:{value:pictures[5]},change:{value:0},stroke:{value:new T.Vector4(-2,-2,0,0)},horizon:{value:new T.Vector2(.865,.865)}}
 const plate=mesh(new T.PlaneGeometry(42,32),car?painting:garden,outside)
 plate.position.set(0,car?1.386:1.13,car?-4.4:-11)
 plate.name=car?'Moving pond':'Epping'
 let mirror,water,wood=false
 if(!car){
  mirror=new T.WebGLRenderTarget(384,384,{colorSpace:T.SRGBColorSpace})
  water=mesh(new T.PlaneGeometry(3.7,4.7),pool,{reflection:{value:mirror.texture},dimension:{value:new T.Vector2(384,384)}})
  water.position.set(0,.162,.86);water.rotation.x=-Math.PI/2
  water.name='High water'
 }
 let index=5,from=5,start=-10,lastTime=0
 const brush=new T.Raycaster(),aim=new T.Vector2()
 function touch(uv){
  if(!car)return
  aim.set(uv.x*2-1,uv.y*2-1)
  brush.setFromCamera(aim,cam)
  const hit=brush.intersectObjects(scene.children,false)[0]
  if(hit?.object!==plate)return
  outside.stroke.value.set(hit.point.x,hit.point.y,lastTime,1)
 }
 function render(renderer,eye,time,size){
  lastTime=time;shared.time.value=time
  const rows=eye.passage?.rows??size
  dest.setSize(size,rows)
  // Off-axis frustum through the same physical opening. The eye moves in
  // room space. Near and far objects acquire different screen displacements.
  const yaw=eye.x/eye.z
  const z=(car?2.54:4.43)+(car?.42:.68)*(1-eye.zoom)
  const focus=z-(car?.65:1.0)
  const half=car?18/52:.4
  const x=(car?0:-.148)+focus*yaw
  const height=(car?1.207:1.065)+eye.y*focus
  const cx=(car?0:.02156)-yaw
  const cy=(car?-.03668:-.02464)-eye.y
  lighting.update(renderer,focus*yaw,shared.dusk.value)
  function draw(target,flipped=false){
   if(eye.passage)eye.passage.project(cam,flipped)
   else{
    cam.position.set(x,flipped?.324-height:height,z)
    const up=flipped?-cy:cy
    const near=car?.58:.85
    cam.projectionMatrix.makePerspective((cx-half)*near,(cx+half)*near,(up+half)*near,(up-half)*near,near,50)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   }
   renderer.setRenderTarget(target)
   renderer.render(scene,cam)
  }
  if(car){
   if(outside.stroke.value.w>0)outside.stroke.value.w=Math.exp(-2.25*(time-outside.stroke.value.z))
   const blend=T.MathUtils.smoothstep(time-start,0,1.38)
   if(blend===1)from=index
   outside.work.value=pictures[from];outside.other.value=pictures[index]
   outside.change.value=from===index?0:blend
   outside.horizon.value.set(from===5?.865:.45,index===5?.865:.45)
  }else{
   scene.getObjectByName('chinese_armchair').visible=wood
   scene.getObjectByName('SchoolChair_01').visible=!wood
   mirror.setSize(size,rows)
   shared.reflected.value=1
   water.visible=false
   memory.forEach(o=>o.visible=shared.dusk.value>0||!/glass|brass/.test(o.name))
   draw(mirror,true)
   shared.reflected.value=0
   memory.forEach(o=>o.visible=false)
   water.material.uniforms.dimension.value.set(size,rows);water.visible=true
  }
  draw(dest)
 }
 return {map:dest.texture,render,touch,scene,cam,invalidate:lighting.invalidate,
  setSeat(v){wood=v},setDusk(v){shared.dusk.value=+v},
  select(i,instant){from=index;index=i;start=instant?-10:lastTime}
 }
}
export async function interiors(){
 const [a,b,tx]=await Promise.all([decode(home,inventoryA),decode(train,inventoryB),load()])
 return [chamber(a,tx,false),chamber(b,tx,true)]
}
