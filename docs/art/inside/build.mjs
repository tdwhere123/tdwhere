import {reader} from './bundle.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const textures={}
for(const dir of ["../cube-light/assets","../cube-blue/assets"])for(const file of readdirSync(dir)){
 if(file.endsWith(".webp"))textures[file.slice(0,-5)]="data:image/webp;base64,"+readFileSync(dir+"/"+file).toString("base64")
}
const pages=await reader()
const out=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.js'],define:{'PROJECT_DOCUMENT':JSON.stringify(pages)},platform:'browser',format:'iife',bundle:true,minify:true,write:false,loader:{".webp":"dataurl",'.jpg':'dataurl','.bin':'binary'},plugins:[{name:'textures',setup(b){
 b.onResolve({filter:/^room-textures$/},()=>({path:'room-textures',namespace:'study'}))
 b.onLoad({filter:/.*/,namespace:'study'},()=>({contents:JSON.stringify(textures),loader:'json'}))
}}]})
let body=readFileSync('shell.html','utf8').replace('/*APP*/',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
const license=readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
for (const name of ['apple.ttf','dm.ttf','wen-117.woff2','wen-118.woff2','poster.webp']) {
  body=body.replaceAll('@'+name,readFileSync('../window/'+name).toString('base64'))
}
const legal=['../window/apple-license.txt','../window/dm-license.txt','../window/wen-license.txt','../window/OFL.txt',...['lucide-react/LICENSE','react/LICENSE','react-dom/LICENSE','react-router/LICENSE.md','react-router-dom/LICENSE.md','scheduler/LICENSE'].map(file=>'../../../node_modules/'+file)].map(n=>readFileSync(n,'utf8')).join('\n')
writeFileSync(process.argv[2]||'/workspace/Inside/Home.html',body+'\n<!-- '+license+'\n'+legal.replaceAll('--','—')+' -->')
