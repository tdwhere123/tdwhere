import puppeteer from 'puppeteer-core'
import {build} from 'esbuild'
import {writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
const dir=process.env.LIB||'/workspace/scratch/rooms'
const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage()
 const {outputFiles}=await build({entryPoints:['../../../src/atelier/former/sites/pond/pondPainter.ts'],bundle:true,format:'iife',globalName:'Pond',write:false})
 await page.addScriptTag({content:outputFiles[0].text})
 const home=readFileSync('../../../src/assets/ground/home-painted-2560.webp').toString('base64')
 const sheets=await page.evaluate(async home=>{
  const canvas=document.createElement('canvas')
  canvas.width=1050;canvas.height=900
  const ctx=canvas.getContext('2d')
  const photo=new Image()
  photo.src='data:image/webp;base64,'+home
  await photo.decode()
  ctx.drawImage(photo,525,600,525,300)
  const data=[]
  for(let i=0;i<5;i++){
   const c=Pond.paintRecipe('pond',1600,940,i)
   ctx.drawImage(c,(i%2)*525,Math.floor(i/2)*300,525,300)
   data.push(c.toDataURL())
  }
  return [...data,canvas.toDataURL()]
 },home)
 sheets.forEach((url,i)=>writeFileSync(join(dir,'pond'+i+'.png'),Buffer.from(url.split(',')[1],'base64')))
}finally{await browser.close()}
