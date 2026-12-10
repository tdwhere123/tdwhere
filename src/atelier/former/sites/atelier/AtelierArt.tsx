import { useEffect, useRef, useState } from 'react'
import { useNarrow, useQuiet } from '../../../hooks'
import { evidence } from '../../../model'
import type { ArtName, PaintIntensity, PaintPreset } from '../../../paint/presets'

type Hsl = [number, number, number]
type Rng = () => number

/** Historical c5fb0c6 recipe: a painting described as fields over normalized (x, y), y pointing down. */
type Recipe = {
  ground: string
  color: (x: number, y: number, r: Rng) => string
  angle: (x: number, y: number, r: Rng) => number
  density: (x: number, y: number) => number
  highlights?: (r: Rng) => [number, number, string] | null
  accents?: (ctx: CanvasRenderingContext2D, w: number, h: number, r: Rng) => void
}

function rng(seed: number): Rng {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hsl(hex: string): Hsl {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h =
    max === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4
  return [h * 60, s, l]
}

const hslCache = new Map<string, Hsl>()
function jitter(hex: string, r: Rng, amount = 1): Hsl {
  let c = hslCache.get(hex)
  if (!c) {
    c = hsl(hex)
    hslCache.set(hex, c)
  }
  const h = c[0] + (r() - 0.5) * 16 * amount
  const s = Math.min(1, Math.max(0, c[1] + (r() - 0.5) * 0.12 * amount))
  const l = Math.min(0.97, Math.max(0.03, c[2] + (r() - 0.5) * 0.09 * amount))
  return [h, s, l]
}

const pick = <T,>(list: T[], r: Rng) => list[Math.floor(r() * list.length)]
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function stroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  color: Hsl,
  alpha: number,
  r: Rng,
) {
  const dx = Math.cos(angle) * length * 0.5
  const dy = Math.sin(angle) * length * 0.5
  const nx = -Math.sin(angle)
  const ny = Math.cos(angle)
  const bend = (r() - 0.5) * width * 0.9
  const bristles = Math.max(3, Math.min(7, Math.round(width / 5)))
  ctx.lineCap = 'round'
  for (let i = 0; i < bristles; i++) {
    const t = i / (bristles - 1) - 0.5
    const o = t * width * 0.85
    const l = color[2] + (r() - 0.5) * 0.08
    const s = color[1] * (0.85 + r() * 0.3)
    ctx.strokeStyle = `hsla(${color[0]},${s * 100}%,${l * 100}%,${alpha * (0.65 + r() * 0.35)})`
    ctx.lineWidth = (width / bristles) * (1.6 + r() * 0.6)
    const edge = 1 - t * t * 2.4
    const head = Math.max(0.2, edge * (0.8 + r() * 0.25))
    const tail = Math.max(0.15, edge * (0.6 + r() * 0.4))
    ctx.beginPath()
    ctx.moveTo(x - dx * head + nx * o, y - dy * head + ny * o)
    ctx.quadraticCurveTo(
      x + nx * (o + bend),
      y + ny * (o + bend),
      x + dx * tail + nx * o,
      y + dy * tail + ny * o,
    )
    ctx.stroke()
  }
}

const horizon = 0.4
const vanish: [number, number] = [0.92, 0.38]

function furrowOf(x: number, y: number) {
  const k = (Math.atan2(y - vanish[1], x - vanish[0]) * 26) / Math.PI
  const index = Math.floor(k)
  return { index, phase: k - index }
}

/** A handwritten line: a wavering pen trace broken into words. */
function scribble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  end: number,
  size: number,
  color: string,
  r: Rng,
) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  while (x < end) {
    const word = size * (2.5 + r() * 6)
    const c = jitter(color, r, 0.4)
    ctx.strokeStyle = `hsla(${c[0]},${c[1] * 100}%,${c[2] * 100}%,${0.62 + r() * 0.25})`
    ctx.lineWidth = size * (0.16 + r() * 0.1)
    ctx.beginPath()
    let px = x
    let py = y
    let phase = r() * 6
    ctx.moveTo(px, py)
    while (px < Math.min(end, x + word)) {
      const step = size * (0.5 + r() * 0.7)
      phase += 0.9 + r() * 1.6
      const lift = r() < 0.12 ? -size * (0.5 + r() * 0.4) : 0
      const nx = px + step
      const ny = y + Math.sin(phase) * size * (0.12 + r() * 0.3) + lift
      ctx.quadraticCurveTo(px + step * 0.5, (py + ny) / 2 + (r() - 0.5) * size * 0.6, nx, ny)
      px = nx
      py = ny
    }
    ctx.stroke()
    x += word + size * (0.8 + r() * 1.2)
  }
}

