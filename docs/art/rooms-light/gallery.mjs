import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'

const dir=resolve(process.argv[2]||'/workspace')
const file=name=>'data:image/png;base64,'+readFileSync(join(dir,name+'.png')).toString('base64')
const names=['Alaya','Exodus','SENTINEL','do-it']
const shots=[
 ['Alaya-day','Alaya-dusk','Alaya-school-day','Alaya-school-dusk'],
 ['Exodus','exodus-detail'],['SENTINEL','sentinel-detail'],['do-it','doit-detail']
].map(list=>list.map(file))
const html=readFileSync(new URL('rooms.html',import.meta.url),'utf8').replace('__IMAGES__',JSON.stringify(shots))
writeFileSync(join(dir,'Rooms.html'),html)
const sheet='<!doctype html><meta charset="UTF-8"><style>*{margin:0}body{background:#121715;color:#eeeae0;display:grid;grid-template-columns:1fr 1fr;gap:14px 28px;padding:36px}img{width:100%;display:block}p{display:flex;justify-content:space-between;align-items:baseline;margin:14px 0;font:29px Georgia,serif;letter-spacing:-.02em}small{font:14px sans-serif;letter-spacing:.16em;color:#bfc0b9}</style>'+
 names.map((n,i)=>'<div><img src="'+shots[i][i===0?3:0]+'"><p>'+n+'<small>0'+(i+1)+'　/　'+['积水的房间','海上的夜车','停电后的值班室','林边工坊'][i]+'</small></p></div>').join('')
const server=createServer((req,res)=>{res.setHeader('Content-type','text/html;charset=utf-8');res.end(req.url==='/sheet'?sheet:html)})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const tab=await browser.newPage()
 const errors=[]
 tab.on('pageerror',e=>errors.push(e.message))
 const url='http://127.0.0.1:'+server.address().port
 const decode=()=>tab.evaluate(()=>Promise.all([...document.images].filter(img=>img.src).map(img=>img.decode())))
 await tab.goto(url+'/sheet')
 await tab.setViewport({width:1420,height:1100})
 await decode()
 await tab.screenshot({path:join(dir,'Rooms.png'),fullPage:true})
 for(const [width,height] of [[1440,940],[390,844],[844,390],[1024,768]]){
  await tab.setViewport({width,height})
  await tab.goto(url)
  await decode()
  assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth),width)
  if (width===390||width===1440) await tab.screenshot({path:join(process.env.LIB||'/tmp','check-'+width+'.png'),fullPage:true})
  const check=async(i,k)=>{
   assert.equal(await tab.$eval('#hero',el=>el.getAttribute('src')===images[room][room?state[2]:state[0]*2+state[1]]),true)
   assert.equal(await tab.$eval('h1',el=>el.textContent),names[i])
   assert.deepEqual(await tab.evaluate(()=>[room,room?state[2]:state[0]*2+state[1]]),[i,k])
   await decode()
  }
  await check(0,3)
  await tab.click('#chair button')
  await check(0,1)
  await tab.click('#light button')
  await check(0,0)
  await tab.click('#chair button:last-child')
  await check(0,2)
  for (let i=1;i<=3;i++){
   await tab.click('nav button:nth-child('+(i+1)+')')
   await check(i,0)
   await tab.click('#camera button:last-child')
   await check(i,1)
  }
  await tab.click('#view')
  assert.equal(await tab.$eval('dialog',d=>d.open),true)
  await tab.keyboard.press('ArrowRight')
  await check(0,2)
  await tab.keyboard.press('Escape')
  await tab.waitForSelector('dialog',{hidden:true})
  console.log('Checked',width,height)
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 server.close()
}
