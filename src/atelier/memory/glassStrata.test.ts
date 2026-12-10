import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { evidence, type QueryId } from '../model'

const gl = vi.hoisted(() => ({
  log: [] as string[],
  failOnNew: false,
  failOnRender: false,
  lastOptions: null as Record<string, unknown> | null,
}))

vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>()
  class WebGLRenderer {
    constructor(opts?: Record<string, unknown>) {
      if (gl.failOnNew) throw new Error('WebGL unavailable')
      gl.lastOptions = opts ?? null
      gl.log.push('new')
    }
    setClearColor() {}
    setPixelRatio(r: number) {
      gl.log.push(`pixelRatio ${r}`)
    }
    setSize(w: number, h: number) {
      gl.log.push(`size ${w}x${h}`)
    }
    render(scene: { children: unknown[] }) {
      if (gl.failOnRender) throw new Error('render failed')
      gl.log.push(`render ${scene.children.length}`)
    }
    dispose() {
      gl.log.push('dispose')
    }
    forceContextLoss() {
      gl.log.push('loseContext')
    }
  }
  return { ...three, WebGLRenderer }
})

import {
  BASE_DEPTH_BY_ID,
  computeOpticalBlur,
  computePlateBasePositions,
  computeStageOpticalPlan,
  createMemoryGlassStrata,
  createOpticalCamera,
  mapEvidenceToScreen,
  projectToScreenPercent,
} from './glassStrata'

let frames: FrameRequestCallback[] = []
const mockCanvas = () => ({}) as HTMLCanvasElement

beforeEach(() => {
  gl.log.length = 0
  gl.failOnNew = false
  gl.failOnRender = false
  gl.lastOptions = null
  frames = []
  vi.stubGlobal('window', { devicePixelRatio: 1 })
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.push(cb)
    return frames.length
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames.length = 0
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Optical Depth-of-Field blur physics (computeOpticalBlur)', () => {
  it('stays razor sharp inside the focal deadzone and increases smoothly with distance', () => {
    expect(computeOpticalBlur(1.5, 1.5, 0.5, 0.24)).toBe(0)
    expect(computeOpticalBlur(1.7, 1.5, 0.5, 0.24)).toBe(0)

    const near = computeOpticalBlur(0.8, 1.5, 0.5, 0.24)
    const far = computeOpticalBlur(-0.8, 1.5, 0.5, 0.24)
    expect(near).toBeGreaterThan(0)
    expect(far).toBeGreaterThan(near)
    expect(computeOpticalBlur(-8, 1.5, 0.5, 0.24)).toBe(1)
  })
})

describe('3D glass strata camera & projection calibration', () => {
  it.each([
    { label: 'desktop', aspect: 1200 / 530 },
    { label: 'tablet', aspect: 760 / 460 },
    { label: 'phone', aspect: 360 / 445 },
  ])('projects every glass plate back to its calibrated screen position on $label', ({ aspect }) => {
    const cam = createOpticalCamera(aspect)
    const base = computePlateBasePositions(cam, aspect)
    const zSet = new Set<number>()

    for (const item of evidence) {
      const world = base[item.id]
      zSet.add(world.z)
      const projected = projectToScreenPercent(world, cam)
      const expected = mapEvidenceToScreen(item, aspect)
      expect(projected.left).toBeCloseTo(expected.x * 100, 1)
      expect(projected.top).toBeCloseTo(expected.y * 100, 1)
      if (aspect >= 1.15) {
        // Keeps plates clear of the top-right desktop inspector overlay
        expect(projected.left).toBeLessThan(80)
      }
    }

    // Genuine 3D Z-depth staggering across all 9 plates
    expect(zSet.size).toBe(evidence.length)
  })
})