/** Verbatim c5fb0c6 procedural painting recipes. */
const recipes: Record<ArtName, Recipe> = {
  landscape: {
    ground: '#efe8da',
    color(x, y, r) {
      const river = Math.abs(y - (0.8 + Math.sin(x * 5.5 + 1) * 0.05))
      if (y > 0.66 && river < 0.035) {
        return pick(['#cfdbe0', '#e9ece4', '#b8c9d3', '#f3efe2'], r)
      }
      if (y < 0.5) {
        return pick(
          y < 0.3
            ? ['#f3e6c7', '#f0dcb0', '#e7e3ea', '#f6efd9', '#e9d1a4']
            : ['#efe2c6', '#dcd6e4', '#f2e5c4', '#cfd3e3'],
          r,
        )
      }
      if (y < 0.62) {
        return pick(['#8e97b8', '#a3a1c1', '#7d8aa9', '#b5b3c8', '#6f8199'], r)
      }
      return r() < 0.025
        ? pick(['#a6613f', '#b0664a'], r)
        : pick(['#8f9a6b', '#7a8762', '#b0a879', '#879272', '#c4bb8e', '#6d7b5c'], r)
    },
    angle(_x, y, r) {
      if (y < 0.5) return 0.2 + (r() - 0.5) * 1.3
      if (y < 0.66) return (r() - 0.5) * 0.25
      return -1.2 + (r() - 0.5) * 0.9
    },
    density: (x, y) =>
      Math.min(1, smooth(0.02, 0.6, x) * 0.85 + smooth(0.45, 0.9, y) * 0.5 + 0.08),
    highlights: (r) =>
      r() < 0.5
        ? [0.35 + r() * 0.65, r() * 0.45, pick(['#fbf3dc', '#fff7e4', '#f5e2b4'], r)]
        : [0.3 + r() * 0.7, 0.76 + r() * 0.1, pick(['#f7f5ee', '#e4eef0'], r)],
  },
  pigment: {
    ground: '#17242c',
    color(x, y, r) {
      const olive = smooth(0.45, 0.95, x) * smooth(0.35, 0.9, y)
      if (r() < olive * 0.8) {
        return pick(['#3d4a33', '#4f5a3a', '#34422f', '#5b6341'], r)
      }
      return pick(['#1d3240', '#243a47', '#2c4150', '#1a2a33', '#33495a', '#151d22'], r)
    },
    angle: (x, y, r) => 0.5 + Math.sin(x * 3 + y * 2.2) * 0.7 + (r() - 0.5) * 0.5,
    density: () => 0.92,
    highlights(r) {
      if (r() < 0.2) {
        return [r(), r(), pick(['#9fb3b8', '#7f989f', '#b8b69a'], r)]
      }
      if (r() < 0.55) return null
      const e = pick(
        evidence.filter((n) => n.current),
        r,
      )
      const a = r() * Math.PI * 2
      const d = Math.abs(r() + r() - 1) * 0.12
      return [
        e.x + Math.cos(a) * d,
        e.y + Math.sin(a) * d * 0.7,
        pick(['#e7c982', '#f3dfa8', '#c9a55f', '#d8b36e'], r),
      ]
    },
  },
  construction: {
    ground: '#efe6d3',
    color(x, y, r) {
      if (y < horizon) {
        return pick(
          y < horizon - 0.12
            ? ['#eee2c4', '#f3e9d2', '#e6d3aa', '#e0d8cc', '#f0dcae']
            : ['#e9cf98', '#f0dcae', '#dcc7a4', '#e6c58a'],
          r,
        )
      }
      const furrow = furrowOf(x, y)
      if (furrow.phase < 0.16) return pick(['#4a3c30', '#5a4636', '#3f352d'], r)
      const warm = furrow.index % 3
      return warm === 0
        ? pick(['#a4623c', '#9a5a3a', '#b3713f'], r)
        : pick(['#c89a4f', '#d6ae63', '#caa05a', '#e0bb72', '#bf8a48'], r)
    },
    angle(x, y, r) {
      if (y < horizon) return (r() - 0.5) * 0.5
      return Math.atan2(vanish[1] - y, vanish[0] - x) + (r() - 0.5) * 0.06
    },
    density: (x, y) =>
      y < horizon ? 0.28 + smooth(0.35, 1, x) * 0.35 : 0.5 + smooth(0, 0.6, x) * 0.5,
    accents(ctx, w, h, r) {
      for (let i = 0; i < 8; i++) {
        const t = i / 7
        const depth = 1 - t * 0.78
        const x = (0.28 + t * 0.52) * w
        const baseY = h * (0.94 - t * (0.94 - horizon - 0.03))
        const post = h * 0.16 * depth
        stroke(
          ctx,
          x,
          baseY - post / 2,
          -Math.PI / 2 + (r() - 0.5) * 0.08,
          post,
          8 * depth + 3,
          jitter('#2f2923', r, 0.4),
          0.85,
          r,
        )
      }
    },
  },
  manuscript: {
    ground: '#f4efe4',
    color: (_x, _y, r) => pick(['#ebe3d3', '#e2d8c6', '#d9d2c4', '#efe7d8', '#e6dccb'], r),
    angle: (_x, _y, r) => (r() - 0.5) * 0.18,
    density: (x, y) => 0.25 + smooth(0.3, 0.9, x) * 0.45 + smooth(0.6, 1, y) * 0.2,
    accents(ctx, w, h, r) {
      const size = Math.min(w, h) * 0.022
      for (let row = 0; row < 10; row++) {
        const y = h * (0.2 + row * 0.068) + (r() - 0.5) * size * 0.5
        const start = w * (0.5 + r() * 0.03)
        const end = row === 9 ? start + w * 0.14 : w * (0.84 + r() * 0.08)
        scribble(ctx, start, y, end, size, '#26324a', r)
      }
      ctx.lineCap = 'round'
      for (let i = 0; i < 3; i++) {
        const c = jitter('#a4483a', r, 0.5)
        ctx.strokeStyle = `hsla(${c[0]},${c[1] * 100}%,${c[2] * 100}%,0.78)`
        ctx.lineWidth = size * (0.22 + r() * 0.12)
        const x = w * (0.47 + r() * 0.02)
        const y0 = h * (0.2 + i * 0.22)
        ctx.beginPath()
        ctx.moveTo(x, y0)
        ctx.quadraticCurveTo(x - size * 0.8, y0 + h * 0.07, x + size * 0.2, y0 + h * 0.15)
        ctx.stroke()
      }
      const c = jitter('#b85c4a', r, 0.4)
      ctx.strokeStyle = `hsla(${c[0]},${c[1] * 100}%,${c[2] * 100}%,0.7)`
      ctx.lineWidth = size * 0.2
      ctx.beginPath()
      ctx.ellipse(w * 0.72, h * (0.2 + 4 * 0.068), w * 0.07, size * 1.1, -0.04, 0.3, Math.PI * 2.1)
      ctx.stroke()
    },
  },
}

