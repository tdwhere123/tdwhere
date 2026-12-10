import { useSyncExternalStore } from 'react'
import { onPaint } from './paint/bus'

/**
 * Zero-asset Web Audio API procedural coastal soundscape & micro-foley engine.
 *
 * Strictly opt-in: no AudioContext is instantiated or resumed until the user
 * explicitly enables sound from a gesture. Safe in SSR, Node, and headless
 * environments where Web Audio is unavailable.
 */

export type FoleyKind = 'burn' | 'film' | 'tick'

export type SoundscapeSnapshot = {
  readonly enabled: boolean
  readonly supported: boolean
  readonly depth: number
  readonly route: string
  readonly outdoor: boolean
}

export type SoundscapeParams = {
  readonly cutoffHz: number
  readonly q: number
  readonly gain: number
  readonly outdoor: boolean
}

export const SURFACE_CUTOFF_HZ = 1750
export const DEEP_CUTOFF_HZ = 230
export const INDOOR_CUTOFF_HZ = 420
export const SURFACE_SURF_GAIN = 0.06
export const MAX_SURF_GAIN = 0.08
export const INDOOR_GAIN_SCALE = 0.2
export const LFO_PRIMARY_HZ = 0.09
export const LFO_SECONDARY_HZ = 0.14

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

function normalizeRoute(pathname: string): string {
  const stripped = pathname.replace(/^\/tdwhere(?=\/|$)/, '') || '/'
  return stripped.length > 1 ? stripped.replace(/\/+$/, '') : stripped
}

/**
 * Computes acoustic parameters for the current scroll depth (0..1) and route.
 * On `/` (outdoor), depth sweeps the lowpass cutoff logarithmically from open
 * coastal air (~1750 Hz) down into submerged deep water (~230 Hz) with a warm
 * resonance. On indoor pages, surf gain drops to 20% of the surface level.
 */
export function computeSoundscapeParams(depth: number, route: string): SoundscapeParams {
  const d = clamp01(depth)
  const outdoor = normalizeRoute(route) === '/'
  if (!outdoor) {
    return {
      cutoffHz: INDOOR_CUTOFF_HZ,
      q: 0.7,
      gain: Number((SURFACE_SURF_GAIN * INDOOR_GAIN_SCALE).toFixed(4)),
      outdoor: false,
    }
  }
  const cutoffHz = Number((SURFACE_CUTOFF_HZ * (DEEP_CUTOFF_HZ / SURFACE_CUTOFF_HZ) ** d).toFixed(2))
  const q = Number((0.7 + d * 1.4).toFixed(3))
  const gain = Math.min(MAX_SURF_GAIN, SURFACE_SURF_GAIN)
  return { cutoffHz, q, gain, outdoor: true }
}

type AudioContextCtor = typeof AudioContext

function getAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & { webkitAudioContext?: AudioContextCtor }
  const Ctor = g.AudioContext ?? g.webkitAudioContext
  return typeof Ctor === 'function' ? Ctor : null
}

function isReducedMotion(): boolean {
  if (typeof globalThis.matchMedia !== 'function') return false
  try {
    return globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

type SoundGraph = {
  ctx: AudioContext
  noiseSource: AudioBufferSourceNode
  highpass: BiquadFilterNode
  depthFilter: BiquadFilterNode
  swellGain: GainNode
  surfGain: GainNode
  masterGain: GainNode
  lfo1: OscillatorNode
  lfo1Gain: GainNode
  lfo2: OscillatorNode
  lfo2Gain: GainNode
}

/**
 * Generates a stereo decorrelated pink-noise buffer (Paul Kellet filter)
 * for warm, organic distant surf without any external audio assets.
 */
function createSurfNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100
  const length = Math.max(1, Math.floor(sampleRate * seconds))
  const buffer = ctx.createBuffer(2, length, sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
      b6 = white * 0.115926
      // Softly normalized and cross-faded at loop edges to prevent seam clicks.
      const edge = Math.min(i, length - 1 - i)
      const fade = edge < 512 ? edge / 512 : 1
      data[i] = Math.max(-1, Math.min(1, pink * 0.11)) * fade
    }
  }
  return buffer
}

