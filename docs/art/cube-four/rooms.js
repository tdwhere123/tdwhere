import {surface} from '../cube-blue/still.js'
import {workrooms} from './workrooms.js'
import * as T from 'three'
const pi=Math.PI, quarter=pi/2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
import {facet} from '../cube-blue/facet.js'
import {interiors} from '../cube-blue/chamber.js'
export async function makeRooms(renderer,rig){
  const canvas=renderer.domElement
  canvas.id='rooms'
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.03,100)
  const rooms=(await Promise.all([interiors(),workrooms()])).flat()
  const water=surface(scene,rooms,rig)
  scene.add(rig.cover)
  const faces=rooms.map(r=>{
    const mesh=facet(r.map)
    scene.add(mesh);return mesh
  })
  let calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  const study=location.hash!=='#front'
  let angle=study?-quarter*2.5:-.60,zoom=study?.81:0,desired=zoom,visible=false,raf=0,goal=null,last=0,phase=0,peek=0,pitch=0
  let night=true
  const tone=document.querySelector('#tone')
  tone.onclick=()=>{
    night=!night;document.body.classList.toggle("pale",!night)
    tone.textContent=night?'浅水':'深蓝'
    wake()
  }
  const label=document.querySelector('#roomLabel')
  function draw(){
    const h=innerHeight,w=innerWidth,portrait=w<h
    const pixels=T.MathUtils.lerp(Math.min(h*.199,w*.28),Math.min(h*.704,w*.733),zoom)
    const dx=T.MathUtils.lerp(portrait?-.116:-.070,0,Math.min(1,zoom/.8))*Math.min(w,h*1.62)
    const dy=T.MathUtils.lerp(portrait?-.074:-.059,-.025,zoom)*h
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
      const settling=goal!==null||zoom!==desired||points.size>0
      const quality=settling?.92:zoom>.6?1.52:zoom>.22?1.16:1
      const size=Math.min(!portrait?1280:896,Math.max(192,Math.ceil(pixels*renderer.getPixelRatio()*quality/128)*128))
      const eye={x:vz*(yaw+peek),y:pitch,z:vz,zoom}
      rooms[i].render(renderer,eye,phase,size,a)
    }
    const painting=art.selectedIndex
    rig.prepare({angle,zoom,dx,dy,pixels,dusk,painting,night})
    water.project(faces,camera)
    water.update(phase,dx/h,-dy/h,1-zoom,angle,pixels/h,night,rig.cover.material.opacity,dusk,painting)
    renderer.setRenderTarget(null);renderer.render(scene,camera)
    const paired=zoom>.4&&Math.abs(Math.cos(angle+quarter*.5))>.976
    document.body.classList.toggle('closeup',zoom>.4)
    document.querySelector('#pair').setAttribute('aria-pressed',String(paired))
    document.querySelector('#school').hidden=!faces[0].visible
    document.querySelector('#landscape').hidden=!faces[1].visible
    document.querySelectorAll("[data-room]").forEach(b=>b.setAttribute("aria-pressed",String(!paired&&zoom>.4&&Math.cos(angle+(+b.dataset.room)*quarter)>.707)))
    document.querySelector("[data-shot=layout]").setAttribute("aria-pressed",String(zoom<=.4))
    label.textContent=paired?'双面':['Alaya','do-it','SENTINEL','Exodus'][((Math.round(angle/quarter)%4)+4)%4]

  }
  function loop(now){
    raf=0
    if(!visible||document.hidden)return
    const dt=last?Math.min((now-last)/1000,.1):0
    if(goal===null&&zoom===desired&&dt>0&&dt<.033){wake();return}
    if(goal!==null){
      angle=calm?goal:angle+(goal-angle)*(1-Math.exp(-10*dt))
      if(Math.abs(angle-goal)<.001){angle=goal;goal=null}
    }
    if(desired!==zoom){
      zoom=calm?desired:T.MathUtils.lerp(zoom,desired,1-Math.exp(-9*dt))
      if(Math.abs(zoom-desired)<.002)zoom=desired
    }
    if(!calm)phase+=dt
    if(pendingBrush){brush(pendingBrush);pendingBrush=null}
    last=now;draw()
    if(goal!==null||zoom!==desired||(!calm&&visible))wake()
  }
  function wake(){if(visible&&!raf&&!document.hidden)raf=requestAnimationFrame(loop)}
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,2000/Math.max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight);wake()
  }
  const points=new Map()
  function scale(delta){desired=clamp(desired+delta);wake()}
  function turn(dir){
    // Each arrow should pick its neighbour, even at the shared corner.
    const side=(goal??angle)/quarter
    goal=(dir>0?Math.ceil(side-.001)-1:Math.floor(side+.001)+1)*quarter
    pitch=peek=0
    wake()
  }
  const spread=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  let pendingBrush=null
  const ray=new T.Raycaster(),ndc=new T.Vector2()
  function brush(e){
    if(!faces[1].visible||calm)return
    ndc.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    ray.setFromCamera(ndc,camera)
    const hit=ray.intersectObject(faces[1].children[0],false)[0]
    if(hit)rooms[1].touch(hit.uv)
  }
  canvas.onpointerdown=e=>{
    if(!visible)return
    if(!calm)water.ripple(e.clientX/innerWidth,1-e.clientY/innerHeight)
    pendingBrush=e
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});goal=null
  }
  canvas.onpointermove=e=>{
    if(!visible)return
    const prev=points.get(e.pointerId)
    if(!prev){if(!calm&&e.pointerType==='mouse'){pendingBrush=e;peek=.089*(e.clientX/innerWidth-.5);wake()}return}
    const d=points.size===2?spread():0
    if(points.size===1){
      angle+=(e.clientX-prev.x)*pi/Math.min(innerWidth*.91,710)
      pitch=clamp(pitch+(prev.y-e.clientY)*.00055,-.052,.052)
    }
    prev.x=e.clientX;prev.y=e.clientY
    if(d)scale((spread()-d)/230)
    wake()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{points.delete(e.pointerId);wake()}
  canvas.onwheel=e=>{if(!visible)return;e.preventDefault();scale(-e.deltaY*.0011)}
  canvas.addEventListener('webglcontextrestored',()=>{for(const r of rooms)r.invalidate?.();wake()})
  canvas.ondblclick=()=>visible&&scale(zoom>.4?-1:1)
  document.addEventListener('visibilitychange',()=>{last=0;wake()})
  function reset(){goal=angle+Math.atan2(Math.sin(-.60-angle),Math.cos(-.60-angle));desired=0;pitch=peek=0;wake()}
  function show(on){
    if(!on){
      document.body.classList.remove('closeup')
      document.querySelector('#pair').setAttribute('aria-pressed','false')
      document.querySelectorAll('[data-room]').forEach(b=>b.setAttribute('aria-pressed','false'))
      last=0;pendingBrush=null
    }
    rig.solo(!on);visible=on;document.body.classList.toggle('composition',on)
    rig.mark();points.clear()
    if(on)wake()
  }
  let wood=false,dusk=true
  const seat=document.querySelector('#seat'),hour=document.querySelector('#hour')
  seat.onclick=()=>{
    wood=!wood;rooms[0].setSeat(wood);seat.textContent=wood?'换校椅':'换木椅';wake()
  }
  hour.onclick=()=>{
    dusk=!dusk;rooms[0].setDusk(dusk);hour.textContent=dusk?'转白昼':'点灯';wake()
  }
  const art=document.querySelector('#art')
  art.onchange=()=>{rooms[1].select(art.selectedIndex,calm);wake()}
  const motion=document.querySelector('#motion')
  const markMotion=()=>{motion.textContent=calm?'播放动效':'暂停动效'}
  motion.onclick=()=>{
    calm=!calm;last=0;markMotion()
    if(calm)rooms[1].select(art.selectedIndex,true)
    wake()
  }
  markMotion()
  const focus=i=>{pitch=peek=0;desired=Number.isInteger(i)?1:.81;goal=angle+Math.atan2(Math.sin(-i*quarter-angle),Math.cos(-i*quarter-angle));wake()}
  function pair(){
    const dot=Math.cos((goal??angle)+quarter*.5)
    const swap=desired>.4&&Math.abs(dot)>.976
    focus((dot>0)!==swap ? .5 : 2.5)
  }
  return {rooms,focus,pair,redraw:draw,impacts(points){water.impacts(points);wake()},show,resize,scale,turn,reset,inspect:(a,z,time=phase)=>{phase=time;angle=a;goal=null;zoom=desired=z;draw()}}
}
