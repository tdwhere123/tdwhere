import { useEffect, useRef, useState } from 'react'
import { useWords } from '../../../hooks'

const SEEN = 'tdwhere:former:pond-overture'

function shouldPlay(forcePlay: boolean) {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (forcePlay) return true
  try {
    return !sessionStorage.getItem(SEEN)
  } catch {
    return true
  }
}

/**
 * Restored from 5f03bc1: rain on painted water around a small square opening.
 * Uses its own sessionStorage key (`tdwhere:former:pond-overture`) and supports
 * replay via `replayKey`.
 */
export default function PondOverture({ replayKey = 0 }: { replayKey?: number }) {
  const w = useWords()
  const [stage, setStage] = useState<'rest' | 'enter' | 'leave' | 'gone'>(() =>
    shouldPlay(replayKey > 0) ? 'rest' : 'gone',
  )
  const canvas = useRef<HTMLCanvasElement>(null)
  const shown = stage !== 'gone'

  useEffect(() => {
    if (!shown || !canvas.current) return
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      /* ignore storage errors */
    }
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    let handle: { enter(x?: number, y?: number): void; destroy(): void } | undefined
    let cancelled = false
    const leave = () => setStage((s) => (s === 'gone' ? s : 'leave'))
    Promise.all([import('./overture'), import('./pondPainter')])
      .then(([{ mountOverture }, painter]) => {
        if (cancelled || !canvas.current) return
        const probe = document.createElement('canvas').getContext('webgl2')
        if (!probe) {
          setStage('gone')
          return
        }
        probe.getExtension('WEBGL_lose_context')?.loseContext()
        const portrait = matchMedia('(max-width: 850px)').matches
        handle = mountOverture({
          canvas: canvas.current,
          onDone: leave,
          water: painter.paintedWater(portrait),
          painting: () => painter.paintedSource('pond', portrait),
        })
      })
      .catch(() => setStage('gone'))

    const enter = (x?: number, y?: number) => {
      handle?.enter(x, y)
      setStage((s) => (s === 'rest' ? 'enter' : s))
    }
    const onPointer = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-former-bar]')) return
      enter(e.clientX, e.clientY)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
      else if (!e.metaKey && !e.ctrlKey && !e.altKey) enter()
    }
    const onWheel = () => enter()
    addEventListener('pointerdown', onPointer)
    addEventListener('keydown', onKey)
    addEventListener('wheel', onWheel, { passive: true })
    addEventListener('touchmove', onWheel, { passive: true })
    return () => {
      cancelled = true
      removeEventListener('pointerdown', onPointer)
      removeEventListener('keydown', onKey)
      removeEventListener('wheel', onWheel)
      removeEventListener('touchmove', onWheel)
      html.style.overflow = overflow
      handle?.destroy()
    }
  }, [shown])

  useEffect(() => {
    if (stage !== 'leave') return
    const timer = setTimeout(() => setStage('gone'), 900)
    return () => clearTimeout(timer)
  }, [stage])

  if (stage === 'gone') return null
  return (
    <div className="a-overture" data-stage={stage} aria-hidden="true">
      <canvas ref={canvas} />
      <p>
        <span>{w('雨正在下。', 'It is raining.')}</span>
        {w('轻触，让雨落进那个口子', 'Touch to let the rain fall in')}
        <small>{w('Esc 跳过', 'Esc to skip')}</small>
      </p>
    </div>
  )
}
