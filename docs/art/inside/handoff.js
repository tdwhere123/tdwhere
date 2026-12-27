// The actual project mounts below the moving camera. Both remain alive
// until the reveal has covered the viewport. Scrubbing back uses the same clock.
export const routes=['alaya','exodus','sentinel','do-it']
const clamp=v=>Math.max(0,Math.min(1,v))
const ease=v=>{const t=clamp(v);return t*t*(3-2*t)}
export function prepare(i){
 const frame=document.createElement('iframe')
 frame.id='reader'
 frame.title=['Alaya','Exodus','SENTINEL','do-it'][i]
 frame.inert=true
 frame.srcdoc=PROJECT_DOCUMENT.replace('data-project="PROJECT_ROUTE"','data-project="/'+routes[i]+'"')
 document.body.appendChild(frame)
 function ready(){return !!frame.contentDocument?.querySelector('#content h1')}
 function show(t,keepView=true){
   if(!ready())return
   const doc=frame.contentDocument
   if(keepView&&t>.28 && (i===0||i===3) && !doc.documentElement.style.getPropertyValue("--last-view")){
     const view=document.querySelector("#rooms").toDataURL("image/jpeg",.93)
     doc.documentElement.style.setProperty("--last-view","url("+view+")")
   }
   const s=ease(t)
   if(t>=1){
     frame.style.cssText='visibility:visible;pointer-events:auto;opacity:1'
     frame.inert=false
   }else{
     frame.inert=true
     frame.style.visibility=t>0?'visible':'hidden'
     frame.style.opacity=String(ease(t*2.9))
     // A reflection spreading out, the sea lifting, a phosphor trace
     // opening vertically, and the workshop window's oblique light.
     const end=158*s-3
     const stops='#000 '+(end-52)+'%, transparent '+end+'%'
     frame.style.maskImage=[
       'radial-gradient(ellipse farthest-corner at 49% 62%, '+stops+')',
       'linear-gradient(2deg, '+stops+')',
       'linear-gradient(0deg, transparent '+(50-68*s)+'%, #000 '+(50-52*s)+'%, #000 '+(50+52*s)+'%, transparent '+(50+68*s)+'%)',
       'linear-gradient(110deg, '+stops+')'
     ][i]
   }
   const hero=doc.querySelector('#content > div > :first-child, .exodus')
   const targets=hero?.querySelectorAll('h1,h2,p,.a-hero-links,.copy>a')||[]
   targets.forEach((el,k)=>{
     const p=ease((t-.14-Math.min(4,k)*.052)/.57)
     el.style.opacity=t>=1?'':String(p)
     el.style.translate=t>=1?'':'0 '+(1-p)*(el.tagName==='H1'?26:14)+'px'
   })
   doc.querySelector('.homecoming').style.opacity=String(ease((t-.63)/.37))
 }
 return {frame,ready,show,remove:()=>frame.remove()}
}
