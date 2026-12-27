import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import puppeteer from 'puppeteer-core'

const base=resolve(process.env.BASE||'/workspace')
const out=resolve(process.env.OUT||join(base,'Tide'))
const load=(path,key)=>'data:image/png;base64,'+readFileSync(join(path,key+'.png')).toString('base64')
const names=['Alaya-day','Alaya-dusk','Alaya-school-day','Alaya-school-dusk','Exodus','exodus-detail']
const frames=names.map((k,i)=>[load(base,k),load(out,i===4?'Exodus-fjord':k)])
const lib=resolve(process.env.LIB||'/workspace/scratch/rooms')
const ground=resolve('../../../src/assets/ground')
const webp=path=>'data:image/webp;base64,'+readFileSync(path).toString('base64')
const works=[4,1,2,3,0].map(i=>webp(join(lib,'pond'+i+'.webp')))
works.push(webp(join(ground,'home-painted-2560.webp')),webp(join(ground,'home-relief.webp')))
const pond=readFileSync('../../../src/atelier/former/sites/pond/PondStageArt.tsx','utf8')
const preset=pond.slice(pond.indexOf('const POND_PRESET'),pond.indexOf('/**'))
const bundle=await build({entryPoints:['live.ts'],format:'iife',globalName:'Passage',bundle:true,minify:true,write:false,
 plugins:[{name:'pond-preset',setup(builder){
  builder.onResolve({filter:/^old-pond-colours$/},()=>({path:'preset',namespace:'pond'}))
  builder.onLoad({filter:/.*/,namespace:'pond'},()=>({contents:'export '+preset,loader:'ts'}))
 }}]})
const js=bundle.outputFiles[0].text.replace('__PAINTINGS__',JSON.stringify(works))
const html=readFileSync(new URL('study.html',import.meta.url),'utf8').replace('__ART__',JSON.stringify(frames))
 .replace('__CAR__',load(lib,'car')).replace('__ENGINE__',()=>js)
writeFileSync(join(out,'Windows.html'),html)
const sheet='<!doctype html><meta charset="utf-8"><style>body{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:0;padding:28px;background:#101616;color:#f3f1e8}img{width:100%;display:block}p{margin:16px 0 0;font:italic 32px Georgia;display:flex;justify-content:space-between;align-items:center}span{font:17px serif;letter-spacing:.15em;color:#bfcbc9}</style>'+
 [3,4].map((i,j)=>'<div><img src="'+frames[i][1]+'"><p>'+['Alaya','Exodus'][j]+'<span>'+['积水的房间','海上的夜车'][j]+'</span></p></div>').join('')
const server=createServer((req,res)=>{if(req.url==='/favicon.ico'){res.writeHead(204).end();return}res.setHeader('Content-type','text/html;charset=utf-8');res.end(req.url==='/sheet'?sheet:html)})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']})
try{
 const tab=await browser.newPage()
 const errors=[]
 tab.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 const url='http://127.0.0.1:'+server.address().port
 const decode=()=>tab.evaluate(()=>Promise.all([...document.images].filter(img=>img.src).map(img=>img.decode())))
 await tab.goto(url+'/sheet')
 await tab.setViewport({width:1856,height:900})
 await decode()
 await tab.screenshot({path:join(out,'Fjord.png'),fullPage:true})
 for(const [width,height] of [[390,844],[1440,940],[844,390],[1024,768]]){
  await tab.setViewport({width,height})
  console.log("Checking",width)
  await tab.goto(url)
  await decode()
  const check=async i=>{
   await decode()
   assert.equal(await tab.evaluate(i=>['#prev','#now'].every((k,j)=>document.querySelector(k).src===sources[i][j]),i),true)
   assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  await tab.waitForSelector('#pond[data-ready]',{timeout:30000})
  await check(4)
  if(width===390||width===1440)await tab.screenshot({path:join(process.env.LIB||'/tmp','study-'+width+'.png'),fullPage:true})
  if(width===1440){
   await tab.$('figure').then(el=>el.screenshot({path:join(out,'Exodus-painted.png')}))
   const b=await tab.$eval('#brush',el=>el.getBoundingClientRect().toJSON())
   await tab.mouse.move(b.x+45,b.y+60)
   await tab.mouse.down()
   await tab.mouse.move(b.x+340,b.y+130,{steps:6})
   await tab.mouse.up()
   await tab.click('#zoom')
   assert.ok(await tab.$eval('body',b=>b.classList.contains('focus')))
   await tab.keyboard.press('Escape')
  }
  await tab.click('#hours button:last-child')
  await tab.$eval('#brush',el=>el.scrollIntoView({block:'center'}))
  await tab.waitForSelector('#coast[data-ready]',{timeout:30000})
  await tab.click('nav button:first-child')
  await check(3)
  await tab.click('#chair button')
  await check(1)
  await tab.click('#light button')
  await check(0)
  await tab.click('#chair button:last-child')
  await check(2)
  await tab.click('nav button:nth-child(2)')
  await check(4)
  await tab.click('#view button:last-child')
  await tab.click('#edition button:nth-child(2)')
  assert.equal(await tab.$eval('input',i=>i.value),'50')
  await tab.$eval('input',node=>node.scrollIntoView({block:'center'}))
  const {x,y,width:w,height:h}=await tab.$eval('input',i=>i.getBoundingClientRect().toJSON())
  await tab.mouse.move(x+w/2,y+h/2)
  await tab.mouse.down()
  await tab.mouse.move(x+w*.78,y+h/2,{steps:5})
  await tab.mouse.up()
  assert.ok(await tab.$eval('input',i=>+i.value>70))
  await tab.click('#shot button:last-child')
  await check(5)
  for(const id of [1,3]){
   await tab.click('#edition button:nth-child('+id+')')
   await tab.click('#zoom')
   await decode()
   assert.equal(await tab.$eval('dialog',(d,id)=>d.open&&d.querySelector('img').src===sources[5][id===1?0:1],id),true)
   await tab.keyboard.press('Escape')
   await tab.waitForSelector('dialog',{hidden:true})
  }
  console.log('Checked',width,height)
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 server.close()
}
