import {surface} from './tide.js'
import {world} from './world.js'
import * as T from 'three'
const pi=Math.PI, quarter=pi/2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
import {facet} from './facet.js'
export function makeRooms(stage){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  const canvas=renderer.domElement
  canvas.id='rooms';stage.append(canvas)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.03,100)
  const rooms=Array.from({length:4},(_,i)=>world(i))
  const water=surface(scene,rooms)
  const faces=rooms.map(r=>{
    const mesh=facet(r.map)
    scene.add(mesh);return mesh
  })
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  let angle=-.60,zoom=0,desired=0,visible=false,raf=0,goal=null,last=0,phase=0,peek=0
  const label=document.querySelector('#roomLabel')
  function draw(){
    const h=innerHeight,w=innerWidth,portrait=w<h
    const pixels=T.MathUtils.lerp(Math.min(h*.265,w*.35),Math.min(h*.705,w*.773),zoom)
    const dx=T.MathUtils.lerp(portrait?-.095:-.105,0,zoom)*w
    const dy=T.MathUtils.lerp(portrait?-.119:-.15,-.025,zoom)*h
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
      const eye={x:vz*(.52*Math.tanh(ex/distance*1.37)+peek),y:0,z:vz}
      rooms[i].render(renderer,eye,phase,Math.min(896,Math.max(256,Math.ceil(pixels*renderer.getPixelRatio()/64)*64)),a)
    }
    water.project(faces,camera)
    water.update(phase,dx/h,-dy/h,1-zoom*.92,angle,pixels/h)
    renderer.setRenderTarget(null);renderer.render(scene,camera)
    document.querySelectorAll("[data-room]").forEach(b=>b.setAttribute("aria-pressed",String(zoom>.4&&Math.cos(angle+(+b.dataset.room)*quarter)>.707)))
    document.querySelector("[data-shot=layout]").setAttribute("aria-pressed",String(zoom<=.4))
    label.textContent=['Alaya','do-it','SENTINEL','Exodus'][((Math.round(angle/quarter)%4)+4)%4]
    stage.firstElementChild.style.opacity=1-clamp((zoom-.04)*1.53)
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
  function turn(dir){goal=(Math.round((goal??angle)/quarter)-dir)*quarter;wake()}
  const spread=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{if(!calm)water.ripple(e.clientX/innerWidth,1-e.clientY/innerHeight);canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});goal=null}
  canvas.onpointermove=e=>{
    const prev=points.get(e.pointerId)
    if(!prev){if(!calm&&e.pointerType==='mouse'){peek=.089*(e.clientX/innerWidth-.5);wake()}return}
    const d=points.size===2?spread():0
    if(points.size===1)angle+=(e.clientX-prev.x)*pi/Math.min(innerWidth*.91,710)
    prev.x=e.clientX;prev.y=e.clientY
    if(d)scale((spread()-d)/230)
    wake()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId)
  canvas.onwheel=e=>{e.preventDefault();scale(-e.deltaY*.0011)}
  canvas.ondblclick=()=>scale(zoom>.4?-1:1)
  document.addEventListener('visibilitychange',()=>{last=0;wake()})
  function reset(){goal=angle+Math.atan2(Math.sin(-.60-angle),Math.cos(-.60-angle));desired=0;peek=0;wake()}
  function show(on){
    visible=on;canvas.hidden=!on;canvas.style.display=on?'block':'none';document.body.classList.toggle('composition',on)
    stage.firstElementChild.style.opacity=1;points.clear()
    if(on){resize();draw()}
  }
  const focus=i=>{desired=1;goal=angle+Math.atan2(Math.sin(-i*quarter-angle),Math.cos(-i*quarter-angle));wake()}
  return {focus,impacts(points){water.impacts(points);wake()},show,resize,scale,turn,reset,inspect:(a,z)=>{angle=a;goal=null;zoom=desired=z;draw()}}
}
