import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
const dir=resolve(process.argv[2]||'/workspace')
const file=name=>'data:image/png;base64,'+readFileSync(join(dir,name)).toString('base64')
const page=readFileSync(new URL('compare.html',import.meta.url),'utf8').replace('DAY_SRC',file('Alaya-day.png')).replace('BLUE_SRC',file('Alaya-dusk.png'))
writeFileSync(join(dir,'Alaya.html'),page)
const server=createServer((req,res)=>{res.setHeader('Content-type','text/html;charset=utf-8');res.end(page)})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const tab=await browser.newPage()
 const errors=[]
 tab.on('pageerror',e=>errors.push(e.message))
 await tab.goto('http://127.0.0.1:'+server.address().port)
 await tab.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
 for(const [width,height] of [[1440,940],[390,844],[844,390]]){
  await tab.setViewport({width,height})
  const result=await tab.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])
  assert.deepEqual(result,[width,height])
  const value=()=>tab.$eval('input',i=>+i.value)
  for(const v of [100,0,39]){
   await tab.click('[data-value="'+v+'"]')
   assert.equal(await value(),v)
  }
  const rect=await tab.$eval('figure',f=>f.getBoundingClientRect().toJSON())
  await tab.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2)
  await tab.mouse.down()
  await tab.mouse.move(rect.x+rect.width*.8,rect.y+rect.height/2,{steps:5})
  await tab.mouse.up()
  assert.ok(Math.abs(await value()-80)<5)
  await tab.click('[data-value="39"]')
  if(width===390)await tab.screenshot({path:join(dir,'Alaya-mobile.png')})
 }
 assert.deepEqual(errors,[])
 console.log('PASS')
}finally{await browser.close();server.close()}
