import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { paint } from './paint/bus'
import {
  DEEP_CUTOFF_HZ,
  INDOOR_GAIN_SCALE,
  LFO_PRIMARY_HZ,
  LFO_SECONDARY_HZ,
  MAX_SURF_GAIN,
  SURFACE_CUTOFF_HZ,
  SURFACE_SURF_GAIN,
  computeSoundscapeParams,
  getSoundscapeSnapshot,
  isSoundscapeEnabled,
  isSoundscapeSupported,
  playFoley,
  resetSoundscape,
  setSoundDepth,
  setSoundRoute,
  setSoundscapeEnabled,
  subscribeSoundscape,
  toggleSoundscape,
} from './soundscape'

type ParamCall = {
  method: 'setValueAtTime' | 'setTargetAtTime' | 'linearRampToValueAtTime' | 'exponentialRampToValueAtTime'
  value: number
  time: number
  timeConstant?: number
}

class FakeAudioParam {
  value = 0
  readonly calls: ParamCall[] = []
  cancelScheduledValues = vi.fn()

  setValueAtTime(value: number, time: number) {
    this.value = value
    this.calls.push({ method: 'setValueAtTime', value, time })
    return this
  }

  setTargetAtTime(value: number, time: number, timeConstant: number) {
    this.value = value
    this.calls.push({ method: 'setTargetAtTime', value, time, timeConstant })
    return this
  }

  linearRampToValueAtTime(value: number, time: number) {
    this.value = value
    this.calls.push({ method: 'linearRampToValueAtTime', value, time })
    return this
  }

  exponentialRampToValueAtTime(value: number, time: number) {
    this.value = value
    this.calls.push({ method: 'exponentialRampToValueAtTime', value, time })
    return this
  }
}

class FakeAudioNode {
  connect = vi.fn()
  disconnect = vi.fn()
}

class FakeGainNode extends FakeAudioNode {
  readonly gain = new FakeAudioParam()
}

class FakeBiquadFilterNode extends FakeAudioNode {
  type: BiquadFilterType = 'lowpass'
  readonly frequency = new FakeAudioParam()
  readonly Q = new FakeAudioParam()
}

class FakeOscillatorNode extends FakeAudioNode {
  type: OscillatorType = 'sine'
  readonly frequency = new FakeAudioParam()
  onended: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
}

class FakeBufferSourceNode extends FakeAudioNode {
  buffer: AudioBuffer | null = null
  loop = false
  onended: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = []

  currentTime = 1
  sampleRate = 44100
  state: AudioContextState = 'running'
  readonly destination = new FakeAudioNode()
  readonly gains: FakeGainNode[] = []
  readonly filters: FakeBiquadFilterNode[] = []
  readonly oscillators: FakeOscillatorNode[] = []
  readonly bufferSources: FakeBufferSourceNode[] = []

  resume = vi.fn(async () => {
    this.state = 'running'
  })

  suspend = vi.fn(async () => {
    this.state = 'suspended'
  })

  close = vi.fn(async () => {
    this.state = 'closed'
  })

  constructor() {
    FakeAudioContext.instances.push(this)
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    const channelData = Array.from({ length: channels }, () => new Float32Array(length))
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: (ch: number) => channelData[ch],
    } as unknown as AudioBuffer
  }

  createGain() {
    const node = new FakeGainNode()
    this.gains.push(node)
    return node as unknown as GainNode
  }

  createBiquadFilter() {
    const node = new FakeBiquadFilterNode()
    this.filters.push(node)
    return node as unknown as BiquadFilterNode
  }

  createOscillator() {
    const node = new FakeOscillatorNode()
    this.oscillators.push(node)
    return node as unknown as OscillatorNode
  }

  createBufferSource() {
    const node = new FakeBufferSourceNode()
    this.bufferSources.push(node)
    return node as unknown as AudioBufferSourceNode
  }
}

