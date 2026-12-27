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
 await tab.setViewport(process.env.FILM?{width:640,height:400}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:840,height:540})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 const indices=(process.env.ROOMS||'0,1,2,3').split(',').map(Number)
 const times=(process.env.TIMES||'0,.33,.56,.78,1').split(',').map(Number)
 const save=(await import('node:fs')).writeFileSync
 for(const i of indices){
   const name=['Alaya','Exodus','SENTINEL','do-it'][i]
   await tab.evaluate(i=>{
     const {state,render}=studio
     Object.assign(state,{zoom:1,angle:-i*Math.PI/2,flight:null,phase:0})
     render(state)
   },i)
   for(const t of times){
     const img=await tab.evaluate(({i,t})=>{
       const {state,render}=studio
       state.flight={index:i,t}
       state.phase=t*2.35
       render(state)
       return document.querySelector('canvas').toDataURL('image/jpeg',.965)
     },{i,t})
     const file=folder+'/'+(process.env.PHONE?'Phone-':'')+name+'-'+Math.round(t*100)+'.jpg'
     save(file,Buffer.from(img.split(',')[1],'base64'))
     console.log(name,t)
   }
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
}finally{await browser.close();server.close()}
