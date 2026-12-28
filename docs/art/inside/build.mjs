import {reader} from './bundle.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,dirname} from 'node:path'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const rest=process.argv.includes('--rest')
const textures={}
for(const dir of ["../cube-light/assets","../cube-blue/assets"])for(const file of readdirSync(dir)){
 if(file.endsWith(".webp"))textures[file.slice(0,-5)]="data:image/webp;base64,"+readFileSync(dir+"/"+file).toString("base64")
}
const pages=await reader(true)
const out=await build({absWorkingDir:process.cwd(),entryPoints:[rest?'../rest/viewer.js':'start.js'],define:{'PROJECT_DOCUMENT':JSON.stringify(pages)},platform:'browser',format:'iife',bundle:true,minify:true,write:false,loader:{".webp":"dataurl",'.jpg':'dataurl','.bin':'binary'},plugins:[{name:'textures',setup(b){
 b.onResolve({filter:/^room-textures$/},()=>({path:'room-textures',namespace:'study'}))
 b.onLoad({filter:/.*/,namespace:'study'},()=>({contents:JSON.stringify(textures),loader:'json'}))
}}]})
let body=readFileSync('shell.html','utf8').replace('/*APP*/',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
body=body.replace('@portraitWidth',rest?'100vw':'147vw').replace('@portrait.webp',
  readFileSync(rest?'../rest/phone.webp':'../window/poster.webp').toString('base64'))
const license=readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
for (const name of ['apple.ttf','dm.ttf','wen-117.woff2','wen-118.woff2','poster.webp']) {
  body=body.replaceAll('@'+name,readFileSync((rest&&name==='poster.webp'?'../rest/':'../window/')+name).toString('base64'))
}
const legal=['../window/apple-license.txt','../window/dm-license.txt','../window/wen-license.txt','../window/OFL.txt',...['lucide-react/LICENSE','react/LICENSE','react-dom/LICENSE','react-router/LICENSE.md','react-router-dom/LICENSE.md','scheduler/LICENSE'].map(file=>'../../../node_modules/'+file)].map(n=>readFileSync(n,'utf8')).join('\n')
const output=process.argv.slice(2).find(a=>!a.startsWith('--'))||(rest?'/workspace/Rest/Home.html':'/workspace/Inside/Home.html')
writeFileSync(output,body+'\n<!-- '+license+'\n'+legal.replaceAll('--','—')+' -->')
if(process.argv.includes('--exodus')){
  const direct=(await reader()).replace('PROJECT_ROUTE','/exodus').replace('<head>','<head><title>Exodus · tdwhere</title>')
  writeFileSync(join(dirname(output),'Exodus.html'),direct+'\n<!-- '+legal.replaceAll('--','—')+' -->')
}
