import {workshop} from './structure.js'
import {passage} from './passage.js'
import {surface} from '../cube-blue/still.js'
import {workrooms} from '../cube-four/workrooms.js'
import * as T from 'three'
const pi=Math.PI, quarter=pi/2
import {facet} from '../cube-blue/facet.js'
import {interiors} from '../cube-blue/chamber.js'
export async function compose(renderer){
  const canvas=renderer.domElement
  canvas.id='rooms'
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.03,100)
  const rooms=(await Promise.all([interiors(),workrooms()])).flat()
  workshop(rooms[3].scene)
  return rig=>{
  const water=surface(scene,rooms,rig)
  scene.add(rig.cover)
  const faces=rooms.map(r=>{
    const mesh=facet(r.map)
    scene.add(mesh);return mesh
  })
  const ray=new T.Raycaster(),pt=new T.Vector2()
  let center=0,bottom=0,width=0
  const enter=passage(renderer,rooms,scene,faces)
  function draw({angle,zoom,peek,pitch,phase,settling,flight},hits){
    if(flight)return enter(flight.index,flight.t,phase,flight.progress)
    const dusk=true,painting=5,night=true
    water.impacts(hits)
    const h=innerHeight,w=innerWidth,portrait=w<h
    const pixels=T.MathUtils.lerp(Math.min(h*.199,w*.28),Math.min(h*(h<500?.59:.65),w*.745),zoom)
    const dx=T.MathUtils.lerp(portrait?-.116:-.070,0,Math.min(1,zoom/.8))*Math.min(w,h*1.62)
    const dy=T.MathUtils.lerp(portrait?-.074:-.059,.007,zoom)*h
    const distance=h/(2*Math.tan(pi/9)*pixels)+.5
    camera.position.set(0,0,distance)
    camera.setViewOffset(w,h,-dx,-dy,w,h)
    const normal=new T.Vector3(0,0,1)
    for(let i=0;i<4;i++){
      const a=angle+i*quarter,face=faces[i],z=distance*Math.cos(a)-.5
      face.visible=z>.002
      if(!face.visible)continue
      face.rotation.y=a;face.position.copy(normal).applyEuler(face.rotation).multiplyScalar(.5)
      const ex=-distance*Math.sin(a)
      // Keep both interiors readable at a shared corner. Limit the virtual
      // eye's lateral excursion and let the actual cube control foreshortening.
      const vz=1.49-zoom*.4
      const yaw=.545*Math.tanh(.98*ex/z)
      // Avoid repeatedly allocating supersampled targets while the camera moves.

      const quality=settling?.92:zoom>.6?1.52:zoom>.22?1.16:1
      const size=Math.min(!portrait?1280:896,Math.max(192,Math.ceil(pixels*renderer.getPixelRatio()*quality/128)*128))
      const eye={x:vz*(yaw+peek),y:pitch,z:vz,zoom}
      rooms[i].render(renderer,eye,phase,size,a)
    }
    center=w/2+dx;bottom=h/2+dy+pixels*.53;width=pixels
    rig.prepare({angle,zoom:zoom*.62,dx,dy,pixels,dusk,painting,night})
    water.project(faces,camera)
    water.update(phase,dx/h,-dy/h,1-zoom,angle,pixels/h,night,rig.cover.material.opacity,dusk,painting)
    renderer.setRenderTarget(null);renderer.render(scene,camera)
  }
  function pick(x,y,paint=false){
    ray.setFromCamera(pt.set(x/innerWidth*2-1,1-y/innerHeight*2),camera)
    for(let i=0;i<faces.length;i++){
      if(!faces[i].visible)continue
      const hit=ray.intersectObject(faces[i].children[0],false)[0]
      if(hit){
        if(paint&&i===1)rooms[1].touch(hit.uv)
        return i
      }
    }
    if(Math.abs(x-center)<width*.56 && y>bottom && y<bottom+width*.51)return 'notes'
    return 'water'
  }
  return {draw,pick,ripple(x,y){water.ripple(x/innerWidth,1-y/innerHeight)},invalidate(){
    rooms.forEach(r=>r.invalidate?.());rig.mark()
  }}
  }
}
