import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import puppeteer from 'puppeteer-core'
const old=process.env.BASE||'/workspace/Still',out=process.env.OUT||'/workspace/Blue'
function figure(name,label,folder=out,crop=false){
 const src=readFileSync(folder+'/Cube-'+name+'.png').toString('base64')
 return `<figure><div class="${crop?'crop':'wide'}"><img alt="${label}" src="data:image/png;base64,${src}"></div><figcaption>${label}</figcaption></figure>`
}
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>雨后 · 夜水</title>
<style>
*{box-sizing:border-box}body{background:#101720;color:#d6e2ef;margin:0 auto;max-width:1680px;padding:2.7vw 4vw;font:15px system-ui,"Noto Sans CJK SC",sans-serif}
header,nav{display:flex;align-items:center;justify-content:space-between;gap:1.5em}
header{border-bottom:1px solid #334252;padding-bottom:16px}
em,h2{font:italic 26px Georgia,serif;margin:0;color:#f1d7bd}
em{margin-right:14px}h2{font-size:27px;padding:23px 0 13px}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
article{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.4vw}
figure{margin:0;min-width:0}figcaption{font-size:14px;letter-spacing:.06em;padding-top:10px}
img{display:block;width:100%}.crop{aspect-ratio:1;overflow:hidden;position:relative}
.crop img{position:absolute;top:50%;left:50%;width:191%;transform:translate(-50%,-47.5%)}
section{padding-bottom:22px;border-bottom:1px solid #334252}
@media(max-width:700px){header,nav{gap:12px}header{flex-wrap:wrap}article{grid-template-columns:1fr;gap:18px}h2{font-size:22px}body{padding:5vw}}
</style>
<header><span><em>After Rain</em>雨后</span><nav><a href="#water">水色</a><a href="#light">窗光</a><a href="#home">Alaya</a></nav></header>
<section id="water"><h2>Still water</h2><article>${figure('Overall','深蓝')}${figure('Pale','浅水')}</article></section>
<section id="light"><h2>Light on wood</h2><article>${figure('BlueLight','Alaya · 窗光落在木纹上')}${figure('SeaFront','Exodus · 桌灯照亮木结')}</article></section>
<section id="home"><h2>Alaya</h2><article>${figure('Alaya','上一版',old,true)}${figure('Alaya','夜水',out,true)}</article></section></html>`
writeFileSync(out+'/Compare.html',page)
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/'?page:'')})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const b=await puppeteer.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const tab=await b.newPage()
 await tab.setViewport({width:1560,height:900})
 await tab.goto('http://127.0.0.1:'+server.address().port+'/')
 await tab.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
 await tab.screenshot({path:out+'/Compare.png',fullPage:true})
}finally{await b.close();server.close()}
