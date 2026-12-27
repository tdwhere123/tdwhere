import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
export async function record(tab,folder){
 const frames=process.env.FRAMES||'/workspace/scratch/cube/film2'
 mkdirSync(frames,{recursive:true})
 const fps=16
 const width=752,height=584
 await tab.setViewport({width,height})
 await tab.waitForFunction(w=>document.getElementById("rooms").width===w,{},width)
 await tab.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
 const lerp=(a,b,f)=>a+(b-a)*f
 for(let i=0;i<(process.env.INTRO?21:6*fps);i++){
   const t=i/fps
   const v=ease((t-.31)/1.39),w=ease((t-2.31)/2.84)
   const a=lerp(-.60,0,v)-Math.PI/2*w
   const z=v-.205*Math.sin(w*Math.PI)
   const img=await tab.evaluate(({a,z,t})=>{
     studio.rooms.inspect(a,z,t)
     const canvas=document.getElementById('rooms')
     const branch=document.querySelector('#stage canvas')
     if(!+branch.style.opacity)return canvas.toDataURL('image/jpeg',.95)
     const output=document.createElement('canvas')
     output.width=canvas.width;output.height=canvas.height
     const ctx=output.getContext('2d')
     ctx.drawImage(canvas,0,0)
     ctx.globalAlpha=+branch.style.opacity
     ctx.filter=getComputedStyle(branch).filter
     ctx.drawImage(branch,0,0)
     return output.toDataURL('image/jpeg',.95)
   },{a,z,t})
   writeFileSync(frames+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(img.split(',')[1],'base64'))
   if(i%fps===0)console.log('second',i/fps,new Date().toISOString())
 }
 if(process.env.INTRO)return
 execFileSync('ffmpeg',['-y','-v','error','-framerate',String(fps),'-i',frames+'/%04d.jpg','-frames:v',String(fps*6),'-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',folder+'/Cube-turn.mp4'])
}
