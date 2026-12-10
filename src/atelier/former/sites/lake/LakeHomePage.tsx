import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useLang } from '@/context/LangContext'
import { Art } from '../../../components/Primitives'
import { heroFrame, homePainting } from '../../../grounds'
import { useQuiet, useWords } from '../../../hooks'
import { centerOf, paint } from '../../../paint/bus'
import { islandSky } from './island/state'
import LakeOverture from './LakeOverture'
import { paintingLight } from './light'
import { replayOverture } from './overtureCue'
import { caption, sessionClock, weatherNow } from './weather'
import './lake.css'

const CHANNEL = 'former-lake-home'

const doors = [
  { to: '/projects', zh: '项目', en: 'Projects' },
  { to: '/film', zh: '胶片', en: 'Film' },
  { to: '/blog', zh: '手记', en: 'Notes' },
  { to: '/about', zh: '关于', en: 'About' },
]

function LakeHomeFrame() {
  const frame = useRef<HTMLDivElement>(null)
  const [painting] = useState(homePainting)

  useEffect(() => {
    const clock = sessionClock()
    const tick = () => {
      if (document.hidden) return
      const value = paintingLight(islandSky(clock, Date.now()))
      paint(CHANNEL, { type: 'light', value })
      frame.current?.style.setProperty('--a-home-exposure', String(0.45 + value.exposure * 0.55))
    }
    tick()
    const timer = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  return (
    <div ref={frame} className="a-frame" aria-hidden="true">
      <Art
        frame={heroFrame}
        prepared={painting.src}
        relief={painting.relief}
        eager
        channel={CHANNEL}
        className="a-frame-art"
      />
      <div className="a-frame-haze" />
      <div className="a-frame-veil" />
    </div>
  )
}

function LakeNav() {
  const w = useWords()
  const { lang, setLang, t } = useLang()
  const [open, setOpen] = useState(false)

  return (
    <header className="a-nav" data-open={open}>
      <span className="a-brand" aria-hidden="true">
        tdwhere<span>.</span>
      </span>
      <span className="a-nav-note" aria-hidden="true" />
      <button
        type="button"
        className="a-menu-trigger"
        aria-expanded={open}
        aria-label={w(open ? '关闭导航' : '打开导航', open ? 'Close navigation' : 'Open navigation')}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav aria-label={w('主导航', 'Main navigation')}>
        {doors.map((d) => (
          <Link key={d.to} to={d.to} onClick={() => setOpen(false)}>
            {w(d.zh, d.en)}
          </Link>
        ))}
        <a href={t.meta.githubUrl} target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
        <div className="a-language" role="group" aria-label="Language / 语言">
          <button type="button" aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>
            中
          </button>
          <span>/</span>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            EN
          </button>
        </div>
      </nav>
    </header>
  )
}

/** Authentic Era V (2c68f51, 2026-10-23) full-page Aerator & Coot Lake Overture + 4-Door Homepage. */
export default function LakeHomePage() {
  const quiet = useQuiet()
  const w = useWords()
  const [weather, setWeather] = useState(() => weatherNow(sessionClock()))

  useEffect(() => {
    const timer = setInterval(() => setWeather(weatherNow(sessionClock())), 5000)
    return () => clearInterval(timer)
  }, [])

  const ripple = (e: SyntheticEvent<HTMLElement>) => {
    if (quiet) return
    const at = centerOf(e.currentTarget)
    if (at) paint(CHANNEL, { type: 'pulse', ...at, radius: 0.06, amount: 0.4 })
  }

  const [zh, en] = caption(weather)

  return (
    <div className="a-shell a-former-era-lake" data-page="home" data-tone="night">
      <LakeOverture />
      <LakeHomeFrame />
      <LakeNav />
      <main id="content">
        <div className="a-home">
          <h1 className="a-signature">
            阿黄
            <span>tdwhere</span>
          </h1>
          <nav className="a-doors" aria-label={w('入口', 'Ways in')}>
            {doors.map((door, i) => (
              <Link
                key={door.to}
                to={door.to}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') ripple(e)
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) ripple(e)
                }}
                onPointerDown={(e) => {
                  if (e.pointerType !== 'mouse') ripple(e)
                }}
              >
                <small>{String(i + 1).padStart(2, '0')}</small>
                <span>{w(door.zh, door.en)}</span>
              </Link>
            ))}
          </nav>
          <button type="button" className="a-weather" onClick={replayOverture} disabled={quiet}>
            {w(zh, en)}
            <small>
              {quiet
                ? w('已开启减少动态效果', 'Reduced motion is on')
                : w('去看一会儿', 'Watch a while')}
            </small>
          </button>
        </div>
      </main>
    </div>
  )
}
