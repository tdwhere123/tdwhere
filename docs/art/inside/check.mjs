import puppeteer from 'puppeteer-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const folder=process.env.OUT||'/workspace/Inside'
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
 await tab.setViewport(process.env.FILM?{width:640,height:400}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:840,height:540})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 await tab.evaluate(()=>{document.body.classList.add('entering')})
 for(const i of [3,0,1,2]){
   await tab.evaluate(i=>{
     const {state,render}=studio
     Object.assign(state,{zoom:1,angle:-i*Math.PI/2,phase:0,flight:{index:i,t:.96}})
     render(state)
     window.sheet=studio.prepare(i)
   },i)
   await tab.waitForFunction(()=>sheet.ready(),{timeout:45000})
   for(const p of [.51,1]){
     await tab.evaluate(p=>sheet.show(p),p)
     await tab.evaluate(()=>sheet.frame.contentDocument.fonts.ready)
     await tab.screenshot({path:folder+'/page-'+i+'-'+p+'.jpg',quality:93})
     console.log(i,p,await tab.evaluate(()=>sheet.frame.contentDocument.querySelector('h1').textContent))
   }
   await tab.evaluate(()=>sheet.remove())
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
}finally{await browser.close();server.close()}
