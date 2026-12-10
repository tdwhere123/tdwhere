import { useEffect, useRef } from 'react'
import { useQuiet } from '../hooks'
import { getActiveWashPalette, subscribePigmentMemory } from '../pigmentMemory'

type Drop = {
  x: number
  y: number
  r0: number
  spread: number
  born: number
  life: number
  rgb: string
  alpha: number
  squash: number
  tilt: number
  lumps: [number, number, number][]
}

/**
 * Pointer movement leaves a wet wash that bleeds outward into the paper,
 * darkens at its edge like watercolor, and dries away. No cursor shape.
 * Surfaces laid over the paper (`data-dry`) stay dry: nothing is drawn
 * beneath them.
 */
const dry = (e: PointerEvent) => e.target instanceof Element && e.target.closest('[data-dry]') !== null

const STAMP_SIZE = 96
const MAX_STAMPS = 16
const MAX_DROPS = 72

export default function WetTrail({ tone }: { tone: 'paper' | 'night' }) {
  const ref = useRef<HTMLCanvasElement>(null),
    toneRef = useRef(tone)
  const quiet = useQuiet()
  useEffect(() => {
    toneRef.current = tone
  }, [tone])
  useEffect(() => {
    const canvas = ref.current
    if (canvas) canvas.style.visibility = 'hidden'
    const ctx = canvas?.getContext('2d')
    if (quiet || !matchMedia('(pointer: fine)').matches || !canvas || !ctx)
      return
    const drops: Drop[] = []
    const stamps = new Map<string, HTMLCanvasElement>()
    const getStamp = (color: string): HTMLCanvasElement => {
      const hit = stamps.get(color)
      if (hit) {
        stamps.delete(color)
        stamps.set(color, hit)
        return hit
      }
      if (stamps.size >= MAX_STAMPS) {
        const oldest = stamps.keys().next().value
        if (oldest !== undefined) stamps.delete(oldest)
      }
      const c = document.createElement('canvas')
      c.width = STAMP_SIZE
      c.height = STAMP_SIZE
      const gctx = c.getContext('2d')
      if (gctx) {
        const half = STAMP_SIZE * 0.5
        const g = gctx.createRadialGradient(half, half, 0, half, half, half)
        g.addColorStop(0, `rgba(${color}, 0.54)`)
        g.addColorStop(0.42, `rgba(${color}, 0.66)`)
        g.addColorStop(0.62, `rgba(${color}, 0.82)`)
        g.addColorStop(0.78, `rgba(${color}, 0.34)`)
        g.addColorStop(0.9, `rgba(${color}, 0.1)`)
        g.addColorStop(1, `rgba(${color}, 0)`)
        gctx.fillStyle = g
        gctx.fillRect(0, 0, STAMP_SIZE, STAMP_SIZE)
      }
      stamps.set(color, c)
      return c
    }
    const pickWash = () => {
      const set = getActiveWashPalette(toneRef.current)
      return set[Math.floor(Math.random() * set.length)]
    }
    let raf = 0,
      last: { x: number; y: number; t: number } | null = null,
      rgb = pickWash()
    const resize = () => {
      canvas.width = Math.round(innerWidth * 0.5)
      canvas.height = Math.round(innerHeight * 0.5)
      ctx.setTransform(0.5, 0, 0, 0.5, 0, 0)
    }
    const drop = (x: number, y: number, r0: number, spread: number, alpha: number, life: number) => {
      if (drops.length >= MAX_DROPS) drops.shift()
      drops.push({
        x,
        y,
        r0,
        spread,
        born: performance.now(),
        life,
        rgb,
        alpha,
        squash: 0.7 + Math.random() * 0.5,
        tilt: Math.random() * Math.PI,
        lumps: Array.from({ length: 3 }, () => [
          (Math.random() - 0.5) * 0.9,
          (Math.random() - 0.5) * 0.9,
          0.45 + Math.random() * 0.45,
        ]),
      })
    }
    const frame = (now: number) => {
      raf = 0
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i],
          age = now - d.born
        if (age > d.life) {
          drops.splice(i, 1)
          continue
        }
        const t = age / d.life
        const a = d.alpha * (1 - t) ** 1.6
        if (a < 0.004) continue
        const r = d.r0 + d.spread * (1 - Math.exp(-age / 380))
        const stamp = getStamp(d.rgb)
        ctx.save()
        ctx.globalAlpha = a
        ctx.translate(d.x, d.y)
        ctx.rotate(d.tilt)
        ctx.scale(1, d.squash)
        const mainR = r * 1.25
        ctx.drawImage(stamp, -mainR, -mainR, mainR * 2, mainR * 2)
        for (let j = 0; j < d.lumps.length; j++) {
          const [lx, ly, lr] = d.lumps[j]
          const rr = r * lr * 1.25
          ctx.drawImage(stamp, lx * r - rr, ly * r - rr, rr * 2, rr * 2)
        }
        ctx.restore()
      }
      if (drops.length) {
        raf = requestAnimationFrame(frame)
      } else {
        canvas.style.visibility = 'hidden'
      }
    }
    const wake = () => {
      canvas.style.visibility = 'visible'
      if (!raf) raf = requestAnimationFrame(frame)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || dry(e)) return
      const p = { x: e.clientX, y: e.clientY, t: e.timeStamp }
      if (!last || p.t - last.t > 300) {
        rgb = pickWash()
        last = p
        return
      }
      const dist = Math.hypot(p.x - last.x, p.y - last.y)
      if (dist < 14) return
      const speed = dist / Math.max(8, p.t - last.t)
      const pooled = Math.max(0, 1 - speed * 0.6)
      drop(
        p.x + (Math.random() - 0.5) * 6,
        p.y + (Math.random() - 0.5) * 6,
        4 + pooled * 6,
        14 + pooled * 26 + Math.random() * 10,
        0.07 + pooled * 0.06,
        1300 + pooled * 900,
      )
      last = p
      wake()
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || dry(e)) return
      if (!last) rgb = pickWash()
      drop(e.clientX, e.clientY, 8, 70 + Math.random() * 30, 0.2, 2600)
      wake()
    }
    const unsubMemory = subscribePigmentMemory(() => {
      rgb = pickWash()
    })
    resize()
    addEventListener('resize', resize)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('pointerdown', onDown, { passive: true })
    return () => {
      unsubMemory()
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerdown', onDown)
      stamps.clear()
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      canvas.style.visibility = 'hidden'
    }
  }, [quiet])
  if (quiet) return null
  return (
    <canvas ref={ref} className="a-wet" data-tone={tone} style={{ visibility: 'hidden' }} aria-hidden="true" />
  )
}
