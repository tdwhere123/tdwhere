import { useEffect, useRef, useState, type RefObject } from 'react'
import { evidence, graphEdges, recallFixture, type QueryId } from '../model'
import { useQuiet } from '../hooks'
import {
  QUERY_APERTURE_SCREEN,
  computeStageOpticalPlan,
  createMemoryGlassStrata,
  mapEvidenceToScreen,
  type MemoryGlassStrata,
  type ScreenPercent,
} from '../memory/glassStrata'

export type ConstellationHandle = {
  pointerAt(nx: number, ny: number, active: boolean): string | null
  pickAt(nx: number, ny: number): string | null
  focusSlide(id: string, strength?: number): void
}

function FallbackStrata({
  query,
  stage,
  budget,
  inspected,
}: {
  query: QueryId
  stage: number
  budget: number
  inspected: string
}) {
  const { candidates, selected } = recallFixture(query, budget)
  const activeCurrent = new Set(candidates.filter((e) => e.current).map((e) => e.id))
  const selectedIds = new Set(selected.map((e) => e.id))
  const plan = computeStageOpticalPlan({ query, stage, budget, inspected })
  const ax = QUERY_APERTURE_SCREEN.x * 100
  const ay = QUERY_APERTURE_SCREEN.y * 100

  // Sort back-to-front by targetZ so front focused plates draw cleanly over background ones.
  const ordered = [...evidence].sort(
    (a, b) => plan.plates[a.id].targetZ - plan.plates[b.id].targetZ,
  )

  return (
    <svg
      className="a-constellation a-constellation-fallback"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="a-strata-beam" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#e5be75" stopOpacity={0.28 * plan.beamIntensity} />
          <stop offset="52%" stopColor="#c99c52" stopOpacity={0.11 * plan.beamIntensity} />
          <stop offset="100%" stopColor="#5a7b99" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="a-strata-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e7c37c" stopOpacity="0.44" />
          <stop offset="65%" stopColor="#c89a4f" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#c89a4f" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle optical bench rails */}
      <g stroke="#587696" strokeOpacity="0.22" strokeWidth="0.16">
        <line x1="8" y1="88" x2="92" y2="88" />
        <line x1="16" y1="78" x2="84" y2="78" strokeOpacity="0.12" />
        {[18, 30, 42, 54, 66, 78].map((tx) => (
          <line key={tx} x1={tx} y1="86.6" x2={tx} y2="89.4" />
        ))}
      </g>

      {/* Collimated amber query light cone from front aperture */}
      <polygon
        points={`${ax},${ay - 3} 94,14 94,86 ${ax},${ay + 3}`}
        fill="url(#a-strata-beam)"
      />
      <circle
        cx={ax}
        cy={ay}
        r="2.1"
        fill="none"
        stroke="#e2bc78"
        strokeOpacity="0.55"
        strokeWidth="0.24"
      />

      {/* Stage 3+: Refracted optical filaments along graphEdges */}
      {stage >= 3 &&
        graphEdges.map(([aId, bId], idx) => {
          const a = evidence.find((e) => e.id === aId)
          const b = evidence.find((e) => e.id === bId)
          if (!a || !b) return null
          const aActive = activeCurrent.has(aId)
          const bActive = activeCurrent.has(bId)
          if (!aActive && !bActive) return null
          const pa = mapEvidenceToScreen(a, 1.6)
          const pb = mapEvidenceToScreen(b, 1.6)
          const mx = (pa.x + pb.x) * 50
          const my = (pa.y + pb.y) * 50 + (idx % 2 === 0 ? -4.5 : 4.5)
          const bothCurrent = a.current && b.current
          const strong =
            bothCurrent &&
            (stage === 3 ? aActive && bActive : selectedIds.has(aId) && selectedIds.has(bId))
          return (
            <path
              key={`${aId}-${bId}`}
              d={`M ${pa.x * 100} ${pa.y * 100} Q ${mx} ${my} ${pb.x * 100} ${pb.y * 100}`}
              fill="none"
              stroke={!bothCurrent ? '#566876' : strong ? '#e4be73' : '#7f9eb5'}
              strokeOpacity={!bothCurrent ? 0.22 : strong ? 0.65 : 0.26}
              strokeWidth={strong ? 0.32 : 0.18}
              strokeDasharray={!bothCurrent ? '0.9 0.9' : undefined}
            />
          )
        })}

      {/* 9 Darkroom glass negative slides ordered in depth */}
      {ordered.map((item) => {
        const pt = mapEvidenceToScreen(item, 1.6)
        const x = pt.x * 100
        const y = pt.y * 100
        const target = plan.plates[item.id]
        const scale = 0.86 + (target.targetZ + 3.1) * 0.06
        const w = 10.6 * scale
        const h = 11.4 * scale
        const isSelected = target.selected > 0.5
        const isActive = target.active > 0.5
        const isInspected = inspected === item.id
        const opacity = Math.max(0.24, 0.92 - target.blur * 0.58)

        return (
          <g key={item.id} opacity={opacity}>
            {(isActive || isSelected) && (
              <ellipse
                cx={x}
                cy={y}
                rx={w * 0.9}
                ry={h * 0.85}
                fill="url(#a-strata-glow)"
                opacity={isSelected ? 0.85 : 0.45}
              />
            )}
            <rect
              x={x - w * 0.5}
              y={y - h * 0.5}
              width={w}
              height={h}
              rx="0.45"
              fill={
                !item.current
                  ? '#151f2b'
                  : isSelected
                    ? '#433824'
                    : isActive
                      ? '#2d2922'
                      : '#14243a'
              }
              fillOpacity={isSelected ? 0.8 : 0.62}
              stroke={
                isInspected
                  ? '#fff1ce'
                  : isSelected
                    ? '#edd49c'
                    : isActive
                      ? '#c89e57'
                      : '#58748f'
              }
              strokeWidth={isSelected || isInspected ? 0.28 : 0.16}
            />
            {/* Inner negative aperture & emulsion bars */}
            <rect
              x={x - w * 0.4}
              y={y - h * 0.36}
              width={w * 0.8}
              height={h * 0.72}
              fill="none"
              stroke={isSelected ? '#f2dfb3' : '#7b98b2'}
              strokeOpacity={0.34 * (1 - target.blur * 0.6)}
              strokeWidth="0.1"
            />
            {[0, 1, 2].map((row) => (
              <line
                key={row}
                x1={x - w * 0.3}
                y1={y - h * 0.16 + row * h * 0.16}
                x2={x + w * (row === 0 ? 0.22 : row === 1 ? 0.12 : 0.04)}
                y2={y - h * 0.16 + row * h * 0.16}
                stroke={isSelected ? '#f6e3b6' : isActive ? '#dfc085' : '#85a0b8'}
                strokeOpacity={0.48 * (1 - target.blur * 0.6)}
                strokeWidth="0.2"
              />
            ))}
            {!item.current && (
              <line
                x1={x - w * 0.36}
                y1={y - h * 0.32}
                x2={x + w * 0.36}
                y2={y + h * 0.32}
                stroke="#857472"
                strokeOpacity="0.48"
                strokeWidth="0.16"
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

/**
 * 3D Optical Depth-of-Field Darkroom Glass Strata powered by Three.js / WebGL2.
 * Falls back cleanly to a calm SVG glass-slide strata diagram when WebGL2 is unavailable.
 */
export function Constellation({
  query,
  stage,
  budget,
  inspected = 'canvas',
  fieldRef,
  onSlidePositions,
  onFrameProject,
}: {
  query: QueryId
  stage: number
  budget: number
  inspected?: string
  fieldRef?: RefObject<ConstellationHandle | null>
  onSlidePositions?: (positions: Record<string, ScreenPercent>) => void
  onFrameProject?: (positions: Record<string, ScreenPercent>) => void
}) {
  const quiet = useQuiet()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const activeField = useRef<MemoryGlassStrata | null>(null)
  const lastField = useRef<MemoryGlassStrata | null>(null)
  const broken = useRef(false)
  const onPositionsRef = useRef(onSlidePositions)
  const onFrameProjectRef = useRef(onFrameProject)
  const latestState = useRef({ query, stage, budget, inspected })
  const latestQuiet = useRef(quiet)
  const [flat, setFlat] = useState(() => typeof WebGL2RenderingContext === 'undefined')

  useEffect(() => {
    onPositionsRef.current = onSlidePositions
    onFrameProjectRef.current = onFrameProject
  })

  useEffect(() => {
    latestState.current = { query, stage, budget, inspected }
    activeField.current?.setState(latestState.current)
  }, [query, stage, budget, inspected])

  useEffect(() => {
    latestQuiet.current = quiet
    activeField.current?.setQuiet(quiet)
  }, [quiet])

  // Keep label positions synced cleanly to the fallback layout when WebGL2 is absent.
  useEffect(() => {
    if (!flat) return
    const positions: Record<string, ScreenPercent> = {}
    for (const item of evidence) {
      const pt = mapEvidenceToScreen(item, 1.6)
      positions[item.id] = {
        left: pt.x * 100,
        top: Math.min(92, pt.y * 100 + 6.4),
      }
    }
    onPositionsRef.current?.(positions)
  }, [flat])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || flat || broken.current) return

    let field: MemoryGlassStrata
    try {
      field = createMemoryGlassStrata(
        canvas,
        latestState.current,
        latestQuiet.current,
        (positions) => onFrameProjectRef.current?.(positions),
      )
    } catch {
      broken.current = true
      lastField.current = null
      queueMicrotask(() => setFlat(true))
      return
    }

    activeField.current = field
    lastField.current = field

    if (fieldRef) {
      fieldRef.current = {
        pointerAt: (nx, ny, active) => field.setPointerNormalized(nx, ny, active),
        pickAt: (nx, ny) => field.pickSlideAtNormalized(nx, ny),
        focusSlide: (id, strength) => field.focusSlide(id, strength),
      }
    }

    let inView = true
    const syncVisibility = () => {
      field.setVisible(inView && !document.hidden)
    }

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const positions = field.resize(rect.width, rect.height)
      onPositionsRef.current?.(positions)
    }

    const ro = new ResizeObserver(handleResize)
    ro.observe(canvas)

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      syncVisibility()
    })
    io.observe(canvas)

    document.addEventListener('visibilitychange', syncVisibility)
    handleResize()

    return () => {
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', syncVisibility)
      if (fieldRef) fieldRef.current = null
      field.dispose()
      activeField.current = null
    }
  }, [flat, fieldRef])

  // Release the WebGL context only when this canvas unmounts from the page.
  useEffect(() => () => lastField.current?.loseContext(), [])

  if (flat) {
    return (
      <FallbackStrata
        query={query}
        stage={stage}
        budget={budget}
        inspected={inspected}
      />
    )
  }

  return <canvas ref={canvasRef} className="a-constellation" aria-hidden="true" />
}
