import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
export async function record(tab,folder){
 const frames=process.env.FRAMES||'/workspace/scratch/cube/frames'
 mkdirSync(frames,{recursive:true})
 const fps=18
 const width=800,height=640
 await tab.setViewport({width,height})
 const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
 const lerp=(a,b,f)=>a+(b-a)*f
 for(let i=0;i<8*fps;i++){
   const t=i/fps
   const v=ease((t-.44)/2.43),w=ease((t-3.32)/2.73)
   const a=lerp(0,-Math.PI/4,v+w)-.29*ease((t-6.38)/1.7)
   const z=1-.18*(v-w)
   const img=await tab.evaluate(({a,z,t})=>{
     studio.rooms.inspect(a,z,t)
     return document.getElementById('rooms').toDataURL('image/jpeg',.95)
   },{a,z,t})
   writeFileSync(frames+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(img.split(',')[1],'base64'))
   if(i%fps===0)console.log('second',i/fps,new Date().toISOString())
 }
 execFileSync('ffmpeg',['-y','-v','error','-framerate',String(fps),'-i',frames+'/%04d.jpg','-frames:v',String(fps*8),'-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',folder+'/Cube-turn.mp4'])
}
