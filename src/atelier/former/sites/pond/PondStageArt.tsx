import { useEffect, useRef, useState } from 'react'
import { useQuiet } from '../../../hooks'
import { mountPaint } from '../../../paint/engine'
import type { PaintPreset } from '../../../paint/presets'
import { layerCount, paintedSource, paintedStill } from './pondPainter'

const POND_PRESET: PaintPreset = {
  mode: 'smear',
  strokeAngle: 0.04,
  directionBias: 0.45,
  strokeLength: 0.012,
  impasto: 1.05,
  dabScale: 1.1,
  brushRadius: 0.06,
  gain: [0.85, 0, 0.08],
  anisotropy: [1, 0.7],
  decay: [0.994, 0.97, 0.99],
  diffusion: [0.16, 0.1],
  glaze: [1, 1, 1],
  scrollGlaze: [1, 1, 1],
  accent: [1, 0.9, 0.7],
  ground: [0.95, 0.93, 0.87],
  lightFrom: [-0.6, 0.8],
  lightTo: [0.6, 0.5],
  drift: 0.8,
}

/**
 * Mounts the 5-layer Monet pond painting (rain, night, dawn, day, dusk) through
 * the WebGL2 paint engine on the given channel, with an automatic static still fallback.
 */
export default function PondStageArt({
  channel,
  sceneIndex,
}: {
  channel: string
  sceneIndex: number
}) {
  const quiet = useQuiet()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(
    () => quiet || typeof WebGL2RenderingContext === 'undefined',
  )
  const [stills, setStills] = useState<Record<number, string>>({})
  const totalLayers = layerCount('pond')
  const activeLayer = Math.max(0, Math.min(totalLayers - 1, Math.round(sceneIndex)))

  useEffect(() => {
    if (!fallback) return
    let cancelled = false
    const portrait = matchMedia('(max-width: 850px)').matches
    void paintedStill('pond', portrait, activeLayer)
      .then((url) => {
        if (!cancelled) {
          setStills((prev) => (prev[activeLayer] === url ? prev : { ...prev, [activeLayer]: url }))
        }
      })
      .catch(() => {
        /* Keep calm ground fallback if blob encoding is unavailable */
      })
    return () => {
      cancelled = true
    }
  }, [fallback, activeLayer])

  useEffect(() => {
    if (fallback || quiet) return
    const canvas = canvasRef.current
    if (!canvas) return
    const surface = canvas.parentElement ?? canvas
    const portrait = matchMedia('(max-width: 850px)').matches
    let engine: ReturnType<typeof mountPaint>
    try {
      engine = mountPaint({
        canvas,
        layers: totalLayers,
        layer: (i: number) => paintedSource('pond', portrait, i),
        preset: POND_PRESET,
        surface,
        channel,
        onLost: () => setFallback(true),
      })
    } catch {
      queueMicrotask(() => setFallback(true))
      return
    }
    return () => engine.destroy()
  }, [channel, fallback, quiet, totalLayers])

  if (fallback) {
    const src = stills[activeLayer] ?? stills[0]
    return src ? (
      <img src={src} alt="" aria-hidden="true" className="a-art a-stage-art" />
    ) : (
      <div className="a-art a-stage-art" aria-hidden="true" />
    )
  }

  return <canvas ref={canvasRef} className="a-art a-stage-art" aria-hidden="true" />
}
