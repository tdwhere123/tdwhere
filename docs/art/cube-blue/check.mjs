import puppeteer from 'puppeteer-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const folder=process.env.OUT||'/workspace/Blue'
const file=readFileSync(folder+'/Cube.html')
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/'?file:'')})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
 const tab=await browser.newPage()
 tab.setDefaultTimeout(90000)
 const issues=[]
 tab.on('pageerror',e=>{console.log(e.message.slice(0,1000));issues.push(e.message)})
 tab.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1400));issues.push(m.text())}})
 await tab.setViewport(process.env.FILM?{width:720,height:540}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:1080,height:780})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:90000})
 await tab.waitForFunction(()=>window.studio,{timeout:90000})
 if(process.env.FILM)await (await import('./film.mjs')).record(tab,folder)
 else if(process.env.UI)await (await import('./interaction.mjs')).exercise(tab,folder)
 else {
 const shots=[[-.6,0,'Overall'],[0,1,'Alaya'],[-Math.PI/4,.81,'Edge'],[-Math.PI/2,1,'Exodus'],[-.42,1,'Alaya-angle'],[-.6,0,'Pale'],[-.6,0,'Petals'],[0,0,'BlueLight'],[-Math.PI/2,0,'SeaFront'],[0,1,'Day']]
 for(const [a,z,key] of shots){
  await tab.evaluate(([a,z,key])=>{
    if(key==='Pale'||key==='Petals')document.querySelector('#tone').click()
    if(key==='Petals')studio.shoot('layout',12.18)
    if(key==='BlueLight')studio.shoot('layout',8.4)
    if(key==='Day')document.querySelector('#hour').click()
    studio.rooms.inspect(a,z,0)
  },[a,z,key])
  await tab.screenshot({path:folder+'/Cube-'+key+'.png'})
  console.log(key)
 }
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
}finally{await browser.close();server.close()}
