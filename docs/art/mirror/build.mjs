import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=file=>readFileSync(file,'utf8')
const page=read('template.html').replace('/*FRAGMENT*/',()=>read('portal.frag')).replace('/*VIEWER*/',()=>read('viewer.js'))
const standalone=page.replace(/src="(still|blossom).png"/g,(_,name)=>'src="data:image/png;base64,'+readFileSync(name+'.png').toString('base64')+'"')
writeFileSync(process.argv[2]||'mirror.html',standalone)
