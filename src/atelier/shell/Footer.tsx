import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react'
import { useLang } from '@/context/LangContext'
import { useWords } from '../hooks'
import { glideTo } from '../motion'

export default function Footer() {
  const w = useWords(),
    { t } = useLang(),
    [status, setStatus] = useState(''),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )
  async function copy() {
    try {
      await navigator.clipboard.writeText(t.meta.email)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus(''), 3000)
  }
  return (
    <footer className="a-footer">
      <div className="a-footer-top">
        <h2>{w('写信给我', 'Write to me')}</h2>
        <div className="a-footer-mail">
          <a href={`mailto:${t.meta.email}`}>
            {t.meta.email}
            <ArrowUpRight size={16} />
          </a>
          <button onClick={copy} aria-label={w('复制邮箱', 'Copy email')}>
            {status === 'copied' ? <Check size={15} /> : <Copy size={15} />}
          </button>
          <small aria-live="polite">
            {status === 'copied'
              ? w('已复制', 'Copied')
              : status === 'error'
                ? w('复制失败，直接点邮箱链接就行。', 'Couldn’t copy—just click the email link.')
                : w('有想法、聊项目，或者随便打个招呼都行。', 'Got an idea, want to talk about a project, or just say hi.')}
          </small>
        </div>
      </div>
      <div className="a-colophon">
        <span>© {new Date().getFullYear()} 阿黄 · tdwhere</span>
        <a href={t.meta.githubUrl} target="_blank" rel="noreferrer">
          GitHub / tdwhere123
        </a>
        <Link to="/playground">{w('其他尝试', 'Other experiments')}</Link>
        <button aria-label={w('回到顶部', 'Back to top')} onClick={() => glideTo(0)}>
          <ArrowUp size={16} />
        </button>
      </div>
    </footer>
  )
}
