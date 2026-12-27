import puppeteer from 'puppeteer-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const folder=process.env.OUT||'/workspace/Portal'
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
 await tab.setViewport(process.env.FILM?{width:720,height:540}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:492,height:344})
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
   await tab.waitForFunction(()=>document.title==='destination',{timeout:180000})
   console.log(tab.url())
   assert(tab.url().endsWith(urlEnd),'destination')
   await tab.goBack({waitUntil:'domcontentloaded'})
   await tab.waitForFunction(()=>window.studio&&!document.body.matches(".leaving,.entering"))
 }
 const motion=value=>tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value}])
 await tab.click('#title')
 await tab.waitForFunction(()=>studio.state.zoom===1)
 assert(await tab.evaluate(()=>studio.identify(innerWidth/2,innerHeight/2)===0),'opening')
 await motion('no-preference')
 await tab.waitForFunction(()=>studio.state.phase>.05)
 await tab.click('#title')
 await tab.waitForFunction(()=>studio.state.flight?.t>.16)
 assert(await tab.evaluate(()=>document.body.matches('.entering')&&studio.state.flight.index===0),'entry')
 await tab.keyboard.press('Escape')
 await tab.waitForFunction(()=>!document.body.matches('.entering')&&!studio.state.flight)
 assert(await tab.evaluate(()=>studio.state.zoom===1 && studio.identify(innerWidth/2,innerHeight/2)===0),'return')
 console.log('escape restored opening')
 await visit(246,172,'/tdwhere/alaya')
 assert(await tab.evaluate(()=>studio.state.zoom===1&&document.title.startsWith('Alaya')),'history')
 await motion('reduce')
 await tab.keyboard.press('ArrowRight')
 await tab.waitForFunction(()=>document.title.startsWith('Exodus'))
 await visit(246,172,'/tdwhere123/Exodus')
 await tab.keyboard.press('Escape')
 await tab.waitForFunction(()=>studio.state.zoom===0)
 console.log('history + reduced motion OK')
 if(issues.length)throw Error(issues[0].slice(0,260))
}finally{await browser.close();server.close()}
