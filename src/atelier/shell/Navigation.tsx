import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { AudioLines, Menu, X } from 'lucide-react'
import { useLang } from '@/context/LangContext'
import { useWords } from '../hooks'
import { toggleSoundscape, useSoundscape } from '../soundscape'
export default function Navigation() {
  const w = useWords(),
    { lang, setLang, t } = useLang(),
    sound = useSoundscape(),
    [open, setOpen] = useState(false),
    button = useRef<HTMLButtonElement>(null),
    header = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !header.current?.contains(e.target))
        setOpen(false)
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside)
    }
  }, [open])
  return (
    <header className="a-nav" data-open={open} ref={header}>
      <a
        className="a-skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('content')?.focus()
          document.getElementById('content')?.scrollIntoView()
        }}
      >
        {w('跳到正文', 'Skip to content')}
      </a>
      <Link className="a-brand" to="/" aria-label={w('阿黄 tdwhere，回到首页', '阿黄 tdwhere, home')}>
        <strong>阿黄</strong>
        <span>tdwhere</span>
      </Link>
      <button
        className="a-menu-trigger"
        ref={button}
        aria-expanded={open}
        aria-controls="atelier-navigation"
        aria-label={w(
          open ? '关闭导航' : '打开导航',
          open ? 'Close navigation' : 'Open navigation',
        )}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav id="atelier-navigation" aria-label={w('主导航', 'Main navigation')}>
        {[
          ['/', w('首页', 'Home')],
          ['/projects', w('项目', 'Projects')],
          ['/film', w('胶片', 'Film')],
          ['/blog', w('手记', 'Notes')],
          ['/former', w('旧址', 'Former sites')],
          ['/about', w('关于', 'About')],
        ].map(([to, label]) => (
          <NavLink
            end={to === '/'}
            key={to}
            to={to}
            onClick={() => setOpen(false)}
          >
            <span className="a-flip" data-text={label}>
              <span>{label}</span>
            </span>
          </NavLink>
        ))}
        <a href={t.meta.githubUrl} target="_blank" rel="noreferrer">
          <span className="a-flip" data-text="GitHub">
            <span>GitHub</span>
          </span>
        </a>
        {sound.supported && (
          <button
            type="button"
            className="a-sound-toggle"
            aria-pressed={sound.enabled}
            aria-label={w(
              sound.enabled ? '关闭环境海浪声' : '开启环境海浪声',
              sound.enabled ? 'Mute ambient sea sound' : 'Enable ambient sea sound',
            )}
            title={w(
              sound.enabled ? '关闭海浪与触感声' : '开启海浪与触感声',
              sound.enabled ? 'Mute coastal soundscape' : 'Enable coastal soundscape',
            )}
            onClick={() => void toggleSoundscape()}
          >
            <AudioLines size={15} aria-hidden="true" />
          </button>
        )}
        <div className="a-language" role="group" aria-label="Language / 语言">
          <button aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>
            中
          </button>
          <span>/</span>
          <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            EN
          </button>
        </div>
      </nav>
    </header>
  )
}
