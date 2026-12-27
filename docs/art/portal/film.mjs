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
 await tab.setViewport({width:768,height:480})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 const {duration}=await import('./transition.js')
 const {execFileSync}=await import('node:child_process')
 const {writeFileSync,mkdirSync}=await import('node:fs')
 const dir=process.env.FRAMES||'/workspace/scratch/portal/film'
 mkdirSync(dir,{recursive:true})
 let seq=0
 const fps=20
 for(const [i,length] of duration.entries()){
   await tab.evaluate(i=>{
     const {state,render}=studio
     Object.assign(state,{zoom:1,angle:-i*Math.PI/2,flight:null,phase:0})
     render(state)
   },i)
   const count=Math.round(length*fps)
   for(let j=0;j<=count;j++){
     const t=j/count
     const img=await tab.evaluate(({i,t,length})=>{
       const {state,render}=studio
       state.flight={index:i,t}
       state.phase=t*length
       render(state)
       return document.querySelector('canvas').toDataURL('image/jpeg',.975)
     },{i,t,length})
     const bytes=Buffer.from(img.split(',')[1],'base64')
     for(let k=0;k<(j===count?7:j===0?5:1);k++)writeFileSync(dir+'/'+String(seq++).padStart(4,'0')+'.jpg',bytes)
     if(j%10===0||j===count)console.log(i,j,seq,new Date().toISOString())
   }
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',dir+'/%04d.jpg','-frames:v',String(seq),'-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',folder+'/Passage.mp4'])
}finally{await browser.close();server.close()}
