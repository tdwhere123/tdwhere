import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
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
 tab.setDefaultTimeout(120000)
 const issues=[]
 tab.on('pageerror',e=>{console.log(e.message.slice(0,400));issues.push(e.message)})
 tab.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,400));issues.push(m.text())}})
 await tab.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:.65})
 const motion=value=>tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value}])
 await motion('reduce')
 await tab.goto(url+'#studio')
 await tab.waitForFunction(()=>window.studio)
 const inside=()=>tab.waitForFunction(()=>document.body.classList.contains('reading')&&!document.querySelector('#reader').inert)
 const outside=()=>tab.waitForFunction(()=>!document.querySelector('#reader')&&!studio.state.flight&&!document.body.classList.contains('entering'))
 for(const i of [3,0,1,2]){
   await tab.evaluate(i=>studio.focus(i),i)
   await tab.waitForFunction(i=>studio.state.zoom===1&&studio.identify(innerWidth/2,innerHeight/2)===i,{},i)
   await tab.touchscreen.tap(195,422)
   await inside()
   const route=['alaya','exodus','sentinel','do-it'][i]
   assert.equal(tab.url().split('#')[1],route)
   const reader=await (await tab.$('#reader')).contentFrame()
   await reader.waitForSelector('h1')
   console.log(route,await reader.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('h1').textContent]))
   await tab.screenshot({path:folder+'/Mobile-'+route+'.jpg',quality:94})
   if(i===0){
     await reader.click('a[href="/alaya#recall"]')
     await reader.waitForFunction(()=>scrollY>0)
   }
   if(i===2)await tab.goBack()
   else await reader.click('.homecoming')
   await outside()
   assert.equal(await tab.evaluate(()=>studio.identify(innerWidth/2,innerHeight/2)),i)
 }
 console.log('touch, reduced, anchors, return OK')
 await tab.setViewport({width:600,height:400,deviceScaleFactor:.7})
 await tab.evaluate(()=>studio.focus(3))
 await tab.waitForFunction(()=>studio.identify(innerWidth/2,innerHeight/2)===3)
 await motion('no-preference')
 await tab.waitForFunction(()=>studio.state.phase>.03)
 await tab.mouse.click(300,200)
 await tab.waitForFunction(()=>studio.state.flight?.reveal>.08)
 await tab.keyboard.press('Escape')
 await outside()
 console.log('Escape mid-reveal OK')
 await tab.click('#title')
 await inside()
 const f=await (await tab.$('#reader')).contentFrame()
 assert.equal(await f.$eval('h1',o=>o.textContent),'do-it')
 await tab.goBack()
 await outside()
 assert.equal(await tab.evaluate(()=>studio.identify(innerWidth/2,innerHeight/2)),3)
 console.log('live return OK')
 assert.equal(issues.length,0)
}finally{await browser.close();server.close()}
