import assert from 'node:assert/strict'

export async function exercise(tab,folder){
 const phone=!!process.env.PHONE
 await tab.evaluate(()=>document.body.classList.remove('clean'))
 const press=async selector=>{
   await tab.click(selector)
   await tab.waitForSelector(selector+'[aria-pressed=true]')
 }
 const capture=async key=>{
   const fits=await tab.evaluate(()=>[...document.querySelectorAll('header button,footer button,select')].every(b=>{
     const r=b.getBoundingClientRect()
     return r.width===0||(r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)
   })&&[...document.querySelectorAll('[data-room]')].every(b=>b.offsetWidth>0))
   assert(fits,'room controls outside viewport')
   await tab.screenshot({path:folder+'/Cube-'+key+'.png'})
 }
 await capture(phone?'Mobile':'Start')
 const parallax=i=>tab.evaluate(i=>{
    const {cam}=studio.rooms.rooms[i]
    const x=z=>cam.position.clone().set(0,1,z).project(cam).x
    return x(.26)-x(-.88)
 },i)
 const initial=await Promise.all([parallax(2),parallax(3)])
 for(const i of [2,3]){
   await press('[data-room="'+i+'"]')
   const delta=Math.abs(initial[i-2]-await parallax(i))
   console.log('relative parallax',i,delta)
   assert(delta>.10)
   if(phone){await capture(i===2?'PhoneReview':'PhoneAtelier');continue}
   const diff=await tab.evaluate(i=>{
     const angle=-Math.PI*i/2
     const patch=t=>{
       studio.rooms.inspect(angle,1,t)
       const c=document.createElement('canvas')
       c.width=190;c.height=116
       const ctx=c.getContext('2d')
       ctx.drawImage(document.querySelector('#rooms'),i===2?410:442,289,c.width,c.height,0,0,c.width,c.height)
       return ctx.getImageData(0,0,c.width,c.height).data
     }
     const a=patch(0),b=patch(.9)
     return a.reduce((sum,v,k)=>sum+(Math.abs(b[k]-v)>8?1:0),0)
   },i)
   console.log('changed channels',i,diff)
   assert(diff>200)
 }
 await tab.click('#pair')
 await tab.waitForFunction(()=>document.querySelector('#pair').getAttribute('aria-pressed')==='true'&&document.querySelector('#landscape').hidden)
 await tab.click('#pair')
 await tab.waitForFunction(()=>!document.querySelector('#landscape').hidden)
 await capture(phone?'MobileFront':'PairFront')
 await tab.keyboard.press('Escape')
 await tab.waitForSelector('body:not(.closeup)')
 await capture(phone?'MobileLayout':'Layout')
}
