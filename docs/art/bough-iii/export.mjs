import {build} from 'esbuild'
import puppeteer from 'puppeteer-core'
import {fileURLToPath} from 'node:url'
import {writeFileSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const js=await build({stdin:{contents:`
import {makeBough} from './model.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer,LoopOnce,Box3} from 'three'
window.create=async()=>{
 const {root,clip}=await makeBough()
 root.userData={textures:"Dead Tree Trunk 02, Jenelle van Heerden and Rico Cilliers, Dry Branches Medium 01, Rico Cilliers, Bark Brown 02, Rob Tuytel, Pachira Aquatica 01 by Rob Tuytel and Rico Cilliers, Periwinkle Plant by Amal Kumar / Poly Haven (CC0)",durationSeconds:clip.duration}
 const mixer=new AnimationMixer(root)
 mixer.clipAction(clip).play()
 mixer.setTime(8.4)
 const bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations:[clip],trs:true})
 const {scene,animations}=await new GLTFLoader().parseAsync(bytes,'')
 const player=new AnimationMixer(scene),action=player.clipAction(animations[0])
 action.setLoop(LoopOnce);action.clampWhenFinished=true;action.play()
 const p=scene.getObjectByName('Petal_5_0')
 const poses=[]
 for(const t of [0,8.4,11.75,16]){
   player.setTime(t);scene.updateMatrixWorld(true)
   const box=new Box3().setFromObject(scene,true)
   poses.push({time:t,fold:p.morphTargetInfluences[0],scale:p.scale.x,y:p.matrixWorld.elements[13],bounds:[box.min.toArray(),box.max.toArray()]})
 }
 if(poses[0].fold<.99||poses[1].fold>.01||poses[3].scale>.002||poses[3].y>-.17)throw Error('Clip validation failed')
 let data=''
 const b=new Uint8Array(bytes)
 for(let i=0;i<b.length;i+=24576)data+=btoa(String.fromCharCode(...b.subarray(i,i+24576)))
 return {stats:{tracks:animations[0].tracks.length,seconds:animations[0].duration,poses},data}
}`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false,loader:{'.jpg':'dataurl','.bin':'binary'}})
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const p=await browser.newPage()
 p.on('console',m=>console.log(m.text().slice(0,180)))
 await p.addScriptTag({content:js.outputFiles[0].text})
 const {stats,data}=await p.evaluate(()=>window.create())
 console.log(JSON.stringify(stats,null,2))
 writeFileSync(process.argv[2]||'bough-iii.glb',Buffer.from(data,'base64'))
}finally{await browser.close()}
