import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useQuiet, useWords } from '../hooks'
import { createArchiveStage, type ArchiveStageHandle } from './archiveScene'
import { FORMER_ERAS, type EraId } from './data'

/**
 * 3D painterly coastal archive stage. Renders six sculptural monuments
 * through the site's oil-painting post-process pass. Clicking an unfocused
 * monument turns the camera to it; clicking the focused monument enters
 * `/former/:era`. Falls back cleanly to a plain index when WebGL2 is absent.
 */
export default function ArchiveStage3D({
  activeEra,
  onSelectEra,
}: {
  activeEra: EraId
  onSelectEra: (era: EraId) => void
}) {
  const w = useWords()
  const quiet = useQuiet()
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ArchiveStageHandle | null>(null)
  const last = useRef<ArchiveStageHandle | null>(null)
  const broken = useRef(false)
  const initialEraRef = useRef(activeEra)
  const moveRaf = useRef(0)
  const pendingMove = useRef<{ clientX: number; clientY: number; isMouse: boolean } | null>(null)

  const [flat, setFlat] = useState(() => typeof WebGL2RenderingContext === 'undefined')
  const [hovered, setHovered] = useState<EraId | null>(null)

  useEffect(() => {
    const el = root.current
    const cv = canvas.current
    if (!el || !cv || broken.current || flat) return

    let handle: ArchiveStageHandle
    try {
      handle = createArchiveStage(cv, initialEraRef.current, quiet)
    } catch {
      broken.current = true
      last.current = null
      queueMicrotask(() => setFlat(true))
      return
    }

    stage.current = handle
    last.current = handle

    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      handle.resize(rect.width, rect.height)
    }

    const ro = new ResizeObserver(([entry]) => {
      handle.resize(entry.contentRect.width, entry.contentRect.height)
    })
    ro.observe(el)

    const io = new IntersectionObserver(([entry]) => {
      handle.setVisible(entry.isIntersecting)
    })
    io.observe(el)

    return () => {
      if (moveRaf.current) {
        cancelAnimationFrame(moveRaf.current)
        moveRaf.current = 0
      }
      pendingMove.current = null
      ro.disconnect()
      io.disconnect()
      handle.dispose()
      stage.current = null
    }
  }, [quiet, flat])

  useEffect(
    () => () => {
      if (moveRaf.current) {
        cancelAnimationFrame(moveRaf.current)
        moveRaf.current = 0
      }
      pendingMove.current = null
      last.current?.loseContext()
    },
    [],
  )

  useEffect(() => {
    initialEraRef.current = activeEra
    stage.current?.setEra(activeEra)
  }, [activeEra])

  const localPos = (e: ReactMouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, r }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!stage.current) return
    pendingMove.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      isMouse: e.pointerType === 'mouse',
    }
    if (moveRaf.current) return
    moveRaf.current = requestAnimationFrame(() => {
      moveRaf.current = 0
      const next = pendingMove.current
      pendingMove.current = null
      const s = stage.current
      const el = root.current
      if (!next || !s || !el) return
      const r = el.getBoundingClientRect()
      const x = next.clientX - r.left
      const y = next.clientY - r.top
      if (next.isMouse && !quiet) {
        s.point((x / Math.max(1, r.width)) * 2 - 1, (y / Math.max(1, r.height)) * 2 - 1)
      }
      const hit = s.hitTest(x, y)
      setHovered((prev) => (prev === hit ? prev : hit))
    })
  }

  const onCanvasClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const s = stage.current
    if (!s) return
    const { x, y } = localPos(e)
    const hit = s.hitTest(x, y)
    if (hit) onSelectEra(hit)
  }

  const hoveredEra = hovered ? FORMER_ERAS.find((item) => item.id === hovered) : null
  const hoveredIsActive = hoveredEra?.id === activeEra

  return (
    <div
      ref={root}
      className="a-former-stage"
      data-flat={flat ? '' : undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        if (moveRaf.current) {
          cancelAnimationFrame(moveRaf.current)
          moveRaf.current = 0
        }
        pendingMove.current = null
        stage.current?.point(0, 0)
        setHovered((prev) => (prev === null ? prev : null))
      }}
      style={{ cursor: hovered ? 'pointer' : undefined }}
    >
      {!flat ? (
        <>
          <canvas
            ref={canvas}
            className="a-former-canvas"
            role="img"
            aria-label={w(
              '旧址三维潮滩展台：点击模型切换六代旧首页，再点一次直接进入',
              '3D coastal archive stage: click a sculpture to focus any of the six retired homepages, click again to open it',
            )}
            onClick={onCanvasClick}
          />
          <p className="a-former-stage-caption" aria-live="polite">
            {hoveredEra
              ? hoveredIsActive
                ? w(
                    `再点一次进入正式首页 · ${hoveredEra.title[0]}`,
                    `Click again to open homepage · ${hoveredEra.title[1]}`,
                  )
                : w(
                    `点击切换视角 · ${hoveredEra.title[0]}`,
                    `Click to focus · ${hoveredEra.title[1]}`,
                  )
              : w(
                  '点击潮滩上的模型切换年代，再点一次直接进入这一版正式首页',
                  'Click any sculpture to focus an era, click again to open its full homepage',
                )}
          </p>
        </>
      ) : (
        <div className="a-former-flat" role="region" aria-label={w('旧址索引', 'Former sites index')}>
          {FORMER_ERAS.map((era) => {
            const active = era.id === activeEra
            return (
              <button
                key={era.id}
                type="button"
                className="a-former-flat-item"
                aria-pressed={active}
                onClick={() => onSelectEra(era.id)}
              >
                <span className="a-former-flat-date">{era.date}</span>
                <strong>{w(...era.title)}</strong>
                <span>{w(...era.monument)}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
