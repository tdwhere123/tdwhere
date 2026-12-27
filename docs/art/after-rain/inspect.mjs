// Use local browser rendering, with no external service or site.
import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const file=readFileSync(process.argv[2] || 'after-rain.html')
const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html;charset=utf-8')
  res.end(file)
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+server.address().port+'/'
const folder=resolve(process.argv[3] || '.')
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewport({width:1350,height:850})
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}])
  await page.goto(url+'#studio',{timeout:90000})
  await page.waitForFunction(()=>window.studio,{timeout:120000})
  const report=await page.evaluate(()=>{
    const {renderer,root,clip}=studio
    let petals=0,hearts=0
    root.traverse(o=>{
      if(o.name.startsWith('Petal_'))petals++
      if(o.name.startsWith('Heart_'))hearts++
    })
    return {petals,hearts,tracks:clip.tracks.length,triangles:renderer.info.render.triangles}
  })
  console.log(report)
  assert.equal(report.tracks,report.petals*4+report.hearts)
const snap=async n=>{await page.screenshot({path:join(folder,'after-rain-'+n+'.png')});console.log(n)}
const label=()=>page.$eval('#roomLabel',el=>el.textContent)
await snap('layout')
await page.evaluate(()=>document.body.classList.remove('clean'))
await snap('viewer')
await page.evaluate(()=>studio.shoot('layout',11.95))
await snap('petals')
await page.evaluate(()=>studio.shoot('layout',8.4))
for(const [n,v] of [['exodus','Exodus'],['sentinel','SENTINEL'],['do-it','do-it'],['alaya','Alaya']]){
 await page.click('#next')
 await page.waitForFunction(txt=>document.querySelector('#roomLabel').textContent===txt,{},v)
 assert.equal(await label(),v)
 if(n==='exodus')await page.click('[data-room="1"]')
 await snap(n)
}
await page.evaluate(()=>{document.body.classList.add('clean');studio.rooms.inspect(-Math.PI/4,.68)})
await snap('edge')
await page.evaluate(()=>document.body.classList.remove('clean'))
await page.keyboard.press("Escape")
await page.waitForFunction(()=>+document.querySelector('#stage canvas').style.opacity===1)
await page.mouse.move(490,318);await page.mouse.down();await page.mouse.move(241,340);await page.mouse.up()
await page.waitForFunction(()=>document.querySelector('#roomLabel').textContent==='Exodus')
await page.mouse.wheel({deltaY:-800})
await page.waitForFunction(()=>+document.querySelector('#stage canvas').style.opacity<.2)
await page.click('[data-shot="flower"]')
assert.equal(await page.$eval('#rooms',r=>getComputedStyle(r).display),'none')
await page.evaluate(()=>document.body.classList.add('clean'))
await snap('flower')
await page.evaluate(()=>{document.body.classList.remove('clean');studio.rooms.reset()})
await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true})
await page.waitForFunction(()=>window.studio,{timeout:120000})
await page.evaluate(()=>{document.body.classList.remove('clean')})
await page.tap('[data-shot="layout"]')
await snap('portrait')
await page.tap('#next')
await page.waitForFunction(()=>document.querySelector('#roomLabel').textContent==='Exodus')
await page.tap('#home')
await page.tap('[data-t="0"]')
assert.equal(await page.$eval('#time',e=>+e.value),0)
await page.tap('#play')
await page.waitForFunction(()=>document.getElementById('time').value>1)
await page.tap('#play');await page.tap('[data-t="16"]')
assert.equal(await page.$eval('#time',e=>+e.value),1600)
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  assert.deepEqual(errors,[])
  console.log('PASS')
}finally{await browser.close();server.close()}
