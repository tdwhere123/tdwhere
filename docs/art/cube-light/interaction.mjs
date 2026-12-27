import assert from 'node:assert/strict'

export async function exercise(tab,folder){
 await tab.evaluate(()=>document.body.classList.remove('clean'))
 async function shot(key){
   const overflow=await tab.evaluate(()=>[...document.querySelectorAll('header button, footer button, select')].some(el=>{
     const r=el.getBoundingClientRect()
     return r.width>0&&(r.x<0||r.right>innerWidth+1||r.bottom>innerHeight)
   }))
   assert(!overflow,'control outside viewport')
   await tab.screenshot({path:folder+'/Cube-'+key+'.png'})
 }
 if(!process.env.PHONE){
 const sizes=()=>tab.evaluate(()=>studio.rooms.rooms[0].map.image.width)
 const far=await sizes()
 await shot('Start')
 await tab.click('#pair')
 await tab.waitForSelector('#pair[aria-pressed=true]')
 await shot('Pair')
 const sample=page=>{
   const {cam}=studio.rooms.rooms[page]
   const project=z=>cam.position.clone().set(0,1,z).project(cam).x
   return project(page?-.68:.41)-project(page?-4.4:-1.5)
 }
 const side=await Promise.all([tab.evaluate(sample,0),tab.evaluate(sample,1)])
 for(let i=0;i<2;i++){
   await tab.click('[data-room="'+i+'"]')
   await tab.waitForSelector('[data-room="'+i+'"][aria-pressed=true]')
   const front=await tab.evaluate(sample,i)
   console.log({i,front,side:side[i]})
   assert(Math.abs(side[i]-front)>.10,'missing differential parallax')
   if(i===0){
     const near=await sizes()
     console.log({far,near})
     assert(near>far*2)

     await tab.click('#seat');await tab.click('#hour')
     await tab.waitForFunction(()=>studio.rooms.rooms[0].scene.getObjectByName('chinese_armchair').visible)
     await shot('Wood')
   }
 }
 const patch=()=>tab.evaluate(()=>{
    const canvas=document.getElementById('rooms')
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.drawImage(canvas,457,213,180,100,0,0,180,100)
    return Array.from(ctx.getImageData(0,0,180,100).data)
 })
 const a=await patch()
 await tab.click('#motion')
 await tab.waitForFunction(()=>studio.rooms.rooms[1].scene.getObjectByName('Moving pond').material.uniforms.time.value>.36,{timeout:90000})
 await tab.click('#motion')
 const b=await patch()
 const delta=a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0)/a.length
 console.log('Window mean absolute channel change at rest',delta)
 assert(delta>1)
 await tab.select('#art','朱家尖')
 await tab.waitForFunction(()=>studio.rooms.rooms[1].scene.getObjectByName('Moving pond').material.uniforms.horizon.value.x>.7)
 await shot('Sea')
 await tab.mouse.move(590,345)
 await tab.mouse.down()
 await tab.mouse.move(735,320,{steps:3})
 await tab.mouse.up()
 await tab.waitForFunction(()=>document.querySelector('#school').hidden===false)
 await tab.keyboard.press('Escape')
 await tab.waitForSelector('[data-shot=layout][aria-pressed=true]')
 await tab.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1})
 await tab.waitForFunction(()=>window.studio,{timeout:90000})
 await tab.evaluate(()=>document.body.classList.remove('clean'))
 }
 await shot('Mobile')
 await tab.tap('#pair')
 await tab.waitForSelector('#pair[aria-pressed=true]')
 await shot('Portrait')
 await tab.tap('#prev')
 await tab.waitForSelector('[data-room="0"][aria-pressed=true]')
 await tab.tap('#pair')
 await tab.waitForSelector('#pair[aria-pressed=true]')
 await tab.tap('#next')
 await tab.waitForSelector('[data-room="1"][aria-pressed=true]')
 await shot('PhoneTrain')
}
