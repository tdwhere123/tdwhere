import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {ArrowLeft} from 'lucide-react'
import {LangProvider} from '@/context/LangProvider'
import {useWords} from '@/atelier/hooks'
import Alaya from '@/atelier/pages/Alaya'
import Sentinel from '@/atelier/pages/Sentinel'
import DoIt from '@/atelier/pages/DoIt'
import './reader.css'
import Exodus from '@/atelier/pages/Exodus'
import {useLang} from '@/context/LangContext'

const standalone=!!document.body.dataset.project
const path=document.body.dataset.project||'/'+new URLSearchParams(location.search).get('room')
document.body.dataset.project=path
const Page={'/alaya':Alaya,'/exodus':Exodus,'/sentinel':Sentinel,'/do-it':DoIt}[path]

function Reader(){
 const w=useWords()
 const {toggle}=useLang()
 const embedded=window.parent!==window
 return <div className="a-shell" data-tone={path==='/alaya'?'night':'paper'}>
   {embedded && <button className="homecoming" aria-label={w('回到房间','Return to room')} onClick={()=>parent.history.back()}><ArrowLeft size={21} strokeWidth={1.35}/></button>}
   {path==='/exodus'&&<button className="x-lang" onClick={toggle} aria-label={w('Switch to English','切换为中文')}>{w('EN','中文')}</button>}
   <main id="content"><Page/></main>
 </div>
}
createRoot(document.getElementById('root')).render(<LangProvider><MemoryRouter initialEntries={[path]}><Reader/></MemoryRouter></LangProvider>)
document.addEventListener('click',e=>{
  const href=e.target.closest('a')?.getAttribute('href')
  if(!href?.startsWith('/'))return
  e.preventDefault()
  e.stopPropagation()
  const [route,id]=href.split('#')
  if(route===path&&id)document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  else if(standalone)parent.location.assign('https://tdwhere123.github.io/tdwhere'+href)
  else parent.parent.location.assign(import.meta.env.BASE_URL+href.slice(1))
},true)
window.addEventListener('keydown',e=>{
  if(window.parent!==window&&e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('[role="dialog"]:not([inert])'))parent.history.back()
})