/** Verbatim c5fb0c6 PaintPresets for the four atelier paintings. */
const ATELIER_PRESETS: Record<ArtName, PaintPreset> = {
  landscape: {
    mode: 'smear',
    strokeAngle: -0.12,
    directionBias: 0.35,
    strokeLength: 0.011,
    impasto: 1,
    dabScale: 1,
    brushRadius: 0.075,
    gain: [1.7, 0, 0.3],
    anisotropy: [1, 1],
    decay: [0.993, 0.97, 0.992],
    diffusion: [0.18, 0.1],
    glaze: [1, 1, 1],
    scrollGlaze: [1, 0.86, 0.74],
    accent: [1, 0.9, 0.7],
    ground: [0.95, 0.93, 0.87],
    lightFrom: [-0.65, 0.75],
    lightTo: [0.75, 0.25],
    drift: 1,
  },
  pigment: {
    mode: 'recall',
    strokeAngle: 0.55,
    directionBias: 0.2,
    strokeLength: 0.009,
    impasto: 0.85,
    dabScale: 1.25,
    brushRadius: 0.06,
    gain: [0.45, 1.2, 0],
    anisotropy: [1, 1],
    decay: [0.985, 0.9935, 0.99],
    diffusion: [0.12, 0.05],
    glaze: [1, 1, 1],
    scrollGlaze: [0.9, 0.95, 1.06],
    accent: [1, 0.84, 0.52],
    ground: [0.12, 0.17, 0.2],
    lightFrom: [0.5, 0.8],
    lightTo: [-0.4, 0.5],
    drift: 0.7,
  },
  construction: {
    mode: 'lanes',
    strokeAngle: 0,
    directionBias: 0.8,
    strokeLength: 0.017,
    impasto: 1.15,
    dabScale: 0.85,
    brushRadius: 0.05,
    gain: [1.1, 0, 1.4],
    anisotropy: [1, 0.12],
    decay: [0.99, 0.97, 0.9965],
    diffusion: [0.08, 0.05],
    glaze: [1, 1, 1],
    scrollGlaze: [1.04, 0.92, 0.8],
    accent: [1, 0.86, 0.6],
    ground: [0.87, 0.76, 0.56],
    lightFrom: [-0.8, 0.5],
    lightTo: [0.8, 0.45],
    drift: 0.6,
  },
  manuscript: {
    mode: 'ink',
    strokeAngle: 1.1,
    directionBias: 0.3,
    strokeLength: 0.007,
    impasto: 0.7,
    dabScale: 1.4,
    brushRadius: 0.035,
    gain: [0.25, 0.8, 0],
    anisotropy: [1, 1],
    decay: [0.985, 0.9988, 0.99],
    diffusion: [0.1, 0.32],
    glaze: [1, 1, 1],
    scrollGlaze: [1.02, 0.96, 0.92],
    accent: [0.1, 0.14, 0.2],
    ground: [0.96, 0.94, 0.89],
    lightFrom: [0.7, 0.8],
    lightTo: [-0.2, 0.6],
    drift: 0.5,
  },
}

