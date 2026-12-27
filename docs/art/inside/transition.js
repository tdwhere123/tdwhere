// One clock drives alignment, entry and a reversible return. Keep the home pose
// separate from the in-room camera so the browser can restore it verbatim.
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,t)=>a+(b-a)*t
export const duration=[2.55,2.36,2.12,2.28]

export const revealTime=1.14
export const overlap=.38
export function crossing(state,index){
 const pose={angle:state.angle,zoom:state.zoom,peek:state.peek,pitch:state.pitch}
 const a=-index*Math.PI/2
 const delta=Math.atan2(Math.sin(a-pose.angle),Math.cos(a-pose.angle))
 const align=Math.min(.5,Math.max(Math.abs(delta)*.64,(1-pose.zoom)*.84,Math.abs(pose.peek)*3.7,Math.abs(pose.pitch)*4))
 const length=duration[index]
 let time=0,reverse=false
 return {
   cancel(){reverse=true},
   advance(dt,reduced=false,ready=true){
     const limit=length+align+revealTime-overlap
     time=reduced?(reverse?0:limit):Math.min(limit,Math.max(0,time+(reverse?-dt*2.1:dt)))
     if(!ready&&!reverse)time=Math.min(time,length+align-overlap)
     const v=align?clamp(time/align):1
     const amount=v*v*(3-2*v)
     state.angle=pose.angle+delta*amount
     state.zoom=mix(pose.zoom,1,amount)
     state.peek=pose.peek*(1-amount);state.pitch=pose.pitch*(1-amount)
     state.phase+=dt
     state.settling=false
     state.flight=time>=align?{index,t:clamp((time-align)/length),reveal:time>=limit?1:clamp((time-align-length+overlap)/revealTime)}:null
     if(reverse&&time===0){
       Object.assign(state,pose,{flight:null})
       return 'cancelled'
     }
     return time>=limit?'done':'moving'
   }
 }
}
