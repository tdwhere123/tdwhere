import { useEffect, useRef } from 'react'

const REACH = 110
const paper = ['#f7f3ea', '#f2ede1', '#ece7db', '#f5f0e5', '#e8e6de', '#efeadf', '#e4ebec', '#e7ebe0']

/** Restored from 5f03bc1: brushed pale wash behind the notes panel. */
export default function Wash({ colors = paper }: { colors?: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let raf = 0
    let cancelled = false
    let painted = ''
    const draw = () => {
      raf = 0
      const { width, height } = canvas.getBoundingClientRect()
      const unit = Math.min(devicePixelRatio || 1, 1.15)
      const size = `${Math.round(width * unit)}x${Math.round(height * unit)}`
      if (width < 2 || size === painted) return
      void import('./pondPainter').then(({ paintWash }) => {
        if (cancelled) return
        canvas.width = Math.round(width * unit)
        canvas.height = Math.round(height * unit)
        paintWash(canvas, colors, unit, REACH * unit)
        painted = size
      })
    }
    const ro = new ResizeObserver(() => {
      if (!raf) raf = requestAnimationFrame(draw)
    })
    ro.observe(canvas)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [colors])
  return <canvas ref={ref} className="a-wash" aria-hidden="true" />
}