function atelierPresetFor(name: ArtName, intensity: PaintIntensity = 'full'): PaintPreset {
  const p = ATELIER_PRESETS[name]
  if (intensity === 'full') return p
  return {
    ...p,
    brushRadius: p.brushRadius * 0.8,
    gain: [p.gain[0] * 0.45, p.gain[1] * 0.45, p.gain[2] * 0.4],
    impasto: p.impasto * 0.8,
    drift: p.drift * 0.5,
  }
}

const passes = [
  { width: 80, length: 190, count: 380, alpha: 0.4, jitter: 0.5 },
  { width: 40, length: 105, count: 1500, alpha: 0.75, jitter: 0.9 },
  { width: 22, length: 58, count: 2600, alpha: 0.88, jitter: 1.1 },
]

function paintAtelierRecipe(name: ArtName, width: number, height: number): HTMLCanvasElement {
  const recipe = recipes[name]
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const r = rng(name.length * 7919 + width)
  ctx.fillStyle = recipe.ground
  ctx.fillRect(0, 0, width, height)
  const area = (width * height) / (1600 * 1000)
  const unit = Math.min(width, height) / 1000
  for (const pass of passes) {
    const count = Math.round(pass.count * area)
    for (let i = 0; i < count; i++) {
      const x = r()
      const y = r()
      const d = recipe.density(x, y)
      if (r() > d) continue
      const sparse = d < 0.45
      stroke(
        ctx,
        x * width,
        y * height,
        recipe.angle(x, y, r),
        pass.length * unit * (0.6 + r() * 0.8),
        pass.width * unit * (0.7 + r() * 0.6) * (sparse ? 0.7 : 1),
        jitter(recipe.color(x, y, r), r, pass.jitter),
        pass.alpha * (sparse ? 0.55 : 1),
        r,
      )
    }
  }
  recipe.accents?.(ctx, width, height, r)
  if (recipe.highlights) {
    for (let i = 0; i < Math.round(900 * area); i++) {
      const h = recipe.highlights(r)
      if (!h) continue
      stroke(
        ctx,
        h[0] * width,
        h[1] * height,
        (r() - 0.5) * 1.2,
        (6 + r() * 12) * unit,
        (4 + r() * 5) * unit,
        jitter(h[2], r, 0.5),
        0.9,
        r,
      )
    }
  }
  return canvas
}

