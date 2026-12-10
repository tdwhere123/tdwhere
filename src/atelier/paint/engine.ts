import { fieldSource, paintSource, vertexSource } from './shaders'
import {
  coverFit,
  fieldSteps,
  frameDelta,
  mixRgb,
  mixVec2,
  modeIndex,
  parseObjectPosition,
  scrollProgress,
  TIDE_MS,
  type PaintPreset,
  type Rgb,
  type Vec2,
} from './presets'
import { onPaint, type PaintSignal } from './bus'
import type { PaintImage } from './images'
import type { PaintLight } from './light'

export type PaintOptions = {
  canvas: HTMLCanvasElement
  /** Number of layers in the painting; a series has one per scene. */
  layers: number
  /** Paints (or returns the cached) layer; layers after the first are requested when idle. */
  layer: (index: number) => PaintImage
  preset: PaintPreset
  /** Element that receives the pointer; usually the section around the art. */
  surface: Element
  channel?: string
  onLost: () => void
  /** Called only after the first actual draw, never merely after context creation. */
  onReady?: () => void
  /** The layer is already a painting: show its strokes as painted instead of brushing it again. */
  prepainted?: boolean
  /** Grey paint thickness for a prepainted layer, lit by the raking light. */
  relief?: PaintImage
  /** The water below this line (0 is the image's top) moves and its light winks. */
  flow?: number
}

type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer }
type Sweep = { from: Vec2; to: Vec2; t: number; radius: number }
type Mark = { x: number; y: number; r: number; strength: number; on: boolean }
type Drag = { from: Vec2; to: Vec2; t: number }

const DRAG_MS = 420

const MAX_PULSES = 8
const MAX_MARKS = 4

function compile(gl: WebGL2RenderingContext, fragment: string) {
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed')
    return s
  }
  const program = gl.createProgram()!
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource))
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment))
  gl.bindAttribLocation(program, 0, 'aPos')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) || 'program link failed')
  const cache = new Map<string, WebGLUniformLocation | null>()
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name))
    return cache.get(name)!
  }
  return { program, at }
}

