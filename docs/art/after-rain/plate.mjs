// Lay out the four unretouched, same-camera browser captures for review.
import puppeteer from 'puppeteer-core'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const dir=process.argv[2]||'.'
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage()
  await page.setViewport({width:1360,height:1444})
  const cards=['Alaya','Exodus','SENTINEL','do-it'].map((name,i)=>{
    const src=readFileSync(join(dir,'after-rain-'+name.toLowerCase()+'.png')).toString('base64')
    return '<article><div><img src="data:image/png;base64,'+src+'"></div><section><i>'+name+'</i><span>'+['旧居','夜车','审查室','校准工坊'][i]+'</span></section></article>'
  })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#e4f0ed;color:#1e4142;display:grid;grid-template-columns:600px 600px;gap:24px 48px;padding:56px}
    article div{overflow:hidden;width:600px;height:600px}
    img{display:block;margin:-104px 0 0 -375px}
    section{display:flex;justify-content:space-between;align-items:baseline;padding-top:12px}
    i{font:italic 28px Georgia,serif}span{letter-spacing:.14em;font:18px "Noto Serif CJK SC",serif}
    </style>${cards.join('')}`)
  await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
  await page.screenshot({path:join(dir,'after-rain-rooms.png')})
}finally{await browser.close()}
