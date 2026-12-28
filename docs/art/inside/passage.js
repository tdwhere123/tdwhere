import {seat,seatLens,windowView} from '../cube-blue/train-view.js'
import * as T from 'three'
import {facet} from '../cube-blue/facet.js'

const mix=T.MathUtils.lerp
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)

// All coordinates are in the exported room, in metres. The first eye and lens
// coincide with the stationary cube. 'sill' stays fixed as the eye crosses it.
// Each endpoint clears the nearest solid object, including the chair and lamp.
const tracks=[
 {start:[-.148,1.065,4.43],shift:[.02156,-.02464],lens:.4,sill:2.18,
  bend:[-.125,.035],end:[-.132,.624,1.31],aim:[.042,-.565],field:.399},
 {start:[0,1.207,2.54],shift:[0,-.03668],lens:18/52,sill:1.25,
  bend:[0,0],end:[0,seat.y,seat.z],aim:[0,seat.aim],field:seat.field},
 {start:[.083,1.369,2.923],shift:[-.115/2.923,-.286/2.923],lens:18/45,sill:1.205,
  bend:[.065,.005],end:[-.137,1.185,.78],aim:[-.012,-.049],field:.407},
 {start:[.084,1.528,3.03],shift:[-.084/3.075,-.446/3.075],lens:18/43,sill:1.08,
  bend:[-.126,-.015],end:[.018,1.24,.89],aim:[.017,-.029],field:.403}
]

export function shot(index,t,w,h){
 const {start,end,bend,shift,lens,sill,aim,field}=tracks[index]
 const u=smooth(t,0,1),curve=Math.sin(Math.PI*u)
 const [x,y,z]=start.map((v,i)=>mix(v,end[i],u)+(bend[i]||0)*curve)
 const aspect=w/h
 // Expand the original sub-frustum to the viewport, accounting for the inset
 // of the aperture relative to the bevel and the 0.7% vertical composition shift.
 const coverage=Math.min(h<500?.59:.65,aspect*.745)
 const outerDistance=1/(2*Math.tan(Math.PI/9)*coverage)
 const full=lens*(1+.013/outerDistance)/(.959*coverage)
 const settle=smooth(u,.02,.935)
 const vertical=mix(full,index===1?seatLens(aspect):field*Math.max(1,Math.min(1.63,1/aspect)),settle)
 const cx=mix(shift[0],aim[0],u)-bend[0]*curve*.13
 const cy=mix(shift[1]+.014*full,aim[1],smooth(u,.19,1))
 const horizontal=vertical*aspect
 const depth=start[2]-sill
 const edge=depth*2*lens/.959
 const opening=[start[0]+depth*shift[0],start[1]+depth*shift[1],sill]
 function project(camera,mirror=false){
   const up=mirror?-cy:cy
   camera.position.set(x,mirror?.324-y:y,z)
   const n=.019
   camera.projectionMatrix.makePerspective((cx-horizontal)*n,(cx+horizontal)*n,
     (up+vertical)*n,(up-vertical)*n,n,50)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   camera.updateMatrixWorld()
 }
 return {project,opening,edge,z,x,y,cx,cy,horizontal,vertical,sill}
}

// Reproject the live room at viewport resolution. Each ray through the bevel
// and the interior shares one projection, including on non-square screens.
export function passage(renderer,rooms,scene,faces){
 const screen=new T.Vector2()
 const stage=new T.Scene()
 const frames=rooms.map(r=>{
   const frame=facet(r.map)
   const pane=frame.children[0]
   pane.material.dispose()
   pane.material=new T.ShaderMaterial({
     uniforms:{image:{value:r.map},screen:{value:screen}},
     vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`uniform sampler2D image;uniform vec2 screen;
       void main(){
         gl_FragColor=texture2D(image,gl_FragCoord.xy/screen);
         #include <colorspace_fragment>
       }`
   })
   frame.visible=false
   scene.add(frame)
   return frame
 })
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:rooms[0].map,toneMapped:false}))
 plane.frustumCulled=false
 stage.add(plane)
 const screenCam=new T.OrthographicCamera(-1,1,1,-1,.01,2)
 screenCam.position.z=1
 function enter(index,t,time,progress=0){
   const room=rooms[index],frame=frames[index]
   const view=index===1 && t>=1 ? windowView(innerWidth,innerHeight,progress) : shot(index,t,innerWidth,innerHeight)
   renderer.getDrawingBufferSize(screen)
   const scale=Math.min(1,1480/Math.max(screen.x,screen.y))
   view.rows=Math.round(screen.y*scale)
   const width=Math.round(screen.x*scale)
   room.render(renderer,{x:0,y:0,z:1,zoom:1,passage:view},time,width)
   renderer.setRenderTarget(null)
   const d=view.z-view.sill
   const margin=view.edge*.47
   const covered=t>=1 || d<=0 || (
     Math.abs(view.x+d*view.cx-view.opening[0])+d*view.horizontal < margin &&
     Math.abs(view.y+d*view.cy-view.opening[1])+d*view.vertical < margin)
   if(covered){
     // The reveal is behind the lens or entirely outside the film gate.
     // No cut or change of camera. Only skip the now-invisible frame pass.
     plane.material.map=room.map
     renderer.render(stage,screenCam)
   }else{
     faces.forEach(f=>f.visible=false)
     frame.scale.setScalar(view.edge)
     frame.position.set(...view.opening)
     frame.position.z+=.013*view.edge
     frame.visible=true
     renderer.render(scene,room.cam)
     frame.visible=false
   }
   return view
 }
 return enter
}
