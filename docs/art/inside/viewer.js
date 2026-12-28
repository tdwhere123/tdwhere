import {lightRig} from '../cube-blue/bough.js'
import {land} from "../after-rain/landing.js"
import * as T from 'three'
import {compose} from './scene.js'
import {explore} from './explore.js'

import {makeBough,seconds} from '../bough-iii/model.js'
const $=s=>document.querySelector(s)
async function main(study={}){
  const stage=$('#stage')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.002,6)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.97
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
  const [{root,clip},views]=await Promise.all([makeBough(study),compose(renderer)])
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
  if(study.accent)light(...study.accent)
  const rig=lightRig(renderer,scene,camera,key,sky,rim,fill,study)
  const landings=land(root,clip,study.level)
  const mixer=new T.AnimationMixer(root),action=mixer.clipAction(clip)
  action.setLoop(T.LoopOnce);action.clampWhenFinished=true;action.play()
  renderer.shadowMap.autoUpdate=false
  const point=new T.Vector2(),ray=new T.Raycaster()
  const blooms=root.children.filter(o=>o.name.startsWith('Flower_'))
  let lastZoom=-1,lastTime=-1
  const portals=views(rig)
  function resize(){
    const w=innerWidth,h=innerHeight
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,1950/Math.max(w,h)))
    renderer.setSize(w,h)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    lastZoom=-1
  }
  function render(state){
    const {zoom,bloom}=state
    if(zoom!==lastZoom){
      // Move the foreground beneath the eye and out of frame before the room fills it.
      const portrait=camera.aspect<1
      const radius=Math.max((portrait?.697:.889)/camera.aspect,.535)/(2*Math.tan(camera.fov*Math.PI/360))
      const target=V(0,(portrait?.113:.072)+.29*zoom,0)
      camera.position.copy(target).add(V(-.095,.108,1).setLength(radius*(1-.65*zoom)))
      camera.lookAt(target)
      camera.updateMatrixWorld()
      lastZoom=zoom;rig.mark()
    }
    if(lastTime!==bloom){
      action.paused=false;mixer.setTime(Math.min(seconds-.001,bloom))
      root.updateMatrixWorld(true);renderer.shadowMap.needsUpdate=true
      lastTime=bloom;rig.mark()
    }
    portals.draw(state,landings(bloom,camera))
  }
  function hit(x,y){
    if(lastZoom<.39){
      // Enlarge the small flower centres for touch without covering the room.
      for(const flower of blooms){
        const p=flower.getWorldPosition(V()).project(camera)
        if(Math.hypot((p.x+1)*innerWidth/2-x,(1-p.y)*innerHeight/2-y)<Math.max(17,Math.min(innerWidth,innerHeight)*.038))return 'flowers'
      }
      if(y>innerHeight*.33&&y<innerHeight*.92){
        ray.setFromCamera(point.set(x/innerWidth*2-1,1-y/innerHeight*2),camera)
        const object=ray.intersectObject(root,true)[0]?.object
        if(object)return /Petal|Heart|Foliage|Calyx|Bud/.test(object.name)?'flowers':'about'
      }
    }
    return portals.pick(x,y)
  }
  const canvas=renderer.domElement
  stage.append(canvas)
  explore({canvas,render,resize,hit,portals})
}
export function launch(study){
  return main(study).catch(e=>{console.error(e);document.body.classList.add('failed')})
}