describe('soundscape', () => {
  beforeEach(() => {
    FakeAudioContext.instances = []
    paint('home', { type: 'depth', value: 0 })
    resetSoundscape()
  })

  afterEach(() => {
    paint('home', { type: 'depth', value: 0 })
    resetSoundscape()
    vi.unstubAllGlobals()
  })

  it('computes accurate acoustic parameters for surface, deep dive, and indoor routes', () => {
    const surface = computeSoundscapeParams(0, '/')
    expect(surface.outdoor).toBe(true)
    expect(surface.cutoffHz).toBeCloseTo(SURFACE_CUTOFF_HZ, 1)
    expect(surface.gain).toBeLessThanOrEqual(MAX_SURF_GAIN)

    const mid = computeSoundscapeParams(0.5, '/')
    expect(mid.cutoffHz).toBeLessThan(surface.cutoffHz)
    expect(mid.cutoffHz).toBeGreaterThan(DEEP_CUTOFF_HZ)

    const deep = computeSoundscapeParams(1, '/')
    expect(deep.cutoffHz).toBeCloseTo(DEEP_CUTOFF_HZ, 1)
    expect(deep.q).toBeGreaterThan(surface.q)
    expect(deep.gain).toBeLessThanOrEqual(MAX_SURF_GAIN)

    const indoor = computeSoundscapeParams(0, '/blog')
    expect(indoor.outdoor).toBe(false)
    expect(indoor.gain).toBeCloseTo(SURFACE_SURF_GAIN * INDOOR_GAIN_SCALE, 4)
  })

  it('is strictly safe when AudioContext is absent (SSR / Node / headless)', () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)

    expect(isSoundscapeSupported()).toBe(false)
    expect(isSoundscapeEnabled()).toBe(false)
    expect(setSoundscapeEnabled(true)).toBe(false)
    expect(toggleSoundscape()).toBe(false)
    expect(() => setSoundDepth(0.8)).not.toThrow()
    expect(() => setSoundRoute('/about')).not.toThrow()
    expect(() => playFoley('burn')).not.toThrow()
    expect(isSoundscapeEnabled()).toBe(false)
  })

  it('never instantiates AudioContext until explicitly enabled by a user gesture', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)

    expect(isSoundscapeSupported()).toBe(true)
    expect(isSoundscapeEnabled()).toBe(false)

    setSoundDepth(0.4)
    setSoundRoute('/blog')
    playFoley('burn')
    playFoley('film')
    playFoley('tick')
    getSoundscapeSnapshot()

    expect(FakeAudioContext.instances).toHaveLength(0)

    // Explicit opt-in instantiates the AudioContext lazily
    expect(toggleSoundscape()).toBe(true)
    expect(FakeAudioContext.instances).toHaveLength(1)
    expect(isSoundscapeEnabled()).toBe(true)
  })

  it('synthesizes calm LFO-modulated surf, sweeps filter on paint bus depth, and hushes indoors', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)

    expect(setSoundscapeEnabled(true)).toBe(true)
    const ctx = FakeAudioContext.instances[0]
    expect(ctx).toBeDefined()

    // Looping noise buffer + two asynchronous tidal LFOs (0.09 Hz & 0.14 Hz)
    expect(ctx.bufferSources).toHaveLength(1)
    expect(ctx.bufferSources[0].loop).toBe(true)
    expect(ctx.bufferSources[0].start).toHaveBeenCalledTimes(1)

    const lfoFreqs = ctx.oscillators.map((o) => o.frequency.value)
    expect(lfoFreqs).toEqual([LFO_PRIMARY_HZ, LFO_SECONDARY_HZ])

    const depthFilter = ctx.filters.find((f) => f.type === 'lowpass')
    expect(depthFilter).toBeDefined()
    expect(depthFilter!.frequency.value).toBeCloseTo(SURFACE_CUTOFF_HZ, 1)

    // Surf gain stays gentle (<= 0.08)
    const surfGain = ctx.gains[3]
    expect(surfGain.gain.value).toBeLessThanOrEqual(MAX_SURF_GAIN)
    expect(surfGain.gain.value).toBeCloseTo(SURFACE_SURF_GAIN, 4)

    // Depth signal from the 'home' paint bus sweeps low-pass down toward 230 Hz
    paint('home', { type: 'depth', value: 1 })
    expect(getSoundscapeSnapshot().depth).toBe(1)
    expect(depthFilter!.frequency.value).toBeCloseTo(DEEP_CUTOFF_HZ, 1)
    expect(depthFilter!.Q.value).toBeGreaterThan(1.5)

    // Indoor route drops surf gain down to 20% of surface level
    setSoundRoute('/blog')
    expect(getSoundscapeSnapshot().outdoor).toBe(false)
    expect(surfGain.gain.value).toBeCloseTo(SURFACE_SURF_GAIN * INDOOR_GAIN_SCALE, 4)

    // Returning to '/' restores surface gain
    setSoundRoute('/')
    expect(getSoundscapeSnapshot().outdoor).toBe(true)
    expect(surfGain.gain.value).toBeCloseTo(SURFACE_SURF_GAIN, 4)

    // Disabling suspends context; re-enabling resumes without allocating a second context
    expect(toggleSoundscape()).toBe(false)
    expect(ctx.suspend).toHaveBeenCalledTimes(1)
    expect(toggleSoundscape()).toBe(true)
    expect(FakeAudioContext.instances).toHaveLength(1)
    expect(ctx.resume).toHaveBeenCalledTimes(1)
  })

  it('triggers burn, film, and tick micro-foley only when enabled and motion is allowed', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    let reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))

    setSoundscapeEnabled(true)
    const ctx = FakeAudioContext.instances[0]
    const initialSources = ctx.bufferSources.length
    const initialOscs = ctx.oscillators.length

    playFoley('burn')
    expect(ctx.bufferSources.length).toBe(initialSources + 2)
    expect(ctx.bufferSources.at(-2)!.stop).toHaveBeenCalledWith(ctx.currentTime + 0.45)

    playFoley('film')
    expect(ctx.bufferSources.length).toBe(initialSources + 3)
    expect(ctx.oscillators.length).toBe(initialOscs + 1)
    expect(ctx.oscillators.at(-1)!.stop).toHaveBeenCalledWith(ctx.currentTime + 0.045)

    playFoley('tick')
    expect(ctx.oscillators.length).toBe(initialOscs + 2)
    expect(ctx.oscillators.at(-1)!.stop).toHaveBeenCalledWith(ctx.currentTime + 0.025)

    // Reduced motion suppresses micro-foley completely
    const sourcesBeforeQuiet = ctx.bufferSources.length
    const oscsBeforeQuiet = ctx.oscillators.length
    reducedMotion = true
    playFoley('burn')
    playFoley('film')
    playFoley('tick')
    expect(ctx.bufferSources.length).toBe(sourcesBeforeQuiet)
    expect(ctx.oscillators.length).toBe(oscsBeforeQuiet)

    // Disabled state also suppresses micro-foley
    reducedMotion = false
    setSoundscapeEnabled(false)
    playFoley('burn')
    expect(ctx.bufferSources.length).toBe(sourcesBeforeQuiet)
  })

  it('notifies subscribers and returns referentially stable snapshots', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)

    const a = getSoundscapeSnapshot()
    const b = getSoundscapeSnapshot()
    expect(a).toBe(b)

    const listener = vi.fn()
    const unsub = subscribeSoundscape(listener)

    setSoundscapeEnabled(true)
    expect(listener).toHaveBeenCalledTimes(1)
    const c = getSoundscapeSnapshot()
    expect(c).not.toBe(a)
    expect(c.enabled).toBe(true)

    setSoundRoute('/former/2024')
    expect(listener).toHaveBeenCalledTimes(2)
    expect(getSoundscapeSnapshot().route).toBe('/former/2024')

    unsub()
    setSoundscapeEnabled(false)
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