describe('5-stage optical storytelling (computeStageOpticalPlan)', () => {
  it('pushes superseded records out of focus in stage 1 and activates candidates in stage 2', () => {
    const s0 = computeStageOpticalPlan({ query: 'design', stage: 0, budget: 3, inspected: 'canvas' })
    const s1 = computeStageOpticalPlan({ query: 'design', stage: 1, budget: 3, inspected: 'canvas' })
    const s2 = computeStageOpticalPlan({ query: 'design', stage: 2, budget: 3, inspected: 'canvas' })

    // Stage 0 preserves staggered archive depths
    expect(s0.plates.cube.targetZ).toBeCloseTo(BASE_DEPTH_BY_ID.cube, 4)
    expect(s0.plates.canvas.targetZ).toBeCloseTo(BASE_DEPTH_BY_ID.canvas, 4)
    expect(s0.filamentOpacity).toBe(0)

    // Stage 1 drops superseded 'cube' far behind the focal plane into heavy blur
    expect(s1.plates.cube.targetZ).toBeLessThan(-2.5)
    expect(s1.plates.cube.blur).toBeGreaterThan(0.75)
    expect(s1.plates.canvas.blur).toBeLessThan(0.35)

    // Stage 2 activates the 3 current design candidates and excludes superseded 'cube'
    expect(s2.plates.canvas.active).toBe(1)
    expect(s2.plates.meaning.active).toBe(1)
    expect(s2.plates.sources.active).toBe(1)
    expect(s2.plates.cube.active).toBe(0)
    expect(s2.plates.base.active).toBe(0)
  })

  it('enables 3D filaments in stage 3 and focuses exact budget count in stage 4', () => {
    const s3 = computeStageOpticalPlan({ query: 'design', stage: 3, budget: 3, inspected: 'canvas' })
    expect(s3.filamentOpacity).toBeGreaterThan(0.5)
    // Current neighbor linked to design candidates steps softly closer
    expect(s3.plates.assets.neighbor).toBeGreaterThan(0)

    for (const budget of [1, 2, 3]) {
      const s4 = computeStageOpticalPlan({
        query: 'design',
        stage: 4,
        budget,
        inspected: 'canvas',
      })
      const selectedPlates = Object.values(s4.plates).filter((p) => p.selected === 1)
      expect(selectedPlates).toHaveLength(budget)
      for (const p of selectedPlates) {
        expect(p.blur).toBe(0)
        expect(p.targetZ).toBeGreaterThan(1.2)
      }
      if (budget === 1) {
        // Unchosen candidates ('meaning', 'sources') step back into soft bokeh
        expect(s4.plates.meaning.blur).toBeGreaterThan(0.5)
        expect(s4.plates.meaning.targetZ).toBeLessThan(0)
      }
    }
  })

  it('reduces blur on the inspected or hovered plate without marking it selected', () => {
    const plain = computeStageOpticalPlan({
      query: 'ship',
      stage: 4,
      budget: 2,
      inspected: 'base',
    })
    const hovered = computeStageOpticalPlan(
      { query: 'ship', stage: 4, budget: 2, inspected: 'base' },
      'cube',
    )
    expect(hovered.plates.cube.inspect).toBe(1)
    expect(hovered.plates.cube.selected).toBe(0)
    expect(hovered.plates.cube.blur).toBeLessThan(plain.plates.cube.blur)
  })
})

