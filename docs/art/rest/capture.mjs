import puppeteer from 'puppeteer-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const folder=process.env.OUT||'/workspace/Rest'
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
 const movie=process.argv.includes('--film')
 const checking=process.argv.includes('--check')
 const phone={width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:checking?.75:2}
 await tab.setViewport(checking?phone:{width:1152,height:800,deviceScaleFactor:movie?.625:1})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 if(checking){
   const {default:assert}=await import('node:assert/strict')
   const kinds=await tab.evaluate(()=>[[290,427],[294,544],[136,356],[110,522],[274,506]].map(([x,y])=>studio.identify(x,y)))
   assert.deepEqual(kinds,['flowers','water',0,'about','water'])
   for(const bloom of [12.2,8.4]){
     await tab.touchscreen.tap(290,427)
     await tab.waitForFunction(t=>studio.state.bloom===t,{},bloom)
   }
   console.log('Phone hit areas and reduced motion flower toggle OK')
 }else if(movie)await record(tab)
 else await capture(tab,phone)
 if(issues.length)throw Error(issues[0].slice(0,220))
}finally{await browser.close();server.close()}

async function capture(tab,phone){
 const save=(await import('node:fs')).writeFileSync
 await tab.evaluate(()=>document.fonts.ready)
 for(const [name,bloom,phase] of [['Home',8.4,0],['Falling',11.22,2.82],['Bare',15,6.6],['Phone',8.4,0]]){
   if(name==='Phone')await tab.setViewport(phone)
   const data=await tab.evaluate(({bloom,phase})=>{
     const {state,render}=studio
     Object.assign(state,{bloom,phase})
     render(state)
     return document.querySelector('canvas').toDataURL('image/webp',.93)
   },{bloom,phase})
   if(name==='Home'||name==='Phone')save(folder+'/'+name+'.webp',Buffer.from(data.split(',')[1],'base64'))
   await tab.screenshot({path:folder+'/'+name+'.png'})
   console.log(name)
   if(process.env.FAST)break
 }
}
async function record(tab){
 const {execFileSync}=await import('node:child_process')
 const {writeFileSync,mkdirSync}=await import('node:fs')
 const dir=process.env.FRAMES||'/workspace/scratch/rest/film'
 mkdirSync(dir,{recursive:true})
 const fps=15,count=fps*6
 for(let j=0;j<count;j++){
   const img=await tab.evaluate(({j,t})=>{
     const {state,render,portals}=studio
     if(j===4)portals.ripple(innerWidth*.58,innerHeight*.8)
     Object.assign(state,{bloom:t<.7?8.4:8.4+t,phase:t})
     render(state)
     return document.querySelector('canvas').toDataURL('image/jpeg',.977)
   },{j,t:j/fps})
   writeFileSync(dir+'/'+String(j).padStart(4,'0')+'.jpg',Buffer.from(img.split(',')[1],'base64'))
   if(j%10===0)console.log(j,new Date().toISOString())
 }
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',dir+'/%04d.jpg','-frames:v',String(count),'-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',folder+'/Rest.mp4'])
}
