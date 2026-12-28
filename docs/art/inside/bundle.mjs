import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
export async function reader(embedded=false){
 // The cube has its own renderer, geometry and textures. Only the direct
 // standalone page needs a copy of the train inside its JS bundle.
 const reuse={name:'reuse-train',setup(b){
   b.onResolve({filter:/solo-train\.js$/},()=>({path:'train',namespace:'embedded'}))
   b.onLoad({filter:/.*/,namespace:'embedded'},()=>({contents:'export function openTrain(){throw Error("Missing train host")}'}))
 }}
 const pack=await build({plugins:embedded?[reuse]:[],absWorkingDir:process.cwd(),entryPoints:['reader.jsx'],bundle:true,format:'iife',platform:'browser',minify:true,write:false,jsx:'automatic',outfile:'reader.js',alias:{'@':resolve('../../../src')},loader:{'.bin':'dataurl','.woff':'dataurl','.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.svg':'dataurl'},define:{'process.env.NODE_ENV':'"production"','import.meta.env.BASE_URL':'"/tdwhere/"'}})
 let style=pack.outputFiles.find(o=>o.path.endsWith('.css')).text.replace(/@font-face\{[^}]+\}/g,'')
 const script=pack.outputFiles.find(o=>o.path.endsWith('.js')).text.replaceAll('</script','<\\/script')
 for(const [family,file] of [['Homemade Apple','apple.ttf'],['DM Mono','dm.ttf'],['LXGW WenKai','wen-117.woff2'],['LXGW WenKai','wen-118.woff2']]){
   style+='@font-face{font-family:"'+family+'";font-display:swap;src:url(data:font/'+file.split('.')[1]+';base64,'+readFileSync('../window/'+file).toString('base64')+')}'
 }
 return '<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+style+'</style></head><body data-project="PROJECT_ROUTE"><div id="root"></div><script>'+script+'</script></body></html>'
}
