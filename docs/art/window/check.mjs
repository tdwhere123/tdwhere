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
 await tab.setViewport(process.env.FILM?{width:720,height:540}:process.env.PHONE?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:1080,height:780})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 const phone=!!process.env.PHONE
 const snap=async k=>{
   await tab.evaluate(()=>document.fonts.ready)
   await tab.screenshot({path:folder+'/'+(phone?'Phone-':'')+k+'.png'})
   console.log(k,await tab.evaluate(()=>[studio.state.zoom,studio.state.angle,document.querySelector('#title span').textContent]))
 }
 const done=async (z,i)=>tab.waitForFunction((z,i)=>studio.state.zoom===z&&(i===null||((Math.round(-studio.state.angle/(Math.PI/2))%4)+4)%4===i),{},z,i)
 await snap('Home')
 if(process.env.SIGN){await tab.keyboard.press("ArrowRight");await tab.keyboard.press("ArrowRight");await tab.click("#title");await done(1,2);await snap("SENTINEL")}else{
 const coords=await tab.evaluate(()=>{
   const res={}
   for(let y=.34;y<.81;y+=.027)for(let x=.19;x<.86;x+=.03){
     const k=studio.identify(x*innerWidth,y*innerHeight)
     if(k==='water'||res[k])continue
     res[k]=[Math.round(x*innerWidth),Math.round(y*innerHeight)]
   }
   return res
 })
 console.log(coords)
 const click=async p=>phone?tab.tap(p):tab.click(p)
 const touch=async pos=>phone?tab.touchscreen.tap(...pos):tab.mouse.click(...pos)
 if(coords.flowers){
    await touch(coords.flowers)
    await tab.waitForFunction(()=>studio.state.bloom===12.2)
    await snap('Petals')
 }
 await touch(coords[1])
 await done(1,1);await snap('Exodus')
 await click('#back');await done(0,null)
 if(!phone){
   await tab.mouse.move(525,376);await tab.mouse.down()
   await tab.mouse.move(245,383);await tab.mouse.up()
   await done(0,2);await snap('Turn')
   await tab.mouse.wheel({deltaY:620});await done(1,2)
   await snap('SENTINEL')
   await tab.keyboard.press('ArrowRight');await done(1,3);await snap('Workshop')
 }
 if(!phone)await tab.keyboard.press('ArrowRight')
 else{await tab.keyboard.press('ArrowLeft');await done(0,0);await click('#title')}
 await done(1,0);await snap('Alaya')
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
}finally{await browser.close();server.close()}
