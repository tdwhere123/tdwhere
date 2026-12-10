import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { MoveHorizontal, X } from 'lucide-react'
import { useQuiet, useWords } from '../hooks'
import { Art } from '../components/Primitives'
import { filmImage, rolls } from '../film'

type ViewMode = 'raw' | 'painted' | 'compare'
type ViewTransitionHandle = { finished: Promise<void> }
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void | Promise<void>) => ViewTransitionHandle
}

const vtName = (rollId: string, frameName: string) =>
  `film-frame-${`${rollId}-${frameName}`.replace(/[^a-zA-Z0-9_-]/g, '_')}`

/**
 * One frame, full screen and nothing else: the roll's strip along the
 * bottom, and above, a switch between the frame as shot, repainted oil
 * development, and interactive split comparison. Arrow keys step through
 * the roll; Escape returns to the open roll in the collection.
 */
export default function FilmViewer() {
  const w = useWords(),
    quiet = useQuiet(),
    navigate = useNavigate(),
    params = useParams()
  const roll = rolls.find((r) => r.id === params.roll),
    at = roll?.frames.findIndex((f) => f.name === params.frame) ?? -1
  const frame = roll?.frames[at]
  const [mode, setMode] = useState<ViewMode>('raw'),
    [developedFor, setDevelopedFor] = useState<string | null>(null),
    [revealedFor, setRevealedFor] = useState<string | null>(null),
    [ratio, setRatio] = useState(3 / 2),
    [split, setSplit] = useState(52)
  const strip = useRef<HTMLOListElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const splitRef = useRef(52)
  const closingRef = useRef(false)

  useEffect(() => {
    void import('./Film')
  }, [])

  useEffect(() => {
    if (!frame) return
    let live = true
    // Generated metadata avoids decoding the original just to measure its aspect ratio.
    if (!frame.width || !frame.height) {
      const image = new Image()
      image.src = frame.src
      image
        .decode()
        .then(() => live && setRatio(image.naturalWidth / image.naturalHeight))
        .catch(() => {
          /* the image element shows the failure; keep the last proportions */
        })
    }
    strip.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({
        block: 'nearest',
        inline: 'center',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    return () => {
      live = false
    }
  }, [frame])

  useEffect(() => {
    if (!frame || mode !== 'painted') return
    if (quiet) {
      const id = requestAnimationFrame(() => setRevealedFor(frame.id))
      return () => cancelAnimationFrame(id)
    }
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setRevealedFor(frame.id))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [frame, mode, quiet])

  const closeViewer = useCallback(() => {
    if (!roll || !frame || closingRef.current) return
    const to = `/film?roll=${roll.id}`
    const state = { fromRoll: roll.id, fromFrame: frame.name }
    const doc = document as ViewTransitionDocument
    const canTransition =
      typeof doc.startViewTransition === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!canTransition) {
      navigate(to, { state })
      return
    }
    closingRef.current = true
    document.documentElement.classList.add('a-film-vt')
    const vt = doc.startViewTransition(async () => {
      await import('./Film')
      flushSync(() => {
        navigate(to, { state })
      })
      await new Promise<void>((resolve) => setTimeout(resolve, 16))
    })
    void vt.finished.finally(() => {
      document.documentElement.classList.remove('a-film-vt')
      closingRef.current = false
    })
  }, [roll, frame, navigate])

  useEffect(() => {
    if (!roll) return
    const go = (i: number) =>
      navigate(`/film/${roll.id}/${roll.frames[(i + roll.frames.length) % roll.frames.length].name}`, {
        replace: true,
      })
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        e.preventDefault()
        closeViewer()
        return
      }
      if ((e.target as HTMLElement | null)?.getAttribute('role') === 'slider') return
      if (e.key === 'ArrowRight') go(at + 1)
      else if (e.key === 'ArrowLeft') go(at - 1)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [roll, at, navigate, closeViewer])

  if (!roll || !frame) return <Navigate to="/film" replace />

  const alt = w(frame.alt.zh, frame.alt.en)
  const preview = filmImage(frame, 'preview')
  const showArt = mode !== 'raw' || developedFor === frame.id
  const isRevealed = mode === 'painted' && (quiet || revealedFor === frame.id)

  const chooseMode = (next: ViewMode) => {
    setMode(next)
    if (next !== 'raw') setDevelopedFor(frame.id)
    if (next === 'raw') setRevealedFor(null)
    if (next === 'compare' && frameRef.current) {
      frameRef.current.style.setProperty('--a-split', `${splitRef.current.toFixed(2)}%`)
    }
  }

  const applySplit = (pct: number) => {
    const clamped = Math.max(2, Math.min(98, pct))
    splitRef.current = clamped
    const el = frameRef.current
    if (!el) return
    el.style.setProperty('--a-split', `${clamped.toFixed(2)}%`)
    el.dataset.edge = clamped < 16 ? 'left' : clamped > 84 ? 'right' : ''
  }

  const updatePointer = (clientX: number, clientY: number, moveSplit: boolean) => {
    const el = frameRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100))
    if (!quiet && mode !== 'raw') {
      el.style.setProperty('--a-lx', `${xPct.toFixed(1)}%`)
      el.style.setProperty('--a-ly', `${yPct.toFixed(1)}%`)
      el.dataset.lit = 'true'
    }
    if (moveSplit) {
      applySplit(xPct)
      el.dataset.scrubbed = 'true'
    }
  }

  const onFramePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (mode !== 'compare') return
    draggingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    updatePointer(e.clientX, e.clientY, true)
  }

  const onFramePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const moveSplit = mode === 'compare' && (draggingRef.current || e.pointerType === 'mouse')
    if (mode === 'raw') return
    updatePointer(e.clientX, e.clientY, moveSplit)
  }

  const onFramePointerEnd = () => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setSplit(Math.round(splitRef.current))
  }

  const onFramePointerLeave = () => {
    if (frameRef.current) delete frameRef.current.dataset.lit
    if (mode === 'compare') setSplit(Math.round(splitRef.current))
  }

  const onCurtainKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const next = Math.max(2, splitRef.current - 5)
      applySplit(next)
      setSplit(Math.round(next))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = Math.min(98, splitRef.current + 5)
      applySplit(next)
      setSplit(Math.round(next))
    } else if (e.key === 'Home') {
      e.preventDefault()
      applySplit(2)
      setSplit(2)
    } else if (e.key === 'End') {
      e.preventDefault()
      applySplit(98)
      setSplit(98)
    }
  }

  const onCloseClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    closeViewer()
  }

  const frameStyle = {
    viewTransitionName: vtName(roll.id, frame.name),
  } as CSSProperties

  return (
    <div
      className="a-viewer"
      data-mode={mode}
      style={
        {
          '--a-ratio': frame.width && frame.height ? frame.width / frame.height : ratio,
        } as CSSProperties
      }
    >
      <div className="a-viewer-bar">
        <Link
          to={`/film?roll=${roll.id}`}
          onClick={onCloseClick}
          className="a-viewer-close"
          aria-label={w('回到胶片集', 'Back to the collection')}
        >
          <X size={20} aria-hidden="true" />
        </Link>
        <p>
          {w(roll.title.zh, roll.title.en)}
          <span>
            {String(at + 1).padStart(2, '0')} / {String(roll.frames.length).padStart(2, '0')}
          </span>
        </p>
        <div role="group" aria-label={w('显示方式', 'Show as')}>
          <button type="button" aria-pressed={mode === 'raw'} onClick={() => chooseMode('raw')}>
            {w('原片', 'As shot')}
          </button>
          <button type="button" aria-pressed={mode === 'painted'} onClick={() => chooseMode('painted')}>
            {w('油画', 'Repainted')}
          </button>
          <button type="button" aria-pressed={mode === 'compare'} onClick={() => chooseMode('compare')}>
            {w('显影', 'Compare')}
          </button>
        </div>
      </div>
      <figure className="a-viewer-stage">
        <div
          ref={frameRef}
          className="a-viewer-frame"
          data-mode={mode}
          data-vt=""
          style={frameStyle}
          onPointerDown={onFramePointerDown}
          onPointerMove={onFramePointerMove}
          onPointerUp={onFramePointerEnd}
          onPointerCancel={onFramePointerEnd}
          onPointerLeave={onFramePointerLeave}
        >
          {preview.src !== frame.src && (
            <img
              className="a-viewer-preview"
              src={preview.src}
              style={{ objectPosition: frame.focus }}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
          )}
          <img
            key={frame.id}
            className="a-viewer-photo"
            src={frame.src}
            style={{ objectPosition: frame.focus }}
            alt={alt}
            draggable={false}
          />
          {showArt && (
            <div
              key={frame.id}
              className="a-viewer-oil"
              data-mode={mode}
              data-reveal={isRevealed ? 'open' : 'seed'}
            >
              <Art frame={frame} eager />
              <div className="a-viewer-sheen" aria-hidden="true" />
            </div>
          )}
          {mode === 'compare' && (
            <>
              <div
                className="a-viewer-curtain"
                role="slider"
                tabIndex={0}
                aria-label={w('拖动对照油画显影与原片', 'Drag to compare repainted oil and 35mm film')}
                aria-valuemin={2}
                aria-valuemax={98}
                aria-valuenow={split}
                onKeyDown={onCurtainKeyDown}
              >
                <span className="a-viewer-curtain-cue" aria-hidden="true">
                  <MoveHorizontal size={14} strokeWidth={1.6} />
                </span>
              </div>
              <span className="a-viewer-tag a-viewer-tag-left a-edge-print" aria-hidden="true">
                {w('油画', 'Oil')}
              </span>
              <span className="a-viewer-tag a-viewer-tag-right a-edge-print" aria-hidden="true">
                {w('原片', '35mm')}
              </span>
            </>
          )}
        </div>
      </figure>
      <ol className="a-viewer-strip" ref={strip} aria-label={w('这一卷', 'This roll')}>
        {roll.frames.map((f, i) => (
          <li key={f.id}>
            <Link
              to={`/film/${roll.id}/${f.name}`}
              replace
              aria-current={i === at ? 'true' : undefined}
              aria-label={w(`第 ${i + 1} 格`, `Frame ${i + 1}`)}
            >
              <img
                {...filmImage(f, 'thumbnail')}
                style={{ objectPosition: f.focus }}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
