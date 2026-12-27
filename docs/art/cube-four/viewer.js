import {lightRig} from '../cube-blue/bough.js'
import {land} from "../after-rain/landing.js"
import * as T from 'three'
import {makeRooms} from './rooms.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {makeBough,seconds} from '../bough-iii/model.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
async function main(){
  const stage=$('#stage'),status=$('#status')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.002,6)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  stage.append(renderer.domElement)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.97
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.minDistance=.076;controls.maxDistance=3.6
  controls.zoomSpeed=1.1;controls.rotateSpeed=.54;controls.zoomToCursor=true
  const V=(...a)=>new T.Vector3(...a)
  function light(c,k,pos){
    const l=new T.DirectionalLight(c,k)
    l.position.set(...pos);scene.add(l);return l
  }
  const sky=new T.HemisphereLight(0xe9f0ff,0xd1aba5,1.02);scene.add(sky)
  const key=light(0xffeddc,2.65,[-.45,.65,.28])
  key.castShadow=true
  Object.assign(key.shadow.camera,{near:.18,far:1.36,left:-.33,right:.33,bottom:-.28,top:.28})
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.00033;key.shadow.bias=-.00014;key.shadow.radius=2
  const rim=light(0xffe6ce,3.12,[.22,.37,-.52])
  const fill=light(0xc6e0ff,.62,[.53,.25,.55])
  const {root,clip}=await makeBough()
  // Approximate the soft transmitted light of a thin petal on the unlit side.
  const petal=root.getObjectByName('Petal_0_0').material
  petal.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight+=diffuseColor.rgb * vec3(.18,.135,.135) *
        (.38+.62*max(0.,dot(-normal,normalize(mat3(viewMatrix)*vec3(-.45,.65,.28)))));
      #include <opaque_fragment>`)
  }
  const leaves=root.getObjectByName('Foliage').material
  leaves.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight+=vec3(.036,.062,.112)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight+=diffuseColor.rgb * vec3(.22,.26,.12) *
        (.31+.69*max(0.,dot(-normal,normalize(mat3(viewMatrix)*vec3(-.45,.65,.28)))));
      #include <opaque_fragment>`)
  }
  scene.add(root)
  const rig=lightRig(renderer,scene,camera,key,sky,rim,fill)
  const rooms=await makeRooms(renderer,rig)
  $('#prev').onclick=()=>rooms.turn(-1)
  $('#next').onclick=()=>rooms.turn(1)
  $('#home').onclick=()=>{rooms.reset();select('layout')}
  $('#pair').onclick=()=>{if(selected!=='layout')select('layout');rooms.pair()}
  all('[data-room]').forEach(b=>b.onclick=()=>{if(selected!=='layout')select('layout');rooms.focus(+b.dataset.room)})
  const landings=land(root,clip)
  const mixer=new T.AnimationMixer(root),action=mixer.clipAction(clip)
  action.setLoop(T.LoopOnce);action.clampWhenFinished=true;action.play()
  let t=8.4,playing=false,last=0,selected='layout',raf=0,tween,dirty=true
  const shots={
    layout:[[0,.071,0],[-.095,.108,1],.889,.535],
    front:[[0,.004,0],[-.12,.155,1],.89,.49],
    back:[[0,.015,0],[.07,.17,-1],.65,.386],
    flower:[[.152,.027,.047],[.04,.23,1],.115,.077],
    wood:[[-.171,-.047,.017],[-.32,.29,.91],.215,.134],
  }
  const seek=$('#time')
  function pose(name){
    const [target,axis,w,h]=shots[name]
    const portrait=camera.aspect<1
    if(name==='layout')target[1]=portrait?.113:.072
    const width=portrait&&(name==='layout'||name==='front')?.697:w
    const radius=Math.max(width/camera.aspect,h)/(2*Math.tan(camera.fov*Math.PI/360))
    return {target:V(...target),offset:V(...axis).setLength(radius)}
  }
  function select(name,instant=false){
    if(name==='layout'||selected==='layout')instant=true
    selected=name
    controls.enabled=name!=='layout'

    all('[data-shot]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shot===name)))
    const dest=pose(name)
    const src=camera.position.clone().sub(controls.target)
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){
      tween=null;controls.target.copy(dest.target);camera.position.copy(dest.target).add(dest.offset);controls.update()
    }else{
      const start=new T.Spherical().setFromVector3(src),end=new T.Spherical().setFromVector3(dest.offset)
      end.theta=start.theta+Math.atan2(Math.sin(end.theta-start.theta),Math.cos(end.theta-start.theta))
      const from=controls.target.clone(),then=performance.now()
      tween=now=>{
        const q=T.MathUtils.smoothstep(now-then,0,780)
        const blend=(a,b)=>T.MathUtils.lerp(a,b,q)
        const off=V().setFromSphericalCoords(blend(start.radius,end.radius),blend(start.phi,end.phi),blend(start.theta,end.theta))
        controls.target.lerpVectors(from,dest.target,q);camera.position.copy(controls.target).add(off);controls.update()
        if(q>=1)tween=null
      }
    }
    rooms.show(!controls.enabled)
    wake()
  }
  function wake(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,1900/Math.max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    if(selected)select(selected,true);else wake()
  }
  function sample(value){
    t=T.MathUtils.clamp(value,0,seconds)
    action.paused=false;mixer.setTime(t)
    seek.value=Math.round(100*t)
    seek.style.setProperty('--t',(t/seconds*100)+'%')
    $('time').textContent=t.toFixed(1).padStart(4,'0')+'s'
    dirty=true
  }
  function play(on){
    if(on&&t>=seconds-.01)sample(0)
    playing=on;last=0
    $('#play span').textContent=on?'Ⅱ':'▶'
    $('#play label').textContent=on?'暂停':'播放花期'
    wake()
  }
  function frame(now){
    raf=0
    if(playing){
      if(last)sample(t+(now-last)*.001)
      last=now
      if(t>=seconds)play(false)
    }
    if(tween)tween(now)
    renderer.shadowMap.autoUpdate=false
    if(dirty){renderer.shadowMap.needsUpdate=true;dirty=false}
    rig.mark()
    if(selected==="layout")rooms.impacts(landings(t,camera))
    else {renderer.setRenderTarget(null); renderer.render(scene,camera)}
    if(playing||tween)wake()
  }
  function manual(){tween=null;selected=null;all('[data-shot]').forEach(b=>b.setAttribute('aria-pressed','false'))}
  function dolly(factor){
    if(selected==="layout"){rooms.scale(factor<1?.2:-.2);return}
    manual()
    const delta=camera.position.clone().sub(controls.target).multiplyScalar(factor)
    camera.position.copy(controls.target).add(delta);controls.update();wake()
  }
  controls.addEventListener('start',manual);controls.addEventListener('change',wake)
  const scrub=v=>{play(false);sample(v);wake()}
  all('[data-shot]').forEach(b=>b.onclick=()=>{if(b.dataset.shot==="layout")rooms.reset();select(b.dataset.shot)})
  all('[data-t]').forEach(b=>b.onclick=()=>scrub(+b.dataset.t))
  seek.oninput=()=>scrub(+seek.value/100)
  $('#in').onclick=()=>dolly(.72);$('#out').onclick=()=>dolly(1.39)
  let untouched=true
  $('#play').onclick=()=>{if(untouched&&t===8.4)sample(0);untouched=false;play(!playing)}
  document.onkeydown=e=>{
    if(e.target.tagName==="SELECT")return
    if(e.target===seek&&e.key.startsWith("Arrow"))return
    if(e.key==="Escape"){rooms.reset();select('layout')}
    if(selected==='layout'&&e.key==='ArrowRight')rooms.turn(1)
    if(selected==='layout'&&e.key==='ArrowLeft')rooms.turn(-1)
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('#play').click()}
  }
  document.onvisibilitychange=()=>{last=0;if(!document.hidden)wake()}
  window.onresize=resize;resize()
  sample(t);frame(performance.now());rooms.redraw()
  status.hidden=true
  renderer.domElement.onwebglcontextlost=e=>{e.preventDefault();play(false);status.hidden=false;status.textContent='等待图形上下文恢复…'}
  renderer.domElement.onwebglcontextrestored=()=>{status.hidden=true;dirty=true;wake()}
  if(location.hash==='#studio'){
    document.body.classList.add('clean')
    window.studio={rooms,root,clip,renderer,camera,controls,shoot:(name,value)=>{if(name)select(name,true);sample(value);frame(performance.now());if(selected==="layout")rooms.redraw()}}
  }
}
main().catch(e=>{console.error(e);$('#status').textContent='此样件需要支持 WebGL 2 的浏览器。'})
