import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const textures={}
for(const dir of ["../cube-light/assets","../cube-blue/assets"])for(const file of readdirSync(dir)){
 if(file.endsWith(".webp"))textures[file.slice(0,-5)]="data:image/webp;base64,"+readFileSync(dir+"/"+file).toString("base64")
}
const out=await build({entryPoints:['viewer.js'],platform:'browser',format:'iife',bundle:true,minify:true,write:false,loader:{".webp":"dataurl",'.jpg':'dataurl','.bin':'binary'},plugins:[{name:'textures',setup(b){
 b.onResolve({filter:/^room-textures$/},()=>({path:'room-textures',namespace:'study'}))
 b.onLoad({filter:/.*/,namespace:'study'},()=>({contents:JSON.stringify(textures),loader:'json'}))
}}]})
const body=readFileSync('shell.html','utf8').replace('/*APP*/',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
const license=readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
writeFileSync(process.argv[2]||'/workspace/Four/Cube.html',body+'\n<!-- '+license+' -->')
