'use strict'
const el=id=>document.getElementById(id)
const stage=el('stage'), canvas=document.querySelector('canvas'), slider=el('zoom')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const chinese=navigator.language.startsWith('zh')
if(!chinese) el('help').textContent='Drag to turn · Scroll or pinch to zoom'
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
const PI=Math.PI, turn=PI/2, start=-.62
const state={a:start,z:0,x:0,y:0}, goal={...state}, touches=new Map()
let last=0,frame=0,time=0,width,height,side,dpr,base,large,anchor,centerY
let program,loc,vao
function compile(type,source){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh);gl.deleteShader(sh)
}
function init(){
  program=gl.createProgram()
  compile(gl.VERTEX_SHADER,`#version 300 es
    uniform float angle, distanceZ, scale;
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID%2,gl_VertexID/2);
      vec2 p=uv-.5;
      float x=p.x*cos(angle)+.5*sin(angle);
      float z=.5*cos(angle)-p.x*sin(angle);
      gl_Position=vec4(vec2(x,p.y)*scale,0.,distanceZ-z);
    }`)
  compile(gl.FRAGMENT_SHADER,el('frag').textContent)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  vao=gl.createVertexArray();gl.bindVertexArray(vao)
  loc=Object.fromEntries(['angle','scale','clock','zoom','distanceZ','world','gaze'].map(k=>[k,gl.getUniformLocation(program,k)]))
  resize()
}
function resize(){
  width=stage.clientWidth;height=stage.clientHeight
  const woodWidth=Math.min(width*(width/height>=4/3?1:1.28),height*1.85)
  anchor=width*.5-woodWidth*.092
  const portrait=width/height<1
  centerY=height*(portrait?.415:.37)
  el('wood').style.top=(portrait?'55%':'50%')
  base=Math.min(width*.335,height*.30)
  large=Math.min(width*.64,height*.768)
  side=Math.ceil(large*1.32+4)
  dpr=Math.min(2,Math.max(1,devicePixelRatio),1500/side)
  canvas.style.width=canvas.style.height=side+'px'
  canvas.width=canvas.height=Math.round(side*dpr)
  gl.viewport(0,0,canvas.width,canvas.height)
  wake()
}
const mix=(a,b,t)=>a+(b-a)*t
function draw(now){
  frame=0
  if(!gl||gl.isContextLost()||document.hidden)return
  const dt=last?Math.min(.055,(now-last)/1000):1/60;last=now
  const factor=motion.matches?1:1-Math.exp(-dt*(touches.size?48:16))
  let moving=false
  for(const k of Object.keys(state)){
    state[k]=mix(state[k],goal[k],factor)
    if(Math.abs(state[k]-goal[k])<.00015)state[k]=goal[k]
    else moving=true
  }
  const {a,z,x,y}=state
  const h=mix(base,large,z)
  const D=mix(5.45,3.22,z)
  if(!motion.matches)time+=dt
  canvas.style.left=mix(anchor,width/2,z)+'px'
  canvas.style.top=mix(centerY,height*.485,z)+'px'
  el('wood').style.opacity=(1-z)*(1-z)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.uniform1f(loc.scale,2*(D-.7071)*h/side)
  gl.uniform1f(loc.distanceZ,D)
  gl.uniform1f(loc.clock,time)
  gl.uniform1f(loc.zoom,z)
  gl.uniform2f(loc.gaze,x,y)
  let hasWater=false
  for(let i=0;i<4;i++){
    const angle=a+i*turn
    if(D*Math.cos(angle)<=.5)continue
    gl.uniform1f(loc.angle,angle)
    gl.uniform1i(loc.world,i)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    if(i!==1)hasWater=true
  }
  const index=((Math.round(-a/turn)%4+4)%4)+1
  const output=document.querySelector('output')
  if(output.value[1]!==String(index))output.value='0'+index+' / 04'
  if(!document.body.classList.contains('live')&&el('wood').complete)document.body.classList.add('live')
  if(moving||(!motion.matches&&hasWater))wake()
}
function wake(){
  if(!frame&&gl&&!gl.isContextLost()&&!document.hidden)frame=requestAnimationFrame(draw)
}
function zoom(v){
  goal.z=Math.max(0,Math.min(1,v))
  slider.value=Math.round(goal.z*100)
  wake()
}
function step(direction){
  goal.a=(Math.round(goal.a/turn)-direction)*turn
  wake()
}
function reset(){
  Object.assign(goal,{x:0,y:0,a:start+Math.round((state.a-start)/(2*PI))*2*PI})
  zoom(0)
}
el('prev').onclick=()=>step(-1)
el('next').onclick=()=>step(1)
el('less').onclick=()=>zoom(goal.z-.2)
el('more').onclick=()=>zoom(goal.z+.2)
el('reset').onclick=reset
slider.oninput=()=>zoom(+slider.value/100)
let travel=0,lastTap=0
function separation(){
  const [a,b]=touches.values()
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
stage.onpointerdown=e=>{
  if(e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  travel=touches.size>1?99:0
}
stage.onpointermove=e=>{
  const p=touches.get(e.pointerId)
  if(p){
    if(touches.size>=2){
      const before=separation()
      p.x=e.clientX;p.y=e.clientY
      zoom(goal.z+Math.log(separation()/before)*.79)
    }else{
      const dx=e.clientX-p.x,dy=e.clientY-p.y
      travel+=Math.hypot(dx,dy)
      goal.a+=dx*turn/Math.min(360,width*.52)
      p.x=e.clientX;p.y=e.clientY
    }
  }
  if(!motion.matches){
    goal.x=2*e.clientX/width-1
    goal.y=1-2*e.clientY/height
  }
  wake()
}
stage.onpointerup=e=>{
  touches.delete(e.pointerId)
  if(!touches.size&&travel<6){
    if(e.timeStamp-lastTap<310&&lastTap>0){zoom(goal.z>.45?0:.86);lastTap=0}
    else lastTap=e.timeStamp
  }
}
stage.onpointercancel=stage.onlostpointercapture=e=>touches.delete(e.pointerId)
stage.onpointerleave=()=>{if(!touches.size){goal.x=goal.y=0;wake()}}
stage.addEventListener('wheel',e=>{
  e.preventDefault()
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1
  zoom(goal.z-e.deltaY*unit*(e.ctrlKey?.009:.00125))
},{passive:false})
onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||!gl)return
  if(e.target===slider&&e.key.startsWith('Arrow'))return
  if(e.key==='ArrowLeft')step(-1)
  if(e.key==='ArrowRight')step(1)
  if(e.key==='='||e.key==='+')zoom(goal.z+.2)
  if(e.key==='-')zoom(goal.z-.2)
  if(e.key==='Escape'||e.key==='0')reset()
}
if(gl){
  init()
  addEventListener('resize',resize)
  el('wood').onload=wake
  canvas.onwebglcontextlost=e=>{e.preventDefault();document.body.classList.remove('live')}
  canvas.onwebglcontextrestored=init
  document.onvisibilitychange=()=>{last=0;wake()}
  motion.onchange=()=>{goal.x=goal.y=0;wake()}
}