function buildSoundGraph(ctx: AudioContext, initial: SoundscapeParams): SoundGraph {
  const now = ctx.currentTime

  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = createSurfNoiseBuffer(ctx, 4)
  noiseSource.loop = true

  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.setValueAtTime(55, now)
  highpass.Q.setValueAtTime(0.5, now)

  const depthFilter = ctx.createBiquadFilter()
  depthFilter.type = 'lowpass'
  depthFilter.frequency.setValueAtTime(initial.cutoffHz, now)
  depthFilter.Q.setValueAtTime(initial.q, now)

  // Swell envelope breathes gently between 0.28 and 1.0 via two asynchronous LFOs.
  const swellGain = ctx.createGain()
  swellGain.gain.setValueAtTime(0.64, now)

  const lfo1 = ctx.createOscillator()
  lfo1.type = 'sine'
  lfo1.frequency.setValueAtTime(LFO_PRIMARY_HZ, now)
  const lfo1Gain = ctx.createGain()
  lfo1Gain.gain.setValueAtTime(0.22, now)
  lfo1.connect(lfo1Gain)
  lfo1Gain.connect(swellGain.gain)

  const lfo2 = ctx.createOscillator()
  lfo2.type = 'sine'
  lfo2.frequency.setValueAtTime(LFO_SECONDARY_HZ, now)
  const lfo2Gain = ctx.createGain()
  lfo2Gain.gain.setValueAtTime(0.14, now)
  lfo2.connect(lfo2Gain)
  lfo2Gain.connect(swellGain.gain)

  const surfGain = ctx.createGain()
  surfGain.gain.setValueAtTime(initial.gain, now)

  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0, now)

  noiseSource.connect(highpass)
  highpass.connect(depthFilter)
  depthFilter.connect(swellGain)
  swellGain.connect(surfGain)
  surfGain.connect(masterGain)
  masterGain.connect(ctx.destination)

  noiseSource.start(now)
  lfo1.start(now)
  lfo2.start(now)

  return {
    ctx,
    noiseSource,
    highpass,
    depthFilter,
    swellGain,
    surfGain,
    masterGain,
    lfo1,
    lfo1Gain,
    lfo2,
    lfo2Gain,
  }
}

let enabled = false
let depth = 0
let route = '/'
let graph: SoundGraph | null = null
let unsubBus: (() => void) | null = null
const listeners = new Set<() => void>()

const SERVER_SNAPSHOT: SoundscapeSnapshot = Object.freeze({
  enabled: false,
  supported: false,
  depth: 0,
  route: '/',
  outdoor: true,
})

function buildSnapshot(): SoundscapeSnapshot {
  return {
    enabled,
    supported: getAudioContextCtor() !== null,
    depth,
    route,
    outdoor: normalizeRoute(route) === '/',
  }
}

let snapshot: SoundscapeSnapshot = buildSnapshot()

function emit(): void {
  snapshot = buildSnapshot()
  listeners.forEach((listener) => listener())
}

function applyAcoustics(timeConstant = 0.16): void {
  if (!graph) return
  const params = computeSoundscapeParams(depth, route)
  const now = graph.ctx.currentTime
  graph.depthFilter.frequency.setTargetAtTime(params.cutoffHz, now, timeConstant)
  graph.depthFilter.Q.setTargetAtTime(params.q, now, timeConstant)
  graph.surfGain.gain.setTargetAtTime(params.gain, now, timeConstant)
}

function attachPaintBus(): void {
  if (unsubBus) return
  unsubBus = onPaint('home', (signal) => {
    if (signal.type === 'depth') {
      setSoundDepth(signal.value)
    }
  })
}

function detachPaintBus(): void {
  if (!unsubBus) return
  unsubBus()
  unsubBus = null
}

/** Returns whether Web Audio is available in this runtime (never instantiates AudioContext). */
export function isSoundscapeSupported(): boolean {
  return getAudioContextCtor() !== null
}

/** Returns whether the soundscape is currently enabled. */
export function isSoundscapeEnabled(): boolean {
  return enabled
}

/**
 * Enables or disables the procedural soundscape.
 * AudioContext is lazily created only on the first enable call.
 */
