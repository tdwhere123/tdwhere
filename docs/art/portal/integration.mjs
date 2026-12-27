import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const folder=process.env.OUT||'/workspace/Portal'
const server=spawn('python3',[folder+'/Site/preview.py','0'],{stdio:['ignore','pipe','ignore']})
const url=String((await once(server.stdout,'data'))[0]).trim()
const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
 const tab=await browser.newPage()
 tab.setDefaultTimeout(180000)
 const issues=[]
 tab.on('pageerror',e=>{console.error(e.message.slice(0,300));issues.push(e.message)})
 await tab.setViewport({width:512,height:336})
 await tab.setRequestInterception(true)
 tab.on('request',r=>r.url().startsWith('https:')?r.respond({status:204,body:''}):r.continue())
 await tab.evaluateOnNewDocument(()=>{
   new MutationObserver((_,o)=>{
     const img=document.querySelector('#passage-arrival')
     if(img){window.hadImage=img.src.startsWith('data:image/jpeg');o.disconnect()}
   }).observe(document,{childList:true,subtree:true})
 })
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio')
 await tab.waitForFunction(()=>window.studio)
 await tab.click('#title')
 await tab.waitForFunction(()=>studio.state.zoom===1)
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}])
 await tab.waitForFunction(()=>studio.state.phase>.03)
 await tab.mouse.click(256,168)
 await tab.waitForFunction(()=>studio.state.flight?.t>0)
 // For route tests only, tick the remaining flight faster on software GL.
 await tab.evaluate(()=>{
   const raf=requestAnimationFrame
   let step=0
   window.requestAnimationFrame=callback=>raf(now=>callback(now+(step+=250)))
 })
 for(const [name,selector] of [['alaya','.a-alaya'],['sentinel','.a-sentinel'],['do-it','.a-doit']]){
   if(name!=='alaya'){
     await tab.evaluate(name=>{
       const image=document.createElement('canvas').toDataURL('image/jpeg')
       sessionStorage.setItem('tdwhere:passage',JSON.stringify({image,path:'/tdwhere/'+name,at:Date.now()}))
     },name)
     await tab.goto(url+'tdwhere/'+name,{waitUntil:'domcontentloaded'})
   }
   await tab.waitForSelector('#content '+selector+' h1')
   await tab.waitForFunction(()=>!document.querySelector('#passage-arrival'))
   assert.equal(await tab.evaluate(()=>window.hadImage),true,'missing arrival on '+name)
   assert.equal(await tab.evaluate(()=>sessionStorage.getItem('tdwhere:passage')),null)
   assert.equal(tab.url(),url+'tdwhere/'+name)
   console.log(name,await tab.title(),'page ready')
 }
 assert.equal(issues.length,0)
}finally{await browser.close();server.kill()}
