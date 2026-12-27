import * as T from 'three'
import sent from './assets/sent.bin'
import bench from './assets/bench.bin'
import sentList from './assets/sent.json'
import benchList from './assets/bench.json'
import sentL from './assets/sentL.webp'
import sentC from './assets/sentC.webp'
import sentR from './assets/sentR.webp'
import benchL from './assets/benchL.webp'
import benchC from './assets/benchC.webp'
import benchR from './assets/benchR.webp'
import forest from './assets/forest.webp'
import {vertexShader,interior,brass,trees} from './materials.js'

async function geometry(bytes,list){
 const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let offset=0
 return list.map(([name,count,indices])=>{
  const raw=new Int16Array(data,offset,6*count)
  offset+=raw.byteLength
  const type=count>65535?Uint32Array:Uint16Array
  const index=new type(data,offset,indices)
  offset=(offset+index.byteLength+3)&~3
  const g=new T.BufferGeometry(),pos=new Float32Array(count*3),normal=new Int16Array(count*3)
  const scale=name.startsWith('city/')?2400:6000
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
   pos[i*3+k]=raw[i*6+k]/scale
   normal[i*3+k]=raw[i*6+k+3]
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  g.setIndex(new T.BufferAttribute(index,1))
  return {name,g}
 })
}

// The Cycles samples and live frustum share a fixed opening 83 cm in front of the bench.
function view(camera,bench,dx,tilt,lens,back=0){
 const z=(bench?3.03:2.923)+back,focus=z-.83
 const cx=(bench?-.084/3.075:-.115/2.923)-dx/focus
 const cy=(bench?-.446/3.075:-.286/2.923)-tilt
 const h=18/lens,n=.65
 camera.position.set((bench?.084:.083)+dx,(bench?1.528:1.369)+tilt*focus,z)
 camera.projectionMatrix.makePerspective((cx-h)*n,(cx+h)*n,(cy+h)*n,(cy-h)*n,n,30)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
}

// Rebuild occlusion once for the three lighting samples. Moving parts are excluded
// from both these depth buffers and the Cycles primary rays.
function lighting(parts,bench,maps){
 const stage=new T.Scene(),uniforms={offset:{value:0}}
 const opaque=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 for(const {name,g} of parts)if(!name.startsWith('gear'))stage.add(new T.Mesh(g,opaque))
 const shots=['L','C','R'].map((id,i)=>{
   const cam=new T.PerspectiveCamera(),size=maps[i].image.width
   view(cam,bench,(i-1)*1.14,0,i===1?39:34)
   const depth=new T.DepthTexture(size,size)
   const target=new T.WebGLRenderTarget(size,size,{depthTexture:depth})
   uniforms['reproject'+id]={value:new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)}
   uniforms['shadow'+id]={value:depth}
   uniforms['light'+id]={value:maps[i]}
   return {target,cam}
 })
 let valid=false
 return {uniforms,update(renderer,dx){
   uniforms.offset.value=dx/1.14
   if(valid)return
   for(const {target,cam} of shots){
     renderer.setRenderTarget(target)
     renderer.render(stage,cam)
   }
   valid=true
 },invalidate(){valid=false}}
}

const tints={
 'Control room enamel':0x193437,Bakelite:0x101619,Steel:0x576568,'city/Last light':0x213c48,
 'city/Silhouette':0x0a1113,'city/Concrete':0x10161b,'city/Distant lamp':0xffe1c2,
 metal_office_desk:0x1b2c30,'Aged ABS':0x4c7059,'Bottle glass':0x127552,Graticule:0x298355,
 'Uncoated paper':0xbdbda4,Phosphor:0xb5fbd7,Alarm:0xff6532,Claret:0xcf3624,
 Rosewood:0x28180e,Walnut:0x4c2813,'Green enamel':0x18382f,'Golden oak':0xa15b2f,
 'Muted plaster':0xa08c76,Patina:0x9a6e3c,Ivory:0xe7d19e,old_drill_press:0x405135,
 metal_toolbox:0x453627,hand_plane_no4:0x473427,'Prussian blue':0x203044,Porcelain:0xffddc0
}

function room(parts,bench,maps,woods){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera()
 scene.background=new T.Color(bench?0x281912:0x071014)
 const dest=new T.WebGLRenderTarget(384,384,{samples:2,colorSpace:T.SRGBColorSpace})
 const lights=lighting(parts,bench,maps)
 const state={time:{value:0},forest:{value:woods},workshop:{value:bench},...lights.uniforms}
 function add(name,g,fragmentShader,custom={}){
   const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{...state,...custom}})
   const o=new T.Mesh(g,mat)
   o.name=name;scene.add(o);return o
 }
 const wheels=[]
 for(const {name,g} of parts){
   if(name.startsWith('gear')){
     const large=name==='gear24'
     const pivot=new T.Vector3(-.118,1.164,0)
     if(!large)pivot.add(new T.Vector3(.361*Math.cos(.39),.361*Math.sin(.39),0))
     g.translate(-pivot.x,-pivot.y,0)
     const wheel=add(name,g,brass)
     wheel.position.copy(pivot)
     wheels.push({wheel,speed:large?-.23:.23*24/14})
   }else{
     const mode={'Bottle glass':1,Graticule:1,Alarm:2,Claret:2,Phosphor:3}[name]||0
     add(name,g,interior,{tint:{value:new T.Color(tints[name]??(bench?0x32251b:0x132024))},kind:{value:mode}})
   }
 }
 if(bench)add('Epping',new T.PlaneGeometry(58,32),trees).position.set(0,1.4,-17)
 function render(renderer,eye,time,size){
   state.time.value=time
   for(const {wheel,speed} of wheels)wheel.rotation.z=speed*time
   const back=.36*(1-eye.zoom)
   const dx=((bench?3.03:2.923)+back-.83)*eye.x/eye.z
   lights.update(renderer,dx)
   if(eye.passage)eye.passage.project(cam)
   else view(cam,bench,dx,eye.y,bench?43:45,back)
   dest.setSize(size,eye.passage?.rows??size)
   renderer.setRenderTarget(dest);renderer.render(scene,cam)
 }
 return {scene,cam,map:dest.texture,render,invalidate:lights.invalidate}
}

export async function workrooms(){
 const loader=new T.TextureLoader()
 const [review,atelier,maps]=await Promise.all([geometry(sent,sentList),geometry(bench,benchList),
   Promise.all([sentL,sentC,sentR,benchL,benchC,benchR,forest].map(async url=>{
     const t=await loader.loadAsync(url)
     t.colorSpace=T.SRGBColorSpace
     return t
   }))])
 return [room(review,false,maps.slice(0,3),maps[6]),room(atelier,true,maps.slice(3,6),maps[6])]
}
