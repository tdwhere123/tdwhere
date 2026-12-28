// Check the complete interaction, including the live handoff to the reader.
import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'

const bytes=readFileSync((process.env.OUT||'/workspace/Exodus9')+'/Home.html')
const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html;charset=utf-8')
  res.end(req.url==='/'?bytes:'')
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
  const tab=await browser.newPage(),errors=[]
  tab.on('pageerror',e=>errors.push(e.message))
  tab.setDefaultTimeout(180000)
  await tab.setViewport({width:1120,height:720,deviceScaleFactor:.42})
  const motion=value=>tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value}])
  // Pose the cube without waiting for a full rotation on software GL.
  await motion('reduce')
  await tab.goto('http://127.0.0.1:'+server.address().port+'/#studio')
  await tab.waitForFunction(()=>window.studio)
  await tab.evaluate(()=>studio.focus(1))
  await tab.waitForFunction(()=>studio.state.zoom===1&&studio.identify(560,360)===1)
  await motion('no-preference')
  await tab.waitForFunction(()=>studio.state.phase>0)
  await tab.mouse.click(560,360)
  await tab.waitForFunction(()=>document.body.classList.contains('reading'))
  assert.ok(tab.url().endsWith('#exodus'))
  const reader=await (await tab.$('#reader[data-train]')).contentFrame()
  const scroll=async p=>{
    await reader.evaluate(p=>scrollTo(0,p*innerHeight*2),p)
    await reader.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    assert.ok(Math.abs(await reader.$eval('.x-spread',el=>el.getBoundingClientRect().top))<1)
  }
  await scroll(.25)
  const near=await tab.evaluate(()=>studio.state.flight.progress)
  assert.ok(near>.4&&near<.6)
  await scroll(.55)
  assert.equal(await reader.$eval('.x-print',el=>getComputedStyle(el).opacity),'1')
  await scroll(1)
  assert.equal(await reader.$eval('.x-copy',el=>el.inert),false)
  await scroll(.15)
  assert.ok(await tab.evaluate(()=>studio.state.flight.progress)<near)
  await scroll(1)
  assert.equal(await reader.$('[data-jump]'),null)
  const proof=await reader.waitForSelector('[data-scene=proof] iframe[data-ready]')
  const desk=await proof.contentFrame()
  const click=async (frame,selector)=>{
    const element=await frame.waitForSelector(selector,{visible:true,timeout:18000})
    await element.click()
  }
  const readonly=async frame=>{
    assert.equal(await frame.$('[contenteditable=true], [data-lab-root]'),null)
    assert.equal(await frame.$('[data-slot=composer-readonly-note]'),null)
    const input=await frame.waitForSelector('[data-slot=composer-input]',{visible:true})
    assert.ok(await input.evaluate(el=>el.readOnly))
    assert.ok(await frame.$eval('[data-slot=composer-send-button]',el=>el.disabled))
  }
  await desk.waitForSelector('[data-slot=matter-entry]',{visible:true})
  await readonly(desk)
  assert.equal(await desk.$eval('[data-slot=composer-model-label]',el=>el.textContent),'GPT-6.3 Astra')
  assert.match(await desk.$eval('[data-slot=composer-model-effort]',el=>el.textContent),/high/)
  await click(desk,'[data-slot=composer-input]')
  await tab.keyboard.type('test')
  await tab.keyboard.sendCharacter('输入')
  await tab.keyboard.press('Enter')
  assert.equal(await desk.$eval('[data-slot=composer-input]',el=>el.value),'')
  await click(desk,'[data-slot=matter-entry]')
  await desk.waitForSelector('[data-slot=matter-intro]',{visible:true})
  const history='[data-slot=conversation-timeline-list]'
  const waitForText=async (selector,text)=>desk.waitForFunction((sel,t)=>
    [...document.querySelectorAll(sel)].some(e=>e.clientHeight && e.innerText.includes(t)),{timeout:22000,polling:150},selector,text)
  const fork='[data-slot=fork-anchor] button'
  const returnFromFork='[data-slot=fork-header] button'
  const stack='[data-slot=worker-stack-trigger]'
  const openWorker='[data-slot=worker-open]'
  const traceInWorker='[data-slot=worker-view] [data-slot=tool-trace-trigger]'
  const result='[data-slot=worker-result-prose]'
  const back='[data-slot=worker-view-header] button'
  await click(desk,fork)
  await waitForText(history,'还是分不开')
  await waitForText(history,'如果还是八个人')
  await waitForText(history,'各有四人先用')
  await click(desk,returnFromFork)
  await click(desk,stack)
  for(const [name,output,report] of [
    ['复核','P02 从 9 降到 8','五人多记、两人少记、一人不变'],
    ['摘要','共 72 个词','这一差异也可能来自练习'],
  ]){
    if(!await desk.$(openWorker)) await click(desk,stack)
    await click(desk,openWorker+'[aria-label*="'+name+'"]')
    await desk.waitForSelector(traceInWorker+'[data-status=running]',{visible:true,timeout:12000})
    assert.equal(await desk.$(result),null)
    await waitForText(result,output)
    await click(desk,traceInWorker+'[data-status=done]')
    await desk.waitForFunction(()=>document.querySelectorAll('[data-slot=worker-view] [data-slot=tool-trace-step][data-status=done]').length===2)
    await click(desk,back)
    await waitForText(history,report)
  }
  await click(desk,fork)
  await waitForText(history,'各有四人先用')
  const proofWindow = '[data-scene=proof]'
  await click(desk,'[data-ex-window-controls] button:nth-last-child(3)')
  await click(reader,proofWindow+' .x-resume')
  await click(desk,returnFromFork)
  await waitForText(history,'这一差异也可能来自练习')
  await click(desk,'[data-ex-window-close]')
  await reader.waitForSelector(proofWindow+' iframe',{hidden:true})
  await click(reader,proofWindow+' .x-resume')
  const fresh=await (await reader.waitForSelector(proofWindow+' iframe[data-ready]')).contentFrame()
  assert.ok(await fresh.$('[data-slot=fork-anchor]'))
  assert.equal(await fresh.$('[data-slot=fork-header]'),null)
  const check=await reader.$('[data-scene=approval] iframe')
  await check.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await reader.waitForSelector('[data-scene=approval] iframe[data-ready]')
  const approval=await check.contentFrame()
  await readonly(approval)
  await click(approval,'[data-slot=timeline-runtime-request-actions] button:last-child')
  await approval.waitForSelector('[data-request-status=resolved]',{timeout:15000})
  const trace='[data-slot=tool-trace-trigger]'
  const timeline='[data-slot=conversation-timeline-list]'
  await approval.waitForSelector(trace+'[data-status=running]',{visible:true,timeout:8000})
  assert.ok(await approval.$eval(trace,el=>el.innerText.includes('python summarize.py observations.csv')))
  assert.equal(await approval.$('[aria-label="summary.md"]'),null)
  await approval.waitForSelector(trace+'[data-status=done]',{timeout:10000})
  await approval.waitForFunction(sel=>document.querySelector(sel)?.innerText.includes('差值记作 0'),{timeout:15000},timeline)
  assert.equal(await approval.$eval(timeline,el=>el.innerText.includes('summary.md')),false)
  await approval.waitForFunction(sel=>document.querySelector(sel)?.innerText.includes('里了。'),{timeout:15000},timeline)
  assert.equal((await approval.$$(trace)).length,1)
  await click(approval,trace)
  await click(approval,'[data-slot=tool-trace-step-label]')
  const output=await approval.waitForSelector('[data-slot=tool-trace-detail-output]',{visible:true})
  assert.equal(await output.evaluate(el=>el.innerText.trim()),'Pairs 8\nMean (quiet) 8\nMean (rain) 9\nImproved 5\nUnchanged 1\nDeclined 2')
  await readonly(approval)
  const panel=await reader.$('[data-scene=review] iframe')
  await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await reader.waitForSelector('[data-scene=review] iframe[data-ready]')
  const review=await panel.contentFrame()
  await review.waitForSelector('[data-slot=room-header]',{visible:true})
  // The native workspace collapses the document pane on narrower displays.
  const toggle='[data-ex-workbench-toggle]'
  if (await review.$(toggle+'[aria-pressed=false]')) await click(review,toggle)
  await review.waitForSelector('[data-slot=file-explorer-markdown-wrap]',{visible:true})
  await readonly(review)
  await click(review,'[data-ex-window-controls] button:nth-last-child(2)')
  await reader.waitForSelector('.x-paper .x-demo[data-expanded]')
  const tree='[data-slot=file-explorer-tree-toggle]'
  if(await review.$eval(tree,e=>e.ariaExpanded!=="true"))await click(review,tree)
  await click(review,'[data-slot=file-explorer-file-row][aria-label="observations.md"]')
  await review.waitForFunction(()=>document.querySelector('[data-slot=file-explorer-markdown-wrap]')?.innerText.includes('P08'),{timeout:15000})
  await click(review,'[data-ex-window-controls] button:nth-last-child(2)')
  await reader.waitForSelector('.x-demo[data-expanded]',{hidden:true})
  await scroll(1)
  if (process.env.CAPTURE) await tab.screenshot({path:process.env.CAPTURE})
  await reader.click('.x-lang')
  await reader.waitForFunction(()=>document.documentElement.lang==='en')
  await reader.waitForSelector('[data-scene=proof] iframe[data-ready]')
  const english=await (await reader.$('[data-scene=proof] iframe')).contentFrame()
  await english.waitForFunction(()=>document.documentElement.lang==='en'&&document.body.innerText.includes('rain'))
  await reader.click('.homecoming')
  await tab.waitForFunction(()=>!studio.state.flight&&!document.querySelector('#reader'))
  assert.equal(await tab.evaluate(()=>studio.identify(560,360)),1)
  assert.deepEqual(errors,[])
  console.log('Exodus click, camera, print, reverse scroll, matter, Fork, Worker, approval, room, expand, file tree, read-only paper, language and return OK')
}finally{await browser.close();server.close()}
