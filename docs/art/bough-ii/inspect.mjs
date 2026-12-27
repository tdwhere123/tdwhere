// Use local browser rendering, with no external service or site.
import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const file=readFileSync(process.argv[2] || 'bough-ii.html')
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
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewport({width:1350,height:850})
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
  for(const name of ['front','wood','flower','back']){
    const uri=await page.evaluate(name=>{
      studio.shoot(name,8.4)
      return studio.renderer.domElement.toDataURL()
    },name)
    assert(uri.length>10000)
    await page.screenshot({path:join(folder,'bough-ii-'+name+'.png'),timeout:120000})
    console.log(name)
  }
  await page.evaluate(()=>{document.body.classList.remove('clean')})
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await page.click('[data-shot=front]')
  await page.screenshot({path:join(folder,'bough-ii-view.png')})
  await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true})
  await page.waitForFunction(()=>window.studio,{timeout:120000})
  await page.evaluate(()=>document.body.classList.remove('clean'))
  await page.tap('[data-shot=front]')
  for(const t of [0,16,8.4]){
    await page.tap('[data-t="'+t+'"]')
    assert.equal(await page.$eval('#time',s=>Number(s.value)),t*100)
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  assert.deepEqual(errors,[])
  console.log('PASS')
}finally{await browser.close();server.close()}
