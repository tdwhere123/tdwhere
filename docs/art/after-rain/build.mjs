import { build } from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.js'],platform:'browser',format:'iife',bundle:true,minify:true,write:false,loader:{'.jpg':'dataurl','.bin':'binary'}})
const body=readFileSync('shell.html','utf8').replace('/*APP*/',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
const license=readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
writeFileSync(process.argv[2]||'after-rain.html',body+'\n<!-- '+license+' -->')
