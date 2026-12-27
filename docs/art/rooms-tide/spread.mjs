import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createServer} from 'node:http'
const dir=process.env.OUT||'/workspace/Tide'
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
const page=readFileSync(join(dir,'Windows.html'))
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/'?page:'')})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
try{
 const tab=await browser.newPage()
 await tab.setViewport({width:1804,height:946})
 await tab.setContent('<meta charset="utf-8"><style>body{margin:0;display:flex;gap:24px;background:#101616;color:#e9ebe2;padding:26px}img{display:block;width:864px}p{margin:12px 0 0;display:flex;align-items:center;justify-content:space-between;font:italic 32px Georgia}small{font:16px serif;letter-spacing:.16em;color:#b9c6c4}</style>'+
 ['Alaya-school-dusk','Exodus-painted'].map((n,i)=>'<div><img src="data:image/png;base64,'+readFileSync(join(dir,n+'.png')).toString('base64')+'"><p>'+['Alaya','Exodus'][i]+'<small>'+['积水的房间','夜车驶过一幅画'][i]+'</small></p></div>').join(''))
 await tab.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
 await tab.screenshot({path:join(dir,'Windows.png'),fullPage:true})
 await tab.setViewport({width:390,height:844,hasTouch:true,isMobile:true})
 await tab.goto('http://127.0.0.1:'+server.address().port)
 await tab.waitForSelector('#pond[data-ready]')
 const errors=[]
 tab.on('pageerror',e=>errors.push(e.message))
 for(let i=1;i<=6;i++){
  const key='#hours button:nth-child('+i+')'
  await tab.tap(key)
  await tab.waitForSelector(key+'[aria-pressed=true]',{timeout:5000})
  assert.equal(await tab.$eval(key,b=>b.getAttribute('aria-pressed')),'true')
  if(i===2){
   await tab.touchscreen.touchStart(140,210)
   for(let x=150;x<265;x+=17)await tab.touchscreen.touchMove(x,224)
   await tab.touchscreen.touchEnd()
   assert.equal(await tab.evaluate(()=>window.scrollY),0)
  }
 }
 await tab.waitForSelector('#coast[data-ready]')
 await tab.screenshot({path:join(process.env.LIB||'/tmp','sea-check.png')})
 assert.deepEqual(errors,[])
 console.log('Six window selections and touch drag checked')
}finally{await browser.close();server.close()}
