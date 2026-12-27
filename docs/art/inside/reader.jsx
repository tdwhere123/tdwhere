import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {ArrowLeft,ArrowUpRight} from 'lucide-react'
import {LangProvider} from '@/context/LangProvider'
import {useWords} from '@/atelier/hooks'
import Alaya from '@/atelier/pages/Alaya'
import Sentinel from '@/atelier/pages/Sentinel'
import DoIt from '@/atelier/pages/DoIt'
import './reader.css'
import sea from '../cube-light/assets/sea.webp'

const path=document.body.dataset.project
const Page={'/alaya':Alaya,'/exodus':Exodus,'/sentinel':Sentinel,'/do-it':DoIt}[path]

function Exodus(){
  const w=useWords()
  return <section className="exodus">
    <div style={{backgroundImage:'url('+sea+')'}} className="water"/>
    <div className="copy">
      <h1>Exodus</h1>
      <h2>{w('和同一个 Bot，接着聊。','Pick up where you left off.')}</h2>
      <p>{w('Exodus 是一个本地优先的个人 AI 工作空间。在 Main 里和一个 Bot 保持长期对话，或把几个 Bot 请进同一个 Room。你可以把任务交给后台的 Worker，也可以用 Fork 让同一个身份沿另一条思路继续。','Exodus is a local-first workspace for personal agents. Continue a conversation in Main, or bring several Bots into one Room. Hand a task to a background Worker, or use a Fork to follow another line of thought with the same identity.')}</p>
      <a href="https://github.com/tdwhere123/Exodus" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={16}/></a>
    </div>
  </section>
}

function Reader(){
 const w=useWords()
 return <div className="a-shell" data-tone={['/alaya','/exodus'].includes(path)?'night':'paper'}>
   <button className="homecoming" aria-label={w('回到房间','Return to room')} onClick={()=>parent.history.back()}><ArrowLeft size={21} strokeWidth={1.35}/></button>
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
  else parent.location.assign('https://tdwhere123.github.io/tdwhere'+href)
},true)
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('[role="dialog"]:not([inert])'))parent.history.back()
})