export function setSoundscapeEnabled(next: boolean): boolean {
  if (next) {
    const Ctor = getAudioContextCtor()
    if (!Ctor) {
      if (enabled) {
        enabled = false
        emit()
      }
      return false
    }

    attachPaintBus()

    if (!graph) {
      try {
        const ctx = new Ctor()
        graph = buildSoundGraph(ctx, computeSoundscapeParams(depth, route))
      } catch {
        detachPaintBus()
        enabled = false
        emit()
        return false
      }
    }

    if (graph.ctx.state === 'suspended') {
      void Promise.resolve(graph.ctx.resume()).catch(() => {})
    }

    applyAcoustics(0.18)
    const now = graph.ctx.currentTime
    graph.masterGain.gain.cancelScheduledValues(now)
    graph.masterGain.gain.setTargetAtTime(1, now, 0.25)

    enabled = true
    emit()
    return true
  }

  detachPaintBus()
  if (graph) {
    const now = graph.ctx.currentTime
    graph.masterGain.gain.cancelScheduledValues(now)
    graph.masterGain.gain.setTargetAtTime(0, now, 0.06)
    if (graph.ctx.state !== 'closed') {
      void Promise.resolve(graph.ctx.suspend()).catch(() => {})
    }
  }

  if (enabled) {
    enabled = false
    emit()
  }
  return false
}

/** Toggles the soundscape on or off; returns the resulting enabled state. */
export function toggleSoundscape(): boolean {
  return setSoundscapeEnabled(!enabled)
}

/** Updates underwater scroll depth (`0..1`) and smoothly sweeps the low-pass filter. */
export function setSoundDepth(nextDepth: number): void {
  const clamped = clamp01(nextDepth)
  if (clamped === depth && !graph) return
  const changed = clamped !== depth
  depth = clamped
  applyAcoustics(0.14)
  if (changed) emit()
}

/** Updates the active route so outdoor `/` surf recedes to a 20% indoor room hush elsewhere. */
export function setSoundRoute(pathname: string): void {
  const nextRoute = normalizeRoute(pathname)
  if (nextRoute === route && !graph) return
  const changed = nextRoute !== route
  route = nextRoute
  applyAcoustics(0.28)
  if (changed) emit()
}

function createNoiseSlice(ctx: AudioContext, durationSec: number, sparseRate = 1): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100
  const length = Math.max(1, Math.floor(sampleRate * durationSec))
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    if (sparseRate >= 1 || Math.random() < sparseRate) {
      data[i] = Math.random() * 2 - 1
    } else {
      data[i] = 0
    }
  }
  return buffer
}

function triggerBurnFoley(ctx: AudioContext): void {
  const now = ctx.currentTime
  const duration = 0.45

  // 1. Warm low cellulose whoosh (~450ms)
  const whooshSrc = ctx.createBufferSource()
  whooshSrc.buffer = createNoiseSlice(ctx, duration, 1)

  const whooshFilter = ctx.createBiquadFilter()
  whooshFilter.type = 'bandpass'
  whooshFilter.frequency.setValueAtTime(420, now)
  whooshFilter.frequency.exponentialRampToValueAtTime(160, now + duration)
  whooshFilter.Q.setValueAtTime(1.2, now)

  const whooshGain = ctx.createGain()
  whooshGain.gain.setValueAtTime(0.0001, now)
  whooshGain.gain.linearRampToValueAtTime(0.055, now + 0.06)
  whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  whooshSrc.connect(whooshFilter)
  whooshFilter.connect(whooshGain)
  whooshGain.connect(ctx.destination)
  whooshSrc.onended = () => {
    whooshSrc.disconnect()
    whooshFilter.disconnect()
    whooshGain.disconnect()
  }
  whooshSrc.start(now)
  whooshSrc.stop(now + duration)

  // 2. Soft dry-paper cellulose crackle impulses (~420ms)
  const crackleDur = 0.42
  const crackleSrc = ctx.createBufferSource()
  crackleSrc.buffer = createNoiseSlice(ctx, crackleDur, 0.008)

  const crackleFilter = ctx.createBiquadFilter()
  crackleFilter.type = 'bandpass'
  crackleFilter.frequency.setValueAtTime(2800, now)
  crackleFilter.Q.setValueAtTime(1.6, now)

  const crackleGain = ctx.createGain()
  crackleGain.gain.setValueAtTime(0.0001, now)
  crackleGain.gain.linearRampToValueAtTime(0.045, now + 0.05)
  crackleGain.gain.exponentialRampToValueAtTime(0.0001, now + crackleDur)

  crackleSrc.connect(crackleFilter)
  crackleFilter.connect(crackleGain)
  crackleGain.connect(ctx.destination)
  crackleSrc.onended = () => {
    crackleSrc.disconnect()
    crackleFilter.disconnect()
    crackleGain.disconnect()
  }
  crackleSrc.start(now)
  crackleSrc.stop(now + crackleDur)
}