describe('MemoryGlassStrata Three.js lifecycle & 3D raycasting', () => {
  const init = { query: 'design' as QueryId, stage: 0, budget: 3, inspected: 'canvas' }

  it('renders a single still frame without continuous RAF when quiet is true', () => {
    const field = createMemoryGlassStrata(mockCanvas(), init, true)
    const pos = field.resize(1100, 530)
    expect(Object.keys(pos)).toHaveLength(evidence.length)
    expect(gl.log.filter((l) => l.startsWith('render '))).toHaveLength(1)
    expect(frames).toHaveLength(0)

    field.setState({ ...init, stage: 3 })
    expect(gl.log.filter((l) => l.startsWith('render '))).toHaveLength(2)
    expect(frames).toHaveLength(0)
    field.dispose()
  })

  it('pauses animation when offscreen and resumes when visible again', () => {
    const field = createMemoryGlassStrata(mockCanvas(), init, false)
    field.resize(1100, 530)
    expect(frames.length).toBeGreaterThan(0)

    field.setVisible(false)
    expect(frames).toHaveLength(0)

    field.setVisible(true)
    expect(frames.length).toBeGreaterThan(0)
    field.dispose()
  })

  it('raycasts 3D glass plates accurately at their center screen coordinates', () => {
    const field = createMemoryGlassStrata(mockCanvas(), { ...init, stage: 4, budget: 3 }, true)
    field.resize(1100, 530)
    // Pick at the calibrated center of 'canvas' (a front selected plate in stage 4)
    const screen = mapEvidenceToScreen(
      evidence.find((e) => e.id === 'canvas')!,
      1100 / 530,
    )
    const hit = field.pickSlideAtNormalized(screen.x, screen.y)
    expect(hit).toBe('canvas')

    // Empty top-right corner outside all plates misses cleanly
    expect(field.pickSlideAtNormalized(0.98, 0.02)).toBeNull()
    field.dispose()
  })

  it('keeps the WebGL context on dispose and loses it once when asked', () => {
    const field = createMemoryGlassStrata(mockCanvas(), init, true)
    field.dispose()
    expect(gl.log).toContain('dispose')
    expect(gl.log).not.toContain('loseContext')

    field.loseContext()
    expect(gl.log.filter((l) => l === 'loseContext')).toHaveLength(1)
  })

  it('stops touching the renderer after dispose', () => {
    const field = createMemoryGlassStrata(mockCanvas(), init, true)
    field.resize(800, 500)
    field.dispose()
    const countBefore = gl.log.length
    field.resize(640, 480)
    field.setState({ ...init, stage: 4 })
    field.focusSlide('canvas', 1)
    expect(gl.log.length).toBe(countBefore)
  })

  it('propagates WebGL creation failure cleanly without crashing caller fallback', () => {
    gl.failOnNew = true
    expect(() => createMemoryGlassStrata(mockCanvas(), init, false)).toThrow('WebGL unavailable')
  })

  it('uses antialias: false and caps renderer DPR to 1.5 on high-density screens', () => {
    vi.stubGlobal('window', { devicePixelRatio: 3 })
    const field = createMemoryGlassStrata(mockCanvas(), init, true)
    expect(gl.lastOptions?.antialias).toBe(false)
    expect(gl.log).toContain('pixelRatio 1.5')

    field.resize(1200, 600)
    expect(gl.log.filter((l) => l === 'pixelRatio 1.5')).toHaveLength(2)
    field.dispose()
  })

  it('sleeps RAF once settled (~2.6s in stage 0, ~3.2s in stage 3) and wakes on interaction', () => {
    const projectedSnapshots: Record<string, { left: number; top: number }>[] = []
    const field = createMemoryGlassStrata(mockCanvas(), init, false, (pos) => {
      projectedSnapshots.push(pos)
    })
    const initialPos = field.resize(1100, 530)
    expect(frames.length).toBe(1)

    let nowMs = 100
    const pumpUntilSleep = (maxFrames = 140): number => {
      let ran = 0
      while (frames.length > 0 && ran < maxFrames) {
        const cb = frames.shift()!
        nowMs += 40 // 40ms step -> clamped inside [4ms, 50ms]
        cb(nowMs)
        ran++
      }
      return ran
    }

    // Stage 0 settles and stops scheduling RAF around ~2.6s (65-75 frames at 40ms/frame).
    const stage0Frames = pumpUntilSleep()
    expect(stage0Frames).toBeGreaterThan(50)
    expect(stage0Frames).toBeLessThan(100)
    expect(frames).toHaveLength(0)

    // Projected frame callback reuses a single object; resize/getSlidePositions return fresh snapshots.
    expect(projectedSnapshots.length).toBeGreaterThan(2)
    expect(projectedSnapshots[0]).toBe(projectedSnapshots[1])
    expect(initialPos).not.toBe(projectedSnapshots[0])
    expect(field.getSlidePositions()).not.toBe(projectedSnapshots[0])

    // Identical setState does NOT wake a sleeping loop.
    field.setState({ ...init })
    expect(frames).toHaveLength(0)

    // Tiny sub-threshold pointer jitter while inactive does NOT wake the loop.
    field.setPointerNormalized(0.5005, 0.5005, false)
    expect(frames).toHaveLength(0)

    // Real pointer activation wakes the loop, then settles back to sleep.
    field.setPointerNormalized(0.3, 0.4, true)
    expect(frames).toHaveLength(1)
    expect(pumpUntilSleep()).toBeLessThan(120)
    expect(frames).toHaveLength(0)

    // focusSlide wakes the loop for its light sweep pulse, then sleeps again.
    field.focusSlide('canvas', 0.9)
    expect(frames).toHaveLength(1)
    expect(pumpUntilSleep()).toBeLessThan(120)
    expect(frames).toHaveLength(0)

    // State transition to stage 3 wakes the loop and settles after ~3.2s (80-100 frames at 40ms/frame).
    field.setState({ ...init, stage: 3 })
    expect(frames).toHaveLength(1)
    const stage3Frames = pumpUntilSleep()
    expect(stage3Frames).toBeGreaterThan(70)
    expect(stage3Frames).toBeLessThan(120)
    expect(frames).toHaveLength(0)

    // resize wakes the loop cleanly.
    field.resize(960, 500)
    expect(frames).toHaveLength(1)
    expect(pumpUntilSleep()).toBeLessThan(120)
    expect(frames).toHaveLength(0)

    field.dispose()
  })
})
