import { useEffect, useMemo, useRef, useState } from 'react'
import { heroFrame, homePainting } from '../../../grounds'
import { useWords } from '../../../hooks'
import { paint } from '../../../paint/bus'
import { onPoolReplay, POOL_CHANNEL } from './poolCue'
import type { PoolOvertureHandle } from './poolOverture'
import { caption, lightAt, nextSky, poolWeatherAt, type Sky, type Weather } from './poolWeather'

const SEEN = 'tdwhere:former:pool-overture'

function shouldPlay() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return !sessionStorage.getItem(SEEN)
  } catch {
    return true
  }
}

const css = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`

/**
 * Restored from commit 9054c72 (2026-10-17):
 * A cubic block of water on paper under the visitor's own sky, defaulting to
 * rain falling into the square pool in the center. Touching the water rings it;
 * clicking Enter sinks into the pool onto the film-painted Zhujiajian sea.
 */
export default function PoolOverture({
  sky,
  weather,
  onSkyChange,
}: {
  sky: Sky
  weather: Weather
  onSkyChange: (sky: Sky, weather: Weather) => void
}) {
  const w = useWords()
  const [stage, setStage] = useState<'rest' | 'enter' | 'leave' | 'gone'>(() =>
    shouldPlay() ? 'rest' : 'gone',
  )
  const light = useMemo(() => lightAt(weather), [weather])

  const canvas = useRef<HTMLCanvasElement>(null)
  const handle = useRef<PoolOvertureHandle | undefined>(undefined)
  const weatherRef = useRef(weather)
  const lightRef = useRef(light)
  const skyRef = useRef(sky)
  const onSkyChangeRef = useRef(onSkyChange)

  useEffect(() => {
    skyRef.current = sky
    weatherRef.current = weather
    lightRef.current = light
    onSkyChangeRef.current = onSkyChange
    handle.current?.setSky(weather, light)
  }, [sky, weather, light, onSkyChange])

  useEffect(
    () =>
      onPoolReplay(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const fresh = poolWeatherAt(new Date(), skyRef.current)
        onSkyChangeRef.current(skyRef.current, fresh)
        setStage((s) => (s === 'gone' ? 'rest' : s))
      }),
    [],
  )

  const shown = stage !== 'gone'
  const covered = stage === 'rest' || stage === 'enter'

  useEffect(() => {
    paint(POOL_CHANNEL, { type: 'suspend', value: covered })
    return () => paint(POOL_CHANNEL, { type: 'suspend', value: false })
  }, [covered])

  useEffect(() => {
    if (!shown || !canvas.current) return
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      /* still play; it just may repeat */
    }
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    let cancelled = false
    const leave = () => setStage((s) => (s === 'gone' ? s : 'leave'))

    Promise.all([
      import('./poolOverture'),
      import('../../../paint/images'),
      import('../../../paint/presets'),
    ])
      .then(async ([{ mountPoolOverture }, { loadPainting }, { parseObjectPosition }]) => {
        const painting = await loadPainting(homePainting().src)
        if (cancelled || !canvas.current) return
        handle.current = mountPoolOverture({
          canvas: canvas.current,
          weather: weatherRef.current,
          light: lightRef.current,
          painting: () => painting,
          focus: parseObjectPosition(heroFrame.focus),
          onDone: leave,
        })
      })
      .catch(() => {
        if (!cancelled) setStage('gone')
      })

    const onPointer = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button, a')) return
      handle.current?.touch(e.clientX, e.clientY)
    }
    const onMove = (e: PointerEvent) => handle.current?.stir(e.clientX, e.clientY)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const onReduced = () => {
      if (reduced.matches) setStage('gone')
    }

    addEventListener('pointerdown', onPointer)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('keydown', onKey)
    reduced.addEventListener('change', onReduced)
    return () => {
      cancelled = true
      removeEventListener('pointerdown', onPointer)
      removeEventListener('pointermove', onMove)
      removeEventListener('keydown', onKey)
      reduced.removeEventListener('change', onReduced)
      html.style.overflow = overflow
      handle.current?.destroy()
      handle.current = undefined
    }
  }, [shown])

  useEffect(() => {
    if (stage !== 'leave') return
    const timer = setTimeout(() => setStage('gone'), 900)
    return () => clearTimeout(timer)
  }, [stage])

  if (stage === 'gone') return null

  const enter = () => {
    handle.current?.enter()
    setStage((s) => (s === 'rest' ? 'enter' : s))
  }

  const cycle = () => {
    const next = nextSky(sky)
    const nextW = poolWeatherAt(new Date(), next)
    onSkyChange(next, nextW)
  }

  const [zh, en] = caption(weather)
  const p = light.paper

  return (
    <div
      className="a-overture"
      role="dialog"
      aria-modal="true"
      aria-label={w('纸上方池与落雨', 'Square pool on paper in rain')}
      data-stage={stage}
      data-dark={p[0] * 0.3 + p[1] * 0.6 + p[2] * 0.1 < 0.5 ? '' : undefined}
      style={{ background: css(p) }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="a-overture-foot">
        <p>{w(zh, en)}</p>
        <div className="a-overture-actions">
          <button type="button" onClick={enter} disabled={stage !== 'rest'} autoFocus>
            {w('点击进入', 'Enter')}
          </button>
          <button
            type="button"
            className="a-overture-sky"
            onClick={cycle}
            disabled={stage !== 'rest'}
          >
            {w('换一种天色', 'Shift sky')}
          </button>
        </div>
        <small>{w('点水面可起涟漪 · Esc 跳过', 'Touch the pool for ripples · Esc to skip')}</small>
      </div>
    </div>
  )
}