/** Throws when WebGL2 or float render targets are unavailable; callers keep the still image. */
export function mountPaint(o: PaintOptions) {
  const { canvas, preset } = o
  const source = o.layer(0)
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  })
  if (!gl) throw new Error('WebGL2 unavailable')
  if (
    !gl.getExtension('EXT_color_buffer_float') &&
    !gl.getExtension('EXT_color_buffer_half_float')
  )
    throw new Error('float render targets unavailable')

  const field = compile(gl, fieldSource),
    paintProgram = compile(gl, paintSource)
  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  const buffer = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  // one texture per layer, so adding a layer only builds its own mipmaps
  const layerTex: WebGLTexture[] = []
  let loaded = 0
  function upload(image: PaintImage) {
    const tex = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, image)
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false)
    gl!.generateMipmap(gl!.TEXTURE_2D)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    layerTex.push(tex)
    loaded++
  }
  upload(source)
  let reliefTex: WebGLTexture | null = null
  if (o.relief) {
    reliefTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, reliefTex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, o.relief)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  let targets: [Target, Target] | null = null,
    fieldSize: Vec2 = [0, 0]
  function makeTarget(w: number, h: number): Target {
    const tex = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA16F, w, h, 0, gl!.RGBA, gl!.HALF_FLOAT, null)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    const fbo = gl!.createFramebuffer()!
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0)
    if (gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) !== gl!.FRAMEBUFFER_COMPLETE)
      throw new Error('field framebuffer incomplete')
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    return { tex, fbo }
  }
  function resizeField(w: number, h: number) {
    if (targets && fieldSize[0] === w && fieldSize[1] === h) return
    targets?.forEach((t) => {
      gl!.deleteTexture(t.tex)
      gl!.deleteFramebuffer(t.fbo)
    })
    targets = [makeTarget(w, h), makeTarget(w, h)]
    fieldSize = [w, h]
  }
  resizeField(64, 64)

  const coarse = matchMedia('(pointer: coarse)').matches
  let aspect = 1,
    fit = coverFit(1, 1, 1, 1),
    rectTop = 0,
    rectHeight = 1,
    progress = 0,
    time = 0,
    energy = 0,
    carry = 0,
    raf = 0,
    last = 0,
    lastPaint = 0,
    dirty = true,
    visible = false,
    suspended = false,
    destroyed = false,
    presented = false
  let illumination: PaintLight | undefined
  let brush: { p0: Vec2; p1: Vec2 } | null = null,
    lastPointer: Vec2 | null = null
  const pulses: [number, number, number, number][] = []
  const sweeps: Sweep[] = []
  const marks = new Map<string, Mark>()
  const drags: Drag[] = []
  let scene = 0,
    sceneTarget = 0,
    idle = 0,
    part: { at: number } | null = null,
    reveal = 1,
    revealTarget = 1,
    depth = 0,
    depthTarget = 0,
    smear = 0,
    lastScroll = scrollY,
    lastScrollAt = performance.now()
  let paper: Rgb = [0.953, 0.933, 0.89]
  const glaze: Rgb = [...preset.glaze]
  let glazeTarget: Rgb = [...preset.glaze]
  let light: Vec2 = [...preset.lightFrom],
    nudge: Vec2 = [0, 0],
    pan: Vec2 = [0, 0],
    panTarget: Vec2 = [0, 0]
  // drift moves the brushing of a photograph; a finished painting has nothing to move
  const drift = preset.drift > 0 && !coarse && !o.prepainted
  // living water: the clock runs for as long as the painting is in view
  const flowing = o.flow !== undefined
  const retain = Math.max(...preset.decay)

  function toUv(x: number, y: number): Vec2 {
    const r = canvas.getBoundingClientRect()
    return [(x - r.left) / (r.width || 1), 1 - (y - r.top) / (r.height || 1)]
  }

  function resize() {
    const r = canvas.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return
    rectTop = r.top
    rectHeight = r.height
    progress = scrollProgress(rectTop, rectHeight, innerHeight)
    // A prepainted layer costs a few taps a pixel and is drawn only on change: keep its strokes sharp.
    const dpr = o.prepainted
      ? Math.min(devicePixelRatio || 1, 2) * (coarse ? 0.75 : 1)
      : Math.min(devicePixelRatio || 1, 1.5) * (coarse ? 0.6 : 0.85)
    let w = r.width * dpr,
      h = r.height * dpr
    const cap = o.prepainted ? 3_400_000 : 2_200_000
    if (w * h > cap) {
      const k = Math.sqrt(cap / (w * h))
      w *= k
      h *= k
    }
    canvas.width = Math.max(2, Math.round(w))
    canvas.height = Math.max(2, Math.round(h))
    aspect = r.width / r.height
    const position = parseObjectPosition(getComputedStyle(canvas).objectPosition)
    fit = coverFit(r.width, r.height, source.width, source.height, position)
    const fw = Math.min(360, Math.max(48, Math.round(r.width / 5)))
    resizeField(fw, Math.max(32, Math.round(fw / aspect)))
    dirty = true
    wake()
  }

  function stepField(withInput: boolean) {
    const [read, write] = targets!
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, write.fbo)
    gl!.viewport(0, 0, fieldSize[0], fieldSize[1])
    gl!.useProgram(field.program)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, read.tex)
    const u = field.at
    gl!.uniform1i(u('uField'), 0)
    gl!.uniform2f(u('uTexel'), 1 / fieldSize[0], 1 / fieldSize[1])
    gl!.uniform1f(u('uAspect'), aspect)
    gl!.uniform1f(u('uRadius'), preset.brushRadius)
    gl!.uniform3fv(u('uGain'), preset.gain)
    gl!.uniform2fv(u('uAniso'), preset.anisotropy)
    gl!.uniform3fv(u('uDecay'), preset.decay)
    gl!.uniform2fv(u('uDiffuse'), preset.diffusion)
    gl!.uniform1i(u('uMode'), modeIndex[preset.mode])
    const b = withInput ? brush : null
    gl!.uniform1f(u('uBrush'), b ? 1 : 0)
    if (b) {
      let vx = b.p1[0] - b.p0[0],
        vy = b.p1[1] - b.p0[1]
      const len = Math.hypot(vx * aspect, vy)
      if (len > 0.08) {
        vx *= 0.08 / len
        vy *= 0.08 / len
      }
      gl!.uniform2fv(u('uP0'), b.p0)
      gl!.uniform2fv(u('uP1'), b.p1)
      gl!.uniform2f(u('uVel'), vx, vy)
    }
    const count = withInput ? Math.min(MAX_PULSES, pulses.length) : 0
    if (count) gl!.uniform4fv(u('uPulse'), pulses.slice(0, count).flat())
    gl!.uniform1i(u('uPulseCount'), count)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    targets = [write, read]
  }

  function paintFrame() {
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.useProgram(paintProgram.program)
    const u = paintProgram.at
    const at = Math.min(scene, loaded - 1),
      base = Math.floor(at)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, layerTex[base])
    gl!.uniform1i(u('uImage'), 0)
    gl!.activeTexture(gl!.TEXTURE2)
    gl!.bindTexture(gl!.TEXTURE_2D, layerTex[Math.min(base + 1, loaded - 1)])
    gl!.uniform1i(u('uImageNext'), 2)
    gl!.uniform1f(u('uMix'), at - base)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, targets![0].tex)
    gl!.uniform1i(u('uField'), 1)
    gl!.uniform2fv(u('uScale'), fit.scale)
    gl!.uniform2fv(u('uOffset'), fit.offset)
    gl!.uniform2f(u('uRes'), canvas.width, canvas.height)
    gl!.uniform1f(u('uAspect'), aspect)
    gl!.uniform1f(u('uTime'), time)
    gl!.uniform1f(u('uAngle'), preset.strokeAngle)
    gl!.uniform1f(u('uBias'), preset.directionBias)
    gl!.uniform1f(u('uLen'), preset.strokeLength)
    gl!.uniform1f(u('uImpasto'), preset.impasto)
    gl!.uniform1f(u('uDab'), preset.dabScale)
    gl!.uniform2f(u('uLight'), light[0] + nudge[0], light[1] + nudge[1])
    gl!.uniform1f(u('uPrepared'), o.prepainted ? 1 : 0)
    gl!.activeTexture(gl!.TEXTURE3)
    gl!.bindTexture(gl!.TEXTURE_2D, reliefTex ?? layerTex[0])
    gl!.uniform1i(u('uRelief'), 3)
    gl!.uniform1f(u('uHasRelief'), reliefTex ? 1 : 0)
    gl!.uniform1f(u('uFlow'), flowing ? 1 : 0)
    gl!.uniform1f(u('uHorizon'), 1 - (o.flow ?? 0))
    gl!.uniform1f(u('uReveal'), reveal)
    gl!.uniform3fv(u('uPaper'), paper)
    gl!.uniform1f(u('uDepth'), depth)
    gl!.uniform2f(u('uPan'), pan[0], pan[1])
    gl!.uniform1f(u('uSmear'), smear)
    gl!.uniform1f(u('uSky'), illumination ? 1 : 0)
    if (illumination) {
      gl!.uniform3fv(u('uLightTint'), illumination.tint)
      gl!.uniform3fv(u('uSkyShade'), illumination.shade)
      gl!.uniform2f(u('uDay'), illumination.exposure, illumination.sun)
    }
    const dusk = Math.min(1, Math.max(0, (progress - 0.45) / 0.5))
    const tone = mixRgb([1, 1, 1], preset.scrollGlaze, dusk)
    gl!.uniform3f(u('uGlaze'), glaze[0] * tone[0], glaze[1] * tone[1], glaze[2] * tone[2])
    gl!.uniform3fv(u('uAccent'), preset.accent)
    gl!.uniform3fv(u('uGround'), preset.ground)
    gl!.uniform1i(u('uMode'), modeIndex[preset.mode])
    if (part) {
      // the water gathers, runs fast across the middle, and slows as it reaches the top
      const k = Math.min(1, (performance.now() - part.at) / TIDE_MS)
      const ease = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
      gl!.uniform3f(u('uPart'), -0.16 + ease * 1.34, 0, 1)
    } else gl!.uniform3f(u('uPart'), 0, 0, -1)
    const list = [...marks.values()].slice(0, MAX_MARKS)
    if (list.length)
      gl!.uniform4fv(u('uMarks'), list.flatMap((m) => [m.x, m.y, m.r, m.strength]))
    gl!.uniform1i(u('uMarkCount'), list.length)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  function advanceState(dt: number) {
    const k = 1 - Math.exp(-dt / 260)
    let moving = false
    for (let i = 0; i < 3; i++) {
      const d = glazeTarget[i] - glaze[i]
      if (Math.abs(d) > 0.002) moving = true
      glaze[i] += d * k
    }
    for (const [id, m] of marks) {
      const target = m.on ? 1 : 0
      m.strength += (target - m.strength) * (1 - Math.exp(-dt / 320))
      if (Math.abs(target - m.strength) > 0.01) moving = true
      else if (!m.on) marks.delete(id)
    }
    const ds = sceneTarget - scene
    if (Math.abs(ds) > 0.001) {
      scene += ds * (1 - Math.exp(-dt / 520))
      moving = true
    } else scene = sceneTarget
    const drag = drags[0]
    if (drag) {
      const ease = (t: number) => t * t * (3 - 2 * t)
      const from = mixVec2(drag.from, drag.to, ease(drag.t))
      drag.t = Math.min(1, drag.t + dt / DRAG_MS)
      // accumulate only: waking from inside a frame would schedule a second loop
      const to = mixVec2(drag.from, drag.to, ease(drag.t))
      brush = brush ? { p0: brush.p0, p1: to } : { p0: from, p1: to }
      if (drag.t >= 1) drags.shift()
      moving = true
    }
    for (let i = sweeps.length - 1; i >= 0; i--) {
      const s = sweeps[i]
      const pos = mixVec2(s.from, s.to, s.t)
      if (pulses.length < MAX_PULSES) pulses.push([pos[0], pos[1], s.radius, 0.28])
      s.t += dt / 450
      if (s.t > 1) sweeps.splice(i, 1)
      moving = true
    }
    if (part && performance.now() - part.at < TIDE_MS + 100) moving = true
    const dr = revealTarget - reveal
    if (Math.abs(dr) > 0.0005) {
      // the brush keeps its own pace: progress is followed, never jumped to
      const step = (dt / 1000) * 1.05 * (0.42 + Math.min(1, Math.abs(dr) * 3.2))
      reveal += Math.sign(dr) * Math.min(Math.abs(dr), step)
      moving = true
    } else reveal = revealTarget
    const dd = depthTarget - depth
    if (Math.abs(dd) > 0.001) {
      depth += dd * (1 - Math.exp(-dt / 160))
      moving = true
    } else depth = depthTarget
    const dpX = panTarget[0] - pan[0],
      dpY = panTarget[1] - pan[1]
    if (Math.hypot(dpX, dpY) > 0.0015) {
      const kp = 1 - Math.exp(-dt / 220)
      pan = [pan[0] + dpX * kp, pan[1] + dpY * kp]
      if (depth > 0.001) moving = true
    } else pan = [...panTarget]
    if (Math.abs(smear) > 0.0005) {
      smear *= Math.exp(-dt / 170)
      moving = true
    } else smear = 0
    const target = illumination?.direction ?? mixVec2(preset.lightFrom, preset.lightTo, progress)
    light = mixVec2(light, target, 1 - Math.exp(-dt / 400))
    if (Math.hypot(light[0] - target[0], light[1] - target[1]) > 0.003) moving = true
    return moving
  }

  function frame(now: number) {
    raf = 0
    if (destroyed || suspended || !visible || document.hidden) return
    const dt = frameDelta(now, last, 100)
    last = now
    const animating = advanceState(dt)
    const input = brush !== null || pulses.length > 0
    if (input) energy = 1
    const settling = energy > 0.003
    const next = fieldSteps(dt, carry)
    let steps = next.steps
    carry = next.carry
    if (input && steps === 0) steps = 1
    if (settling || input) {
      for (let i = 0; i < steps; i++) stepField(i === 0)
      energy *= retain ** steps
      brush = null
      pulses.length = 0
    }
    const busy = settling || input || animating
    if (drift) time += (dt / 1000) * preset.drift
    else if (flowing) time += dt / 1000
    if (busy || dirty || ((drift || flowing) && now - lastPaint > 33)) {
      paintFrame()
      if (!presented) { presented = true; o.onReady?.() }
      lastPaint = now
      dirty = false
    }
    if (busy || drift || flowing) raf = requestAnimationFrame(frame)
  }

  function wake() {
    if (raf || destroyed || suspended || !visible || document.hidden) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function addBrush(p0: Vec2, p1: Vec2) {
    brush = brush ? { p0: brush.p0, p1 } : { p0, p1 }
    wake()
  }

  const onMove = (e: Event) => {
    const ev = e as PointerEvent
    if (ev.pointerType === 'touch') return
    const p = toUv(ev.clientX, ev.clientY)
    if (p[0] < -0.1 || p[0] > 1.1 || p[1] < -0.1 || p[1] > 1.1) {
      lastPointer = null
      return
    }
    nudge = [(p[0] - 0.5) * 0.35, (p[1] - 0.5) * 0.35]
    panTarget = [(p[0] - 0.5) * 2, (p[1] - 0.5) * 2]
    if (lastPointer) addBrush(lastPointer, p)
    lastPointer = p
  }
  const onLeave = () => {
    lastPointer = null
  }
  const onDown = (e: Event) => {
    const ev = e as PointerEvent
    if (ev.pointerType !== 'touch') return
    const p = toUv(ev.clientX, ev.clientY)
    const d = 0.05
    addBrush(p, [
      p[0] + (Math.cos(preset.strokeAngle) * d) / aspect,
      p[1] + Math.sin(preset.strokeAngle) * d,
    ])
    pulses.push([p[0], p[1], preset.brushRadius * 0.9, 0.5])
  }

  function onSignal(signal: PaintSignal) {
    if (signal.type === 'suspend') {
      suspended = signal.value
      if (suspended) { cancelAnimationFrame(raf); raf = 0 }
      else { dirty = true; wake() }
      return
    }
    if (signal.type === 'light') {
      illumination = signal.value
      dirty = true
      wake()
      return
    }
    if (signal.type === 'pulse') {
      const p = toUv(signal.x, signal.y)
      if (pulses.length < MAX_PULSES)
        pulses.push([
          p[0],
          p[1],
          signal.radius ?? preset.brushRadius * 1.3,
          signal.amount ?? 1,
        ])
    } else if (signal.type === 'stroke') {
      sweeps.push({
        from: toUv(signal.x0, signal.y0),
        to: toUv(signal.x1, signal.y1),
        t: 0,
        radius: preset.brushRadius * 0.8,
      })
    } else if (signal.type === 'drag') {
      if (drags.length < 3)
        drags.push({ from: toUv(signal.x0, signal.y0), to: toUv(signal.x1, signal.y1), t: 0 })
    } else if (signal.type === 'scene') {
      sceneTarget = Math.max(0, Math.min(o.layers - 1, signal.at))
      while (loaded < o.layers && sceneTarget > loaded - 0.98 && !destroyed && !gl!.isContextLost())
        loadNext()
    } else if (signal.type === 'part') {
      part = signal.y === null ? null : { at: performance.now() }
      dirty = true
    } else if (signal.type === 'reveal') {
      revealTarget = Math.max(0, Math.min(1, signal.value))
      if (signal.paper) paper = [...signal.paper]
      if (signal.at !== undefined) reveal = signal.at
      dirty = true
    } else if (signal.type === 'depth') {
      depthTarget = Math.max(0, Math.min(1, signal.value))
    } else if (signal.type === 'pan') {
      panTarget = [Math.max(-1, Math.min(1, signal.x)), Math.max(-1, Math.min(1, signal.y))]
      nudge = [panTarget[0] * 0.175, panTarget[1] * 0.175]
    } else if (signal.type === 'glaze') {
      glazeTarget = [...(signal.color ?? preset.glaze)]
    } else {
      const p = toUv(signal.x, signal.y)
      const existing = marks.get(signal.id)
      if (signal.on)
        marks.set(signal.id, {
          x: p[0],
          y: p[1],
          r: signal.radius ?? 0.09,
          strength: existing?.strength ?? 0,
          on: true,
        })
      else if (existing) existing.on = false
    }
    wake()
  }

  const onLost = (e: Event) => {
    e.preventDefault()
    destroy()
    o.onLost()
  }
  const onVisibility = () => wake()
  const onScroll = () => {
    const now = performance.now(),
      dy = scrollY - lastScroll,
      dt = Math.max(8, now - lastScrollAt)
    lastScroll = scrollY
    lastScrollAt = now
    if (suspended || !visible) return
    const r = canvas.getBoundingClientRect()
    rectTop = r.top
    rectHeight = r.height
    progress = scrollProgress(rectTop, rectHeight, innerHeight)
    // a fast flick drags the wet paint after it; a slow scroll barely does
    const v = dy / dt
    if (Math.abs(v) > 0.6) smear = Math.max(-1, Math.min(1, smear * 0.6 + (v / 8) * 0.4 + Math.sign(v) * 0.05))
    wake()
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting
      if (entry.boundingClientRect.height >= 2) {
        rectTop = entry.boundingClientRect.top
        rectHeight = entry.boundingClientRect.height
        progress = scrollProgress(rectTop, rectHeight, innerHeight)
      }
      if (visible) {
        dirty = true
        wake()
      }
    },
    { rootMargin: '120px' },
  )
  io.observe(canvas)
  const offSignal = o.channel ? onPaint(o.channel, onSignal) : undefined
  o.surface.addEventListener('pointermove', onMove, { passive: true })
  o.surface.addEventListener('pointerleave', onLeave, { passive: true })
  o.surface.addEventListener('pointerdown', onDown, { passive: true })
  canvas.addEventListener('webglcontextlost', onLost)
  document.addEventListener('visibilitychange', onVisibility)
  addEventListener('scroll', onScroll, { passive: true })

  function destroy() {
    if (destroyed) return
    destroyed = true
    cancelAnimationFrame(raf)
    if (idle) cancelIdleCallback(idle)
    ro.disconnect()
    io.disconnect()
    offSignal?.()
    o.surface.removeEventListener('pointermove', onMove)
    o.surface.removeEventListener('pointerleave', onLeave)
    o.surface.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('webglcontextlost', onLost)
    document.removeEventListener('visibilitychange', onVisibility)
    removeEventListener('scroll', onScroll)
    if (!gl!.isContextLost()) {
      targets?.forEach((t) => {
        gl!.deleteTexture(t.tex)
        gl!.deleteFramebuffer(t.fbo)
      })
      layerTex.forEach((t) => gl!.deleteTexture(t))
      if (reliefTex) gl!.deleteTexture(reliefTex)
      gl!.deleteBuffer(buffer)
      gl!.deleteVertexArray(vao)
      gl!.deleteProgram(field.program)
      gl!.deleteProgram(paintProgram.program)
      gl!.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }

  // Later layers are painted on the main thread: in idle time, or at once
  // when the scene is about to need them.
  function loadNext() {
    if (idle) cancelIdleCallback(idle)
    idle = 0
    if (destroyed || loaded >= o.layers || gl!.isContextLost()) return
    upload(o.layer(loaded))
    dirty = true
    wake()
    prefetch()
  }
  function prefetch() {
    if (loaded >= o.layers || idle) return
    idle = requestIdleCallback(
      (deadline) => {
        idle = 0
        if (deadline.didTimeout || deadline.timeRemaining() > 30) loadNext()
        else prefetch()
      },
      { timeout: 5000 },
    )
  }
  if (o.layers > 1 && 'requestIdleCallback' in window) prefetch()
  else while (loaded < o.layers) upload(o.layer(loaded))

  resize()
  return { destroy }
}
