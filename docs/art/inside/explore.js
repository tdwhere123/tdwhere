import {routes,prepare} from './handoff.js'
import {crossing} from './transition.js'
const $=s=>document.querySelector(s)
const quarter=Math.PI/2,wrap=i=>(i%4+4)%4,side=a=>wrap(Math.round(-a/quarter))
const clamp=x=>Math.max(0,Math.min(x,1))
const closest=(a,t)=>a+Math.atan2(Math.sin(t-a),Math.cos(t-a))
const plain=e=>!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0

export function explore({canvas,render,resize,hit,portals}){
  const body=document.body,stage=$('#stage'),title=$('#title')
  const anchors=Array.from(document.querySelectorAll('nav a'))
  const links={about:$('#about'),notes:$('#notes')}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const stored=history.state?.windowStudy
  const state={phase:0,bloom:8.4,angle:-.60,zoom:0,peek:0,pitch:0,...stored}
  let paused=reduced.matches,rest=state.bloom===8.4?22:0
  let dest=state.zoom,goal=state.angle,frame=0,last=0,busy=false,leaving=0
  let trip=null
  let label='',hover=null,pending=null,lastRipple=-1
  const fingers=new Map()
  function sync(){
    const i=side(state.angle),near=state.zoom>.52
    const name=near?anchors[i].textContent:'tdwhere'
    body.classList.toggle('near',near)
    if(name!==label){
      label=name
      title.classList.toggle('long',name==='SENTINEL')
      title.href=anchors[i].href
      title.setAttribute('aria-label',near?'进入 '+name:'靠近正方体')
      title.querySelector('span').textContent=name
      title.classList.remove('swap')
      void title.offsetWidth
      title.classList.add('swap')
      document.title=near?name+' · tdwhere':'tdwhere'
    }
  }
  function indicate(kind){
    if(kind===hover)return
    hover=kind
    if(kind==='water'||kind===null)delete stage.dataset.hit
    else stage.dataset.hit=String(kind)
    for(const key of ['notes','about'])links[key].classList.toggle('lit',key===kind)
  }
  function identify(x,y){
    const kind=hit(x,y)
    if(kind==='notes'&&state.zoom>.12)return 'water'
    return kind
  }
  function paint(x,y){
    if(paused)return
    if(y>innerHeight*.54&&state.zoom<.25&&state.phase-lastRipple>.24){
      portals.ripple(x,y);lastRipple=state.phase
    }
    portals.pick(x,y,true)
  }
  function loop(now){
    frame=0
    if(document.hidden||leaving||trip?.reading)return
    const dt=last?Math.min(trip ? .24 : .1,(now-last)*.001):.016
    if(trip){
      last=now
      const ready=trip.page.ready()
      const outcome=trip.path.advance(dt,paused,ready)
      if(!paused && outcome!=='done')render(state)
      trip.page.show(state.flight?.reveal||0,!paused)
      if(outcome==='done'){
        clearTimeout(trip.timer)
        trip.reading=true
        if(history.state?.project!==trip.index)
          history.pushState({...history.state,project:trip.index},'','#'+routes[trip.index])
        body.classList.add('reading')
        trip.page.frame.focus({preventScroll:true})
        document.title=trip.link.textContent+' · tdwhere'
      }else{
        if(outcome==='cancelled')resume()
        wake()
      }
      return
    }
    if(last&&dt<.031&&!busy&&!paused&&!fingers.size){wake();return}
    last=now
    const step=(current,target,k)=>{
      if(paused||Math.abs(target-current)<.001)return target
      return current+(target-current)*(1-Math.exp(-k*dt))
    }
    state.angle=step(state.angle,goal,9.4)
    state.zoom=step(state.zoom,dest,7.3)
    busy=state.angle!==goal||state.zoom!==dest
    if(!paused){
      state.phase+=dt
      // Let the blossom linger, then shed and open again while the tree is in view.
      if(state.zoom<.5){
        if(rest>0)rest=Math.max(0,rest-dt)
        else{
          const before=state.bloom
          state.bloom=(before+dt)%16
          if(before<8.4&&state.bloom>=8.4){state.bloom=8.4;rest=22}
        }
      }
    }
    if(pending){
      const {x,y}=pending
      pending=null
      const kind=identify(x,y)
      indicate(kind)
      if(!paused){
        state.peek=.086*(x/innerWidth-.5)
        state.pitch=.031*(.5-y/innerHeight)
        if(kind==='water'||kind==='notes'||kind===1)paint(x,y)
      }
    }
    state.settling=busy||fingers.size>0
    render(state);sync()
    if(busy||!paused)wake()
  }
  function wake(){if(!frame&&!document.hidden&&!leaving)frame=requestAnimationFrame(loop)}
  function move(a,z=dest){
    goal=closest(state.angle,a);dest=clamp(z);state.peek=state.pitch=0
    busy=true;wake()
  }
  const focus=i=>{if(!trip&&!leaving)move(-i*quarter,1)}
  function turn(d){move((Math.round(goal/quarter)-d)*quarter)}
  function retreat(){
    if(trip||leaving){cancel();return}
    const head=Math.round(goal/quarter)*quarter
    move(head-.60,0)
  }
  function scale(z){
    dest=clamp(z)
    if(dest>=.5)goal=Math.round(goal/quarter)*quarter
    if(dest===0)goal=Math.round(goal/quarter)*quarter-.60
    busy=true;wake()
  }
  reduced.onchange=()=>{paused=reduced.matches;last=0;wake()}
  $('#back').onclick=retreat
  function leave(link,restore=false){
    if(leaving||trip)return
    if(!restore)history.replaceState({windowStudy:{angle:state.angle,zoom:state.zoom,bloom:state.bloom,phase:state.phase}},'')
    body.dataset.dest=link===links.about?'about':link===links.notes?'blog':'project'
    const index=anchors.indexOf(link)
    if(index>=0){
      trip={path:crossing(state,index),index,link,pose:{...state},page:prepare(index)}
      if(index===1){
        const owner=trip
        trip.page.frame.drawTrain=(progress,dt)=>{
          if(trip!==owner||!trip.reading||paused)return
          state.flight.progress=progress
          state.phase+=dt
          render(state)
        }
      }
      trip.timer=setTimeout(()=>{
        if(trip&&!trip.page.ready()){resume();(document.querySelector('base')?window.parent:window).location.assign(link.href)}
      },60000)
      fingers.clear();drag=null;pending=null;indicate(null)
      stage.classList.remove('drag')
      body.classList.add('entering')
      last=0;wake()
      return
    }
    body.classList.add('leaving')
    leaving=setTimeout(()=>(document.querySelector('base')?window.parent:window).location.assign(link.href),paused?0:465)
  }
  function resume(){
    clearTimeout(leaving);leaving=0;last=0
    if(trip){
      clearTimeout(trip.timer);trip.page.remove()
      Object.assign(state,trip.pose,{flight:null})
      dest=state.zoom;goal=state.angle;busy=false;trip=null
    }
    body.classList.remove('leaving','entering','reading');sync();wake()
  }
  function cancel(){
    if(trip?.reading){history.back();return}
    if(leaving||!trip)resume()
    else{trip.path.cancel();wake()}
  }
  window.addEventListener('pageshow',()=>{if(leaving)resume()})
  window.addEventListener('popstate',()=>{
    const route=routes.indexOf(location.hash.slice(1))
    if(trip?.reading){
      body.classList.remove('reading')
      trip.reading=false
      trip.page.frame.inert=true
      trip.page.frame.blur()
      const reader=trip.page.frame.contentWindow
      if(trip.index===1&&!paused&&reader.scrollY>0){
        // Browser Back from below the fold also travels via the window.
        const start=Math.min(reader.scrollY,reader.innerHeight*2)
        const begin=performance.now(),owner=trip
        function reverse(now){
          if(owner!==trip)return
          const u=Math.min(1,(now-begin)/830)
          reader.scrollTo(0,start*(1-u*u*(3-2*u)))
          if(u<1)requestAnimationFrame(reverse)
          else {trip.reading=false;trip.path.cancel();last=0;wake()}
        }
        trip.reading=true
        requestAnimationFrame(reverse)
      }else{trip.path.cancel();last=0;wake()}
    }else if(route>=0&&!trip)leave(anchors[route],true)
  })
  anchors.forEach((a,i)=>a.onclick=e=>{
    if(!plain(e))return
    e.preventDefault()
    if(state.zoom>.9&&i===side(state.angle)&&!busy)leave(a)
    else focus(i)
  })
  title.onclick=e=>{
    if(!plain(e))return
    e.preventDefault()
    const i=side(state.angle)
    if(state.zoom>.52)leave(anchors[i])
    else focus(i)
  }
  for(const link of Object.values(links))link.onclick=e=>{
    if(!plain(e))return
    e.preventDefault();leave(link)
  }
  function tap(x,y){
    const kind=identify(x,y)
    if(typeof kind==='number'){
      if(state.zoom>.87&&Math.cos(state.angle+kind*quarter)>.97&&!busy)leave(anchors[kind])
      else focus(kind)
    }else if(kind==='flowers'){
      if(paused)state.bloom=state.bloom===8.4?12.2:8.4
      else {state.bloom=9.1;rest=0}
    }else if(links[kind])leave(links[kind])
    else if(state.zoom>.5)retreat()
    wake()
  }
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  let drag=null
  // A tap on the travelling view backs out, including on touch screens.
  canvas.onpointerdown=e=>{
    if(trip&&e.isPrimary&&e.button===0){cancel();return}
    if(e.button!==0||leaving||trip)return
    const {clientX:x,clientY:y,pointerId:id}=e
    pending=null
    canvas.setPointerCapture(id)
    fingers.set(id,{x,y})
    if(fingers.size===1){
      goal=state.angle;dest=state.zoom
      drag={x,y,z:dest,a:goal,mode:'pending'}
      if(!paused){portals.ripple(x,y);portals.pick(x,y,true)}
    }else if(fingers.size===2){
      drag={mode:'pinch',gap:gap(),z:state.zoom}
    }
    wake()
  }
  canvas.onpointermove=e=>{
    if(trip||leaving)return
    const p=fingers.get(e.pointerId),x=e.clientX,y=e.clientY
    if(!p){if(e.pointerType==='mouse'){pending={x,y};wake()}return}
    p.x=x;p.y=y
    if(drag.mode==='pinch'){
      if(fingers.size===2)scale(drag.z+(gap()-drag.gap)/220)
      return
    }
    const dx=x-drag.x,dy=y-drag.y
    if(drag.mode==='pending'){
      if(Math.hypot(dx,dy)<7)return
      drag.mode=Math.abs(dx)>Math.abs(dy)?'turn':'zoom'
      stage.classList.add('drag');indicate(null)
    }
    if(drag.mode==='turn'){
      state.angle=goal=drag.a+dx*quarter/Math.min(335,innerWidth*.43)
      paint(x,y)
    }else scale(drag.z-dy/Math.min(410,innerHeight*.45))
    wake()
  }
  function release(e){
    if(!fingers.delete(e.pointerId)||fingers.size)return
    stage.classList.remove('drag')
    if(drag.mode==='pending'&&e.type==='pointerup')tap(e.clientX,e.clientY)
    else if(drag.mode==='turn'){
      const shift=state.angle-drag.a
      let target=Math.round(state.angle/quarter)*quarter
      if(Math.abs(shift)>.32&&Math.abs(target-drag.a)<.04)target+=Math.sign(shift)*quarter
      move(target)
    }
    drag=null;wake()
  }
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=release
  canvas.onpointerleave=()=>{if(trip)return;pending=null;indicate(null);state.peek=state.pitch=0;wake()}
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    if(trip?.reading)return
    if(trip||leaving){if(e.deltaY<0)cancel();return}
    scale(dest+e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1)/565)
  },{passive:false})
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    if(trip||leaving){
      if(e.key==='Escape')cancel()
      if(['Escape','ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Enter','Tab',' '].includes(e.key))e.preventDefault()
      return
    }
    if(e.key==='Escape')retreat()
    else if(e.key==='ArrowLeft')turn(-1)
    else if(e.key==='ArrowRight')turn(1)
    else if(e.key==='ArrowUp'||e.key==='-')scale(dest-.25)
    else if(e.key==='ArrowDown'||e.key==='+')scale(dest+.25)
    else if(e.key==='Enter'&&e.target===body)anchors[side(state.angle)].click()
    else return
    e.preventDefault()
  })
  window.addEventListener('resize',()=>{resize();wake()})
  document.addEventListener('visibilitychange',()=>{last=0;wake()})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();body.classList.add('failed');body.classList.remove('ready')})
  canvas.addEventListener('webglcontextrestored',()=>{portals.invalidate();body.classList.remove('failed');body.classList.add('ready');wake()})
  resize();sync();render(state);body.classList.add('ready');wake()
  const direct=routes.indexOf(location.hash.slice(1))
  if(direct>=0){
    state.zoom=dest=1;state.angle=goal=-direct*quarter
    sync();render(state)
    if(history.state?.project!==direct)history.replaceState(null,'',location.href.split('#')[0])
    leave(anchors[direct],history.state?.project===direct)
  }
  if(location.hash==='#studio')window.studio={state,identify,focus,render,portals,prepare}
}
