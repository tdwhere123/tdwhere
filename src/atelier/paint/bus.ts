import type { Rgb } from './presets'
import type { PaintLight } from './light'

/** Client-space coordinates, so scenes need not know where the painting sits. */
export type PaintSignal =
  /** Retained while an opaque overlay fully covers this painting. */
  | { type: 'suspend'; value: boolean }
  | { type: 'pulse'; x: number; y: number; radius?: number; amount?: number }
  | { type: 'stroke'; x0: number; y0: number; x1: number; y1: number }
  /** A wet brush dragged along a path: smears pigment instead of scraping it. */
  | { type: 'drag'; x0: number; y0: number; x1: number; y1: number }
  | { type: 'glaze'; color: Rgb | null }
  /** Retained sky illumination, independent of pointer and scene color washes. */
  | { type: 'light'; value: PaintLight }
  /** Position in a layered series painting: 0 is the first layer, 1.5 halfway into the third. */
  | { type: 'scene'; at: number }
  /** The tide runs up and takes the paint; null restores the whole painting on a return home. */
  | { type: 'part'; y: number | null }
  /** How much of the painting is laid on the paper (the opening); `at` sets it outright. */
  | { type: 'reveal'; value: number; at?: number; paper?: Rgb }
  /** How far under the surface / zoomed into the canvas the view has travelled, 0..1. */
  | { type: 'depth'; value: number }
  /** Normalized (-1..1) viewport camera pan for zoomed paintings. */
  | { type: 'pan'; x: number; y: number }
  | {
      type: 'mark'
      id: string
      x: number
      y: number
      radius?: number
      on: boolean
    }

type Listener = (signal: PaintSignal) => void
type Held = Extract<PaintSignal, { type: 'glaze' | 'scene' | 'suspend' | 'light' | 'reveal' | 'depth' }>
const channels = new Map<string, Set<Listener>>()
/** Last persistent state per channel, including for engines mounted after an overlay leaves. */
const held = new Map<string, Map<Held['type'], Held>>()

export function onPaint(channel: string, listener: Listener) {
  let set = channels.get(channel)
  if (!set) channels.set(channel, (set = new Set()))
  set.add(listener)
  held.get(channel)?.forEach((signal) => listener(signal))
  return () => {
    set.delete(listener)
    if (!set.size) channels.delete(channel)
  }
}

/** Transient gestures are ignored without an engine; persistent appearance and suspension are kept. */
export function paint(channel: string, signal: PaintSignal) {
  if (signal.type === 'glaze' || signal.type === 'scene' || signal.type === 'suspend' || signal.type === 'light' || signal.type === 'reveal' || signal.type === 'depth') {
    let kept = held.get(channel)
    if (!kept) held.set(channel, (kept = new Map()))
    kept.set(signal.type, signal)
  }
  channels.get(channel)?.forEach((listener) => listener(signal))
}

export function centerOf(el: Element | null | undefined, fx = 0.5, fy = 0.5) {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width * fx, y: r.top + r.height * fy }
}