function triggerFilmFoley(ctx: AudioContext): void {
  const now = ctx.currentTime
  const totalDur = 0.045

  // Crisp mechanical 35mm canister ratchet click (two tiny staggered teeth)
  const clickSrc = ctx.createBufferSource()
  clickSrc.buffer = createNoiseSlice(ctx, 0.025, 1)

  const clickFilter = ctx.createBiquadFilter()
  clickFilter.type = 'bandpass'
  clickFilter.frequency.setValueAtTime(2400, now)
  clickFilter.Q.setValueAtTime(3.5, now)

  const clickGain = ctx.createGain()
  clickGain.gain.setValueAtTime(0.055, now)
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022)

  clickSrc.connect(clickFilter)
  clickFilter.connect(clickGain)
  clickGain.connect(ctx.destination)
  clickSrc.onended = () => {
    clickSrc.disconnect()
    clickFilter.disconnect()
    clickGain.disconnect()
  }
  clickSrc.start(now)
  clickSrc.stop(now + 0.025)

  // Secondary latch settle ping
  const latchStart = now + 0.016
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(1650, latchStart)
  osc.frequency.exponentialRampToValueAtTime(920, now + totalDur)

  const oscGain = ctx.createGain()
  oscGain.gain.setValueAtTime(0.04, latchStart)
  oscGain.gain.exponentialRampToValueAtTime(0.0001, now + totalDur)

  osc.connect(oscGain)
  oscGain.connect(ctx.destination)
  osc.onended = () => {
    osc.disconnect()
    oscGain.disconnect()
  }
  osc.start(latchStart)
  osc.stop(now + totalDur)
}

function triggerTickFoley(ctx: AudioContext): void {
  const now = ctx.currentTime
  const duration = 0.025

  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(320, now)
  osc.frequency.exponentialRampToValueAtTime(140, now + duration)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1100, now)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.045, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  osc.onended = () => {
    osc.disconnect()
    filter.disconnect()
    gain.disconnect()
  }
  osc.start(now)
  osc.stop(now + duration)
}

/**
 * Triggers a physical procedural micro-foley cue.
 * No-op when soundscape is disabled, unsupported, or reduced motion is active.
 */
export function playFoley(kind: FoleyKind): void {
  if (!enabled || !graph || isReducedMotion()) return
  const { ctx } = graph
  if (ctx.state === 'closed') return
  try {
    switch (kind) {
      case 'burn':
        triggerBurnFoley(ctx)
        break
      case 'film':
        triggerFilmFoley(ctx)
        break
      case 'tick':
        triggerTickFoley(ctx)
        break
    }
  } catch {
    // Ignore transient Web Audio scheduling failures.
  }
}

/** Referentially stable snapshot for `useSyncExternalStore`. */
export function getSoundscapeSnapshot(): SoundscapeSnapshot {
  const supported = getAudioContextCtor() !== null
  if (snapshot.supported !== supported) {
    snapshot = buildSnapshot()
  }
  return snapshot
}

function getServerSnapshot(): SoundscapeSnapshot {
  return SERVER_SNAPSHOT
}

/** Subscribes to soundscape state changes (`useSyncExternalStore`-ready). */
export function subscribeSoundscape(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** React hook for building a minimal sound toggle UI. */
export function useSoundscape() {
  const state = useSyncExternalStore(subscribeSoundscape, getSoundscapeSnapshot, getServerSnapshot)
  return {
    ...state,
    toggle: toggleSoundscape,
    setEnabled: setSoundscapeEnabled,
    playFoley,
  }
}

/**
 * Tears down any active AudioContext, unsubscribes from the paint bus, and
 * resets internal state back to disabled defaults. Intended for unit tests.
 */
export function resetSoundscape(): void {
  detachPaintBus()
  if (graph) {
    try {
      graph.noiseSource.stop()
      graph.lfo1.stop()
      graph.lfo2.stop()
    } catch {
      // Nodes may already be stopped.
    }
    if (graph.ctx.state !== 'closed') {
      void Promise.resolve(graph.ctx.close()).catch(() => {})
    }
    graph = null
  }
  enabled = false
  depth = 0
  route = '/'
  emit()
}
