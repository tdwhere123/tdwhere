import { useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useLang } from '@/context/LangContext'
import { Art } from '../../../components/Primitives'
import { heroFrame, homePainting } from '../../../grounds'
import { useQuiet, useWords } from '../../../hooks'
import { centerOf, paint } from '../../../paint/bus'
import { POOL_CHANNEL, replayPoolOverture } from './poolCue'
import PoolOverture from './PoolOverture'
import { caption, poolWeatherAt, type Sky, type Weather } from './poolWeather'
import './pool.css'

const doors = [
  { to: '/projects', zh: '项目', en: 'Projects' },
  { to: '/film', zh: '胶片', en: 'Film' },
  { to: '/blog', zh: '手记', en: 'Notes' },
  { to: '/about', zh: '关于', en: 'About' },
]

function PoolHomeFrame() {
  const [painting] = useState(homePainting)

  return (
    <div className="a-frame" aria-hidden="true">
      <Art
        frame={heroFrame}
        prepared={painting.src}
        relief={painting.relief}
        eager
        channel={POOL_CHANNEL}
        className="a-frame-art"
      />
      <div className="a-frame-haze" />
      <div className="a-frame-veil" />
    </div>
  )
}

function PoolNav() {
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

/**
 * Authentic Era V (9054c72, 2026-10-17):
 * Cubic Square Water Pool on Paper + Rain Overture -> Film-Painted Zhujiajian Sea & 4 Doors.
 */
export default function PoolHomePage() {
  const quiet = useQuiet()
  const w = useWords()
  const [sky, setSky] = useState<Sky>('rain')
  const [weather, setWeather] = useState<Weather>(() => poolWeatherAt(new Date(), 'rain'))

  const ripple = (e: SyntheticEvent<HTMLElement>) => {
    if (quiet) return
    const at = centerOf(e.currentTarget)
    if (at) paint(POOL_CHANNEL, { type: 'pulse', ...at, radius: 0.06, amount: 0.4 })
  }

  const [zh, en] = caption(weather)

  return (
    <div className="a-former-era-pool" data-page="home" data-tone="night">
      <PoolOverture
        sky={sky}
        weather={weather}
        onSkyChange={(next, nextWeather) => {
          setSky(next)
          setWeather(nextWeather)
        }}
      />
      <PoolHomeFrame />
      <PoolNav />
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
          <button
            type="button"
            className="a-weather"
            onClick={replayPoolOverture}
            disabled={quiet}
          >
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
