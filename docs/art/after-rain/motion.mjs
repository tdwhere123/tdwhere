// Lightweight test of the room compositor without loading a second copy of the plant.
import puppeteer from 'puppeteer-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('.',import.meta.url))
const source=await build({stdin:{contents:`import {makeRooms} from './rooms.js'
  window.cube=makeRooms(document.querySelector('main'));cube.show(true)`,resolveDir:dir},
  bundle:true,platform:'browser',write:false,minify:true})
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.setViewport({width:480,height:360})
  await page.setContent('<style>body{margin:0}</style><main><div></div></main><span id="roomLabel"></span><button data-shot="layout"></button>')
  await page.addScriptTag({content:source.outputFiles[0].text})
  await page.evaluate(()=>cube.focus(2))
  await page.waitForFunction(()=>document.querySelector('#roomLabel').textContent==='SENTINEL'&&document.querySelector('main div').style.opacity==='0',{timeout:90000})
  await page.mouse.click(95,190)
  await page.evaluate(()=>cube.turn(1))
  await page.waitForFunction(()=>document.querySelector('#roomLabel').textContent==='do-it',{timeout:90000})
  await page.evaluate(()=>cube.reset())
  await page.waitForFunction(()=>document.querySelector('main div').style.opacity==='1'&&document.querySelector('#roomLabel').textContent==='Alaya',{timeout:90000})
  await page.evaluate(()=>cube.show(false))
  assert.deepEqual(errors,[])
  console.log('PASS motion')
}finally{await browser.close()}
