import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
export async function record(tab,folder){
 const dir=process.env.FRAMES||'/workspace/scratch/blue/frames'
 mkdirSync(dir,{recursive:true})
 const fps=16,count=80
 const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
 for(let i=0;i<count;i++){
   const t=i/fps
   // One continuous movement. Show both pools of light on the knot before approaching the rooms.
   const a=-.60+.6*ease(t/.95)-Math.PI*.5*ease((t-1.02)/1.78)+.25*Math.PI*ease((t-3.03)/1.55)
   const z=.81*ease((t-3.06)/1.6)
   const img=await tab.evaluate(({a,z,t})=>{
     studio.rooms.inspect(a,z,t)
     return document.querySelector('#rooms').toDataURL('image/jpeg',.96)
   },{a,z,t})
   writeFileSync(dir+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(img.split(',')[1],'base64'))
   if(i%fps===0)console.log('second',i/fps)
 }
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',dir+'/%04d.jpg','-frames:v',String(count),'-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',folder+'/Blue.mp4'])
}