const sources = new Map<string, HTMLCanvasElement>()

function paintedSource(name: ArtName, portrait: boolean): HTMLCanvasElement {
  const key = `${name}:${portrait}`
  let canvas = sources.get(key)
  if (!canvas) {
    canvas = portrait ? paintAtelierRecipe(name, 720, 960) : paintAtelierRecipe(name, 1200, 750)
    sources.set(key, canvas)
  }
  return canvas
}

const stills = new Map<string, Promise<string>>()

function paintedStill(name: ArtName, portrait: boolean): Promise<string> {
  const key = `${name}:${portrait}`
  let url = stills.get(key)
  if (!url) {
    url = new Promise<string>((resolve) => {
      const src = paintedSource(name, portrait)
      src.toBlob(
        (blob) => {
          if (blob) resolve(URL.createObjectURL(blob))
          else resolve(src.toDataURL('image/png'))
        },
        'image/webp',
        0.9,
      )
    })
    stills.set(key, url)
  }
  return url
}

function whenIdle(fn: () => void, soon: boolean) {
  if ('requestIdleCallback' in window) {
    const id = requestIdleCallback(fn, { timeout: soon ? 150 : 900 })
    return () => cancelIdleCallback(id)
  }
  const id = setTimeout(fn, 120)
  return () => clearTimeout(id)
}

/**
 * Self-contained historical `<AtelierArt />` from commit `c5fb0c6`.
 * Paints the four authentic Canvas2D oil recipes (`landscape`, `pigment`,
 * `construction`, `manuscript`) and drives them through WebGL2 `mountPaint`,
 * falling back cleanly to the painted still image when WebGL2 or motion is off.
 */
export function AtelierArt({
  name = 'landscape',
  className = '',
  eager = false,
  channel,
  intensity = 'full',
}: {
  name?: ArtName
  className?: string
  eager?: boolean
  channel?: string
  intensity?: PaintIntensity
}) {
  const portrait = useNarrow()
  const quiet = useQuiet()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'pending' | 'live' | 'still'>('pending')
  const [still, setStill] = useState<string | null>(null)
  const key = `${name}:${portrait}:${quiet}`

  useEffect(() => {
    let handle: { destroy(): void } | undefined
    let cancelIdle: (() => void) | undefined
    let cancelled = false
    let visible = eager || !('IntersectionObserver' in window)
    let started = false
    const surface = canvas.current?.parentElement

    const fallBack = async () => {
      const url = await paintedStill(name, portrait)
      if (cancelled) return
      setStill(url)
      setMode('still')
    }

    const start = async () => {
      if (cancelled) return
      if (quiet || !canvas.current || !surface) {
        await fallBack()
        return
      }
      try {
        const { mountPaint } = await import('../../../paint/engine')
        if (cancelled || !canvas.current) return
        handle = mountPaint({
          canvas: canvas.current,
          layers: 1,
          layer: () => paintedSource(name, portrait),
          preset: atelierPresetFor(name, intensity),
          surface,
          channel,
          onReady: () => {
            if (!cancelled) setMode('live')
          },
          onLost: () => {
            void fallBack()
          },
        })
      } catch {
        await fallBack()
      }
    }

    const schedule = () => {
      if (cancelled || started || cancelIdle || !visible) return
      cancelIdle = whenIdle(() => {
        cancelIdle = undefined
        if (cancelled || !visible) return
        started = true
        void start()
      }, eager)
    }

    const observer =
      !eager && 'IntersectionObserver' in window && canvas.current
        ? new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting
              schedule()
            },
            { rootMargin: '160px' },
          )
        : undefined
    if (canvas.current) observer?.observe(canvas.current)
    schedule()

    return () => {
      cancelled = true
      cancelIdle?.()
      observer?.disconnect()
      handle?.destroy()
      setMode('pending')
    }
  }, [key, name, portrait, quiet, intensity, channel, eager])

  return (
    <>
      <canvas
        key={key}
        ref={canvas}
        className={`a-art a-paint ${className}`}
        style={{ opacity: mode === 'live' ? 1 : 0 }}
        data-stage={mode}
        aria-hidden="true"
      />
      {mode === 'still' && still && (
        <img
          className={`a-art a-still ${className}`}
          src={still}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      )}
    </>
  )
}
