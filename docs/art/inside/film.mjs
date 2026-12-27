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
 await tab.setViewport({width:1152,height:720,deviceScaleFactor:.625})
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(url+'#studio',{timeout:180000})
 await tab.waitForFunction(()=>window.studio,{timeout:180000})
 const {duration,overlap,revealTime}=await import('./transition.js')
 const {execFileSync}=await import('node:child_process')
 const {writeFileSync,mkdirSync}=await import('node:fs')
 const dir=process.env.FRAMES||'/workspace/scratch/inside/film'
 mkdirSync(dir,{recursive:true})
 let seq=0
 const fps=18
 const endings=!!process.env.ENDINGS
 for(const [i,length] of duration.entries()){
   const count=Math.ceil((length-overlap+revealTime)*fps)
   if(endings&&i===1){seq+=count+18;continue}
   await tab.evaluate(i=>{
     document.body.classList.add('entering')
     window.sheet?.remove()
     const {state,render}=studio
     Object.assign(state,{zoom:1,angle:-i*Math.PI/2,flight:null,phase:0})
     render(state)
   },i)
   for(let j=0;j<=count;j++){
     const t=Math.min(1,j/(length*fps))
     const reveal=Math.min(1,Math.max(0,(j/fps-length+overlap)/revealTime))
     if(j===Math.round(length*fps*.54)){
       await tab.evaluate(i=>{window.sheet=studio.prepare(i)},i)
       await tab.waitForFunction(()=>sheet.ready())
       await tab.evaluate(()=>sheet.frame.contentDocument.fonts.ready)
     }
     if(endings&&reveal===0){seq+=j===0?5:1;continue}
     const img=await tab.evaluate(({i,t,phase,reveal})=>{
       const {state,render}=studio
       state.flight={index:i,t}
       state.phase=phase
       if(reveal<.89)render(state)
       if(reveal>0){sheet.show(reveal);return null}
       return document.querySelector('canvas').toDataURL('image/jpeg',.962)
     },{i,t,phase:j/fps,reveal})
     const bytes=img?Buffer.from(img.split(',')[1],'base64'):await tab.screenshot({type:'jpeg',quality:96})
     for(let k=0;k<(j===count?14:j===0?5:1);k++)writeFileSync(dir+'/'+String(seq++).padStart(4,'0')+'.jpg',bytes)
     if(j%10===0||j===count)console.log(i,j,seq,new Date().toISOString())
   }
 }
 if(issues.length)throw Error(issues[0].slice(0,220))
 if(!endings)execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',dir+'/%04d.jpg','-frames:v',String(seq),'-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',folder+'/Passage.mp4'])
}finally{await browser.close();server.close()}
