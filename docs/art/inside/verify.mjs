import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {shot} from './passage.js'
import {crossing,duration} from './transition.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)
for(const i of duration.keys()){
  for(const [w,h] of [[1920,1080],[768,480],[390,844],[3440,1440]]){
    const start=shot(i,0,w,h),end=shot(i,1,w,h)
    const cam=new PerspectiveCamera()
    start.project(cam)
    const center=new Vector3(...start.opening)
    const screen=center.clone().project(cam)
    const top=center.clone().add(new Vector3(0,start.edge/2,0)).project(cam)
    near(screen.x,0)
    near(screen.y,-.014)
    const coverage=Math.min(h<500?.59:.65,w/h*.745)
    near(top.y-screen.y,coverage/(1+.013*2*Math.tan(Math.PI/9)*coverage))
    let z=start.z,crossings=0
    for(let step=1;step<=240;step++){
      const v=shot(i,step/240,w,h)
      v.project(cam)
      assert.ok(v.z<z)
      assert.ok(cam.projectionMatrix.elements.every(Number.isFinite))
      if(z>=v.sill&&v.z<v.sill){
        ++crossings
        assert.ok(Math.abs(v.x-v.opening[0])<v.edge*.478)
        assert.ok(Math.abs(v.y-v.opening[1])<v.edge*.478)
      }
      z=v.z
    }
    assert.equal(crossings,1)
    // Points on one initial viewing ray separate after a real dolly.
    const project=z=>new Vector3(start.x+.2*(start.z-z),start.y,z).project(cam).x
    assert.ok(Math.abs(project(end.z-.6)-project(end.z-1.8))>.05)
  }
  const pose={angle:6*Math.PI-i*Math.PI/2+.37,zoom:.8,pitch:-.01,peek:.025}
  for(const t of [.08,.39,1.62,duration[i]+.20]){
    const state={...pose,phase:0}
    const path=crossing(state,i)
    assert.equal(path.advance(t),'moving')
    path.cancel()
    assert.equal(path.advance(t),'cancelled')
    for(const key of Object.keys(pose))near(state[key],pose[key])
    assert.equal(state.flight,null)
  }
  const state={...pose,phase:0}
  assert.equal(crossing(state,i).advance(0,true),'done')
  console.log(i,'projection, crossing, parallax, reversal and reduced motion OK')
}
for(let i=0;i<4;i++){
 const s={angle:-i*Math.PI/2-.09,zoom:.94,pitch:.012,peek:.03,phase:0}
 const path=crossing(s,i)
 assert.equal(path.advance(8,false,false),'moving')
 near(s.flight.reveal,0)
 assert.equal(path.advance(2),'done')
 assert.equal(s.flight.reveal,1)
 path.cancel()
 assert.equal(path.advance(.18),'moving')
 assert.ok(s.flight.reveal>0&&s.flight.reveal<1)
 assert.equal(path.advance(.01,true),'cancelled')
 assert.equal(s.flight,null)
}

// The scroll starts exactly at the seat. Match the painting to the
// same ray on the glass at every aspect, including the edges outside the crop.
import {printWidth, windowView} from '../cube-blue/train-view.js'
for(const [w,h] of [[1360,840],[390,844],[844,390],[3440,1440]]){
 const cam=new PerspectiveCamera()
 const start=shot(1,1,w,h),seat=windowView(w,h,0)
 for(const key of ['z','y','vertical','horizontal','cx','cy'])near(start[key],seat[key])
 let previous=Infinity
 for(let k=0;k<=100;k++){
   const v=windowView(w,h,k/100)
   assert.ok(v.z<previous && v.y>1.129)
   previous=v.z
   v.project(cam)
 }
 const width=printWidth(w,h)
 for(const u of [0,.36,1])for(const v of [0,.55,1]){
   const ray=new Vector3(2.30*(u-.5),1.354+2.30*1206/1600*(.5-v),-1.108).project(cam)
   near((ray.x+1)*w/2,w/2+(u-.5)*width)
   near((1-ray.y)*h/2,h/2+(v-.5)*width*1206/1600)
 }
}
console.log('Exodus seat and painting registration OK')
