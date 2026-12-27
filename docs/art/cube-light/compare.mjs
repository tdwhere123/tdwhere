import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import puppeteer from 'puppeteer-core'
const old=process.env.BASE||'/workspace/Tide',out=process.env.OUT||'/workspace/Still'
function figure(folder,file,label,scale=1){
 const src=readFileSync(folder+'/'+file+'.png').toString('base64')
 return `<figure><div class="${scale===1?'':'crop'}"><img alt="${label}" style="width:${scale*100}%" src="data:image/png;base64,${src}"></div><figcaption>${label}</figcaption></figure>`
}
function room(title,ref){
 return `<section id="${title}"><h2>${title}</h2><article>
 ${figure(old,'Cube-'+title,'上一版 · 实时',1080/523)}
 ${figure(out,'Cube-'+title,'静水 · 实时',1080/525)}
 ${figure(old,ref,'Blender · Cycles')}</article></section>`
}
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>雨后 · 光影对照</title>
<style>
*{box-sizing:border-box}body{background:#efeee6;color:#293c34;margin:0 auto;max-width:1680px;padding:3.5vw 4vw;font:14px system-ui,"Noto Sans CJK SC",sans-serif}
header,nav{display:flex;align-items:center;justify-content:space-between;gap:1.5em}
header{border-bottom:1px solid #acb8aa;padding-bottom:16px}
em,h2{font:italic 24px Georgia,serif;margin:0}
em{margin-right:12px}h2{font-size:31px;padding:24px 0 14px}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
article{display:grid;grid-template-columns:repeat(3,1fr);gap:1.3vw}
figure{margin:0;min-width:0}figcaption{font-size:13px;letter-spacing:.1em;padding-top:9px}
img{display:block;width:100%}.crop{aspect-ratio:1;overflow:hidden;position:relative}
.crop img{position:absolute;top:50%;left:50%;transform:translate(-50%,-47.5%)}
section{padding-bottom:18px;border-bottom:1px solid #bec6bb}
#view article{grid-template-columns:repeat(2,1fr)}
@media(max-width:720px){header,nav{gap:12px}header{flex-wrap:wrap}article,#view article{grid-template-columns:1fr;gap:18px}h2{font-size:24px}body{padding:6vw}}
</style>
<header><span><em>After Rain</em>静水　/　光影对照</span><nav><a href="#Alaya">Alaya</a><a href="#Exodus">Exodus</a><a href="#view">全景</a></nav></header>
${room('Alaya','Alaya-school-dusk')}${room('Exodus','Exodus-painted')}
<section id="view"><h2>Still Water</h2><article>${figure(old,'Cube-Overall','上一版')}${figure(out,'Cube-Overall','静水')}</article></section></html>`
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
