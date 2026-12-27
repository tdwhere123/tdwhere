import {mountPaint} from '../../../src/atelier/paint/engine'
import {paint} from '../../../src/atelier/paint/bus'
import {presetFor} from '../../../src/atelier/paint/presets'
import {POND_PRESET} from 'old-pond-colours'

const sources:string[] = __PAINTINGS__
const pictures=sources.map(url=>{const im=new Image();im.src=url;return im})
const $=(sel:string)=>document.querySelector(sel) as HTMLElement
const surface=$('#brush')
const engine=new Map<string, ReturnType<typeof mountPaint>>()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const names=['黄昏','入夜','拂晓','白昼','雨中','朱家尖']
let at=0, visible=false, ready=false
const channel=()=>at===5?'coast':'pond'
function update(){
 for(const id of ['pond','coast']){
  const active=visible&&channel()===id
  paint(id,{type:'suspend',value:!active})
  $('#'+id).style.visibility=active?'visible':'hidden'
 }
 if(at!==5)paint('pond',{type:'scene',at})
 const still=$("#still") as HTMLImageElement
 if(still.src!==pictures[at].src)still.src=pictures[at].src
 still.alt='车窗外 · '+names[at]
 $('#brush').setAttribute('aria-label',names[at]+'，拖动涂抹颜料')
 document.querySelectorAll('#hours button').forEach((b,i)=>b.setAttribute('aria-pressed',String(at===i)))
 if(visible)$('#help').textContent=ready&&!engine.has(channel())?'当前为静帧，可切换窗景':'在车窗上滑动，推开颜料'
}
function show(on:boolean){
 visible=on
 if(!on)document.body.classList.remove('focus')
 update()
}
function focus(){
 document.body.classList.toggle('focus')
}
function mount(){
 for(const id of ['pond','coast']){
  const sea=id==='coast'
  const canvas=$('#'+id) as HTMLCanvasElement
  try{
   const config=sea?presetFor('landscape'):POND_PRESET
   const run=mountPaint({canvas,channel:id,surface,layers:sea?1:5,
    layer:i=>pictures[sea?5:i],preset:{...config,drift:reduced?0:config.drift},
    prepainted:sea,relief:sea?pictures[6]:undefined,flow:sea && !reduced ? .135 : undefined,
    onReady:()=>{canvas.style.opacity='1';canvas.dataset.ready='yes'},
    onLost:()=>{canvas.style.opacity='0';engine.delete(id);update()}
   })
   engine.set(id,run)
  }catch(error){console.warn(id,String(error));canvas.style.opacity='0'}
 }
 ready=true
 update()
}
let previous:PointerEvent|null=null
surface.addEventListener('pointerdown',e=>{
 previous=e;surface.setPointerCapture(e.pointerId)
 if(e.pointerType!=='touch')paint(channel(),{type:'pulse',x:e.clientX,y:e.clientY,amount:.48})
})
surface.addEventListener('pointermove',e=>{
 if(previous&&e.pointerId===previous.pointerId){
  paint(channel(),{type:'drag',x0:previous.clientX,y0:previous.clientY,x1:e.clientX,y1:e.clientY})
  previous=e
 }
})
surface.addEventListener('lostpointercapture',()=>{previous=null})
document.querySelectorAll('#hours button').forEach((b,i)=>b.addEventListener('click',()=>{at=i;update()}))
$('#exit').onclick=()=>{document.body.classList.remove('focus');$('#zoom').focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('focus')})
document.addEventListener('DOMContentLoaded',()=>{
 Promise.all(pictures.map(im=>im.decode())).then(()=>requestAnimationFrame(mount),()=>{ready=true;update()})
},{once:true})
export {show,focus}
