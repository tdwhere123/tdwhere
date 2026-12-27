// Opt-in integration of the standalone study into a separate Vite output.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const folder=process.env.OUT||'/workspace/Portal'
const dest=folder+'/Site/tdwhere'
const page=readFileSync(folder+'/Home.html','utf8')
  .replaceAll('href="https://tdwhere123.github.io/tdwhere/', 'href="/tdwhere/')
writeFileSync(dest+'/portal.html',page)
const file=dest+'/index.html'
const app=readFileSync(file,'utf8')
if(!app.includes('id="arrival-script"')){
  const js=readFileSync('arrival.js','utf8')
  const root='<div id="root"></div>'
  if(!app.includes(root))throw Error('Missing app root')
  writeFileSync(file,app.replace(root,()=>root+'<script id="arrival-script">'+js+'</script>'))
}
copyFileSync('preview.py',folder+'/Site/preview.py')
copyFileSync('preview.txt',folder+'/Site/README.txt')
