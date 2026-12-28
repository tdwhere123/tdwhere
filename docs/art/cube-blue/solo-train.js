// Direct project visits only. The cube hands its own live camera to the reader.
import * as T from 'three'
import {chamber,decode,load} from './chamber-core.js'
import {windowView} from './train-view.js'
import model from '../cube-light/assets/train.bin?url'
import parts from '../cube-light/assets/train.json'
import carL from '../cube-light/assets/carL.webp'
import carC from '../cube-light/assets/carC.webp'
import carR from '../cube-light/assets/carR.webp'
import wood from '../cube-light/assets/wood.webp'
import sea from '../cube-light/assets/sea.webp'
import binder_notebook from '../cube-light/assets/binder_notebook.webp'
import tea_set_01 from '../cube-light/assets/tea_set_01.webp'
import vintage_suitcase_01 from '../cube-light/assets/vintage_suitcase_01.webp'
import vintage_suitcase_02 from '../cube-light/assets/vintage_suitcase_02.webp'

export async function openTrain(canvas,signal){
 const [geometry,textures]=await Promise.all([
   fetch(model,{signal}).then(response=>response.arrayBuffer()).then(bytes=>decode(bytes,parts)),
   load({carL,carC,carR,wood,sea,binder_notebook,tea_set_01,vintage_suitcase_01,vintage_suitcase_02})
 ])
 signal.throwIfAborted()
 const renderer=new T.WebGLRenderer({canvas,antialias:false})
 const room=chamber(geometry,textures,true)
 const screen=new T.Scene()
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,2)
 camera.position.z=1
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:room.map,toneMapped:false}))
 screen.add(plane)
 signal.addEventListener('abort',()=>{
   room.dispose()
   plane.geometry.dispose()
   plane.material.dispose()
   renderer.dispose()
   renderer.forceContextLoss()
 },{once:true})
 return (progress,time)=>{
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const density=Math.min(devicePixelRatio,2,1560/Math.max(w,h))
   const cols=Math.round(w*density),rows=Math.round(h*density)
   if(canvas.width!==cols||canvas.height!==rows)renderer.setSize(cols,rows,false)
   const view=windowView(w,h,progress)
   view.rows=rows
   room.render(renderer,{passage:view,x:0,y:0,z:1,zoom:1},time,cols)
   renderer.setRenderTarget(null)
   renderer.render(screen,camera)
 }
}
