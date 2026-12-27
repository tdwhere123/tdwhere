import puppeteer from 'puppeteer-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const folder=process.env.OUT||'/workspace/Quiet'
const file=readFileSync(process.env.FILE||folder+'/Home.html')
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/'?file:'')})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
 const tab=await browser.newPage()
 tab.setDefaultTimeout(180000)
 const issues=[]
 tab.on('pageerror',e=>{console.log(e.message.slice(0,1000));issues.push(e.message)})
 tab.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1400));issues.push(m.text())}})
 await tab.setViewport(process.env.FILM?{width:720,height:540}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:680,height:558})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
 // Test handoff and history, with the destination stubbed so that CI never visits another site.
 await tab.setRequestInterception(true)
 tab.on('request',r=>{
   if(r.url().startsWith('https://'))return r.respond({contentType:'text/html',body:'<!doctype html><title>destination</title>'})
   return r.continue()
 })
 async function visit(x,y,urlEnd){
   await tab.mouse.click(x,y)
   // Saving the camera with replaceState also emits an in-document navigation.
   await tab.waitForFunction(()=>document.title==='destination',{timeout:40000})
   console.log(tab.url())
   assert(tab.url().endsWith(urlEnd),'destination')
   await tab.goBack({waitUntil:'domcontentloaded'})
   await tab.waitForFunction(()=>window.studio&&!document.body.classList.contains('leaving'))
 }
 if(!process.env.ROUTES){
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}])
 await tab.waitForFunction(()=>studio.state.phase>.12)
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.mouse.wheel({deltaY:260})
 await tab.waitForFunction(()=>studio.state.zoom>.4)
 await tab.screenshot({path:folder+'/Approach.png'})
 }
 await tab.click('#title')
 await tab.waitForFunction(()=>studio.state.zoom===1)
 await visit(340,280,'/tdwhere/alaya')
 assert(await tab.evaluate(()=>studio.state.zoom===1&&document.title.startsWith('Alaya')),'history')
 await tab.keyboard.press('Escape')
 await tab.waitForFunction(()=>studio.state.zoom===0)
 for(const name of ['notes','about']){
   const p=await tab.evaluate(name=>{
     for(let y=300;y<430;y+=7)for(let x=160;x<530;x+=7)if(studio.identify(x,y)===name)return [x,y]
   },name)
   assert(p,'hit region '+name)
   await visit(...p,name==='notes'?'/tdwhere/blog':'/tdwhere/about')
 }
 if(issues.length)throw Error(issues[0].slice(0,260))
 console.log('OK')
}finally{await browser.close();server.close()}
