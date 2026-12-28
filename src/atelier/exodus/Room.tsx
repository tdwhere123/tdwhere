import { useEffect, useRef, useState } from 'react'
import { AppWindow, RotateCcw } from 'lucide-react'
import { useWords } from '../hooks'
import type { createSession } from './session'

type RoomProps = { session: ReturnType<typeof createSession>, scene: 'proof' | 'approval' | 'review' }

export function Room(props: RoomProps) {
  const w = useWords()
  return <Workspace key={w('zh', 'en')} {...props} />
}

function Workspace({ session, scene }: RoomProps) {
  const w = useWords()
  const frame = useRef<HTMLIFrameElement>(null)
  const resume = useRef<HTMLButtonElement>(null)
  const [maximized, setMaximized] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [closed, setClosed] = useState(false)
  const expanded = maximized && !minimized
  const [attempt, retry] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const ready = state === 'ready'
  useEffect(() => {
    if (closed) return
    const element = frame.current!
    const client = element.contentWindow!
    const controller = new AbortController()
    const { signal } = controller
    let timeout = 0
    const failed = () => { if (!signal.aborted) setState('failed') }
    window.addEventListener('message', e => {
      if (e.source !== client) return
      if (e.data === 'exodus:ready') {
        clearTimeout(timeout)
        setState('ready')
      }
      if (e.data === 'exodus:exit') setMaximized(false)
      if (e.data === 'exodus:toggleMaximize') setMaximized(value => !value)
      if (e.data === 'exodus:minimize') setMinimized(true)
      if (e.data === 'exodus:close') {
        setMaximized(false)
        setClosed(true)
        setState('loading')
      }
    }, { signal })
    const load = () => session().then(html => {
      if (signal.aborted) return
      const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh'
      element.srcdoc = html.replace('<html lang="zh">', '<html lang="' + lang + '" data-scene="' + scene + '">')
      timeout = window.setTimeout(failed, 60000)
    }).catch(failed)
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        void load()
      }
    }, { rootMargin: '180px' })
    if (scene === 'proof' || attempt) void load()
    else observer.observe(element)
    return () => {
      controller.abort()
      observer.disconnect()
      clearTimeout(timeout)
    }
  }, [attempt, scene, session, closed])

  useEffect(() => {
    if (closed || minimized) resume.current?.focus({ preventScroll: true })
    if (ready) frame.current?.contentWindow?.postMessage({ type: 'exodus:maximized', value: expanded }, '*')
  }, [closed, minimized, ready, expanded])

  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMaximized(false)
        frame.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [expanded])

  function reopen() {
    if (closed) {
      setClosed(false)
      retry(n => n + 1)
    } else {
      setMinimized(false)
      requestAnimationFrame(() => frame.current?.focus({ preventScroll: true }))
    }
  }
  const title = scene === 'proof' ? w('研究对话与事项', 'Conversation and matters')
    : scene === 'approval' ? w('数据核对与审批', 'Data and approval') : w('论文讨论与手稿', 'Discussion and manuscript')

  return (
    <section className="x-demo" data-scene={scene} data-expanded={expanded || undefined} aria-label={title}>
      {(closed || minimized) && (
        <button className="x-resume" ref={resume} onClick={reopen}>
          <AppWindow size={18} aria-hidden="true" />
          {closed ? w('重新打开 Exodus', 'Reopen Exodus') : w('还原 Exodus', 'Restore Exodus')}
        </button>
      )}
      {!closed && <div className="x-window" hidden={minimized}>
        <iframe ref={frame} title={'Exodus · ' + title}
          sandbox="allow-scripts" data-ready={ready || undefined} />
        {!ready && <div className="x-load" role="status">
          {state === 'loading' ? w('正在打开 Exodus…', 'Opening Exodus…') :
            <button onClick={() => { setState('loading'); retry(n => n + 1) }}>
              <RotateCcw size={16} />{w('重新载入工作区', 'Reload workspace')}
            </button>}
        </div>}
      </div>}
    </section>
  )
}
