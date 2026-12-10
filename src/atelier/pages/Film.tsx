import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useWords } from '../hooks'
import { jumpTo } from '../motion'
import { Art } from '../components/Primitives'
import { Canister } from '../components/Canister'
import { filmImage, rolls, type FilmFrame } from '../film'
import { heroFrame, homePainting } from '../grounds'
import { recordPigmentImprint } from '../pigmentMemory'
import { playFoley } from '../soundscape'

/** The dim painting the collection is laid out over. */
/** The sea from the home page, seen from deep under it. */
const backdrop = heroFrame

type ReturnState = { fromRoll?: string; fromFrame?: string } | null
type ViewTransitionHandle = { finished: Promise<void> }
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void | Promise<void>) => ViewTransitionHandle
}

const vtName = (rollId: string, frameName: string) =>
  `film-frame-${`${rollId}-${frameName}`.replace(/[^a-zA-Z0-9_-]/g, '_')}`

/**
 * The collection: every roll as its canister, newest first. Choosing one
 * pulls its film out into a strip of frames; any frame opens the viewer.
 */
export default function Film() {
  const w = useWords()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const open = rolls.find((r) => r.id === params.get('roll'))
  const navState = location.state as ReturnState
  const [returning, setReturning] = useState<string | null>(() =>
    open && navState?.fromRoll === open.id ? (navState.fromFrame ?? null) : null,
  )
  const [settledRoll, setSettledRoll] = useState<string | null>(() =>
    open && navState?.fromRoll === open.id && navState.fromFrame ? open.id : null,
  )
  const initialReturn = useRef(returning)
  const openingRef = useRef(false)
  const strip = useRef<HTMLElement>(null)

  useEffect(() => {
    if (open) void import('./FilmViewer')
  }, [open])

  useEffect(() => {
    if (!open) return
    const frameName = initialReturn.current
    if (frameName) {
      initialReturn.current = null
      const target = strip.current?.querySelector<HTMLElement>(
        `[data-frame="${CSS.escape(frameName)}"]`,
      )
      if (target) {
        const rect = target.getBoundingClientRect()
        const y = Math.max(0, rect.top + window.scrollY - (window.innerHeight - rect.height) / 2)
        jumpTo(y)
      }
      const timer = window.setTimeout(() => setReturning(null), 700)
      return () => window.clearTimeout(timer)
    }
    strip.current?.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }, [open])

  const choose = (id: string) => {
    setSettledRoll(null)
    setReturning(null)
    const opening = open?.id !== id
    if (opening) {
      const picked = rolls.find((r) => r.id === id)
      recordPigmentImprint({ kind: 'film', stock: picked?.stock, roll: id })
      playFoley('film')
    }
    setParams(open?.id === id ? {} : { roll: id }, { replace: true, preventScrollReset: true })
  }

  const openFrame = (e: MouseEvent<HTMLAnchorElement>, rollId: string, frame: FilmFrame) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (openingRef.current) return
    const to = `/film/${rollId}/${frame.name}`
    const doc = document as ViewTransitionDocument
    const canTransition =
      typeof doc.startViewTransition === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!canTransition) {
      navigate(to)
      return
    }
    openingRef.current = true
    const anchor = e.currentTarget
    anchor.style.viewTransitionName = vtName(rollId, frame.name)
    anchor.dataset.vt = ''
    document.documentElement.classList.add('a-film-vt')
    const vt = doc.startViewTransition(async () => {
      await import('./FilmViewer')
      flushSync(() => {
        navigate(to)
      })
    })
    void vt.finished.finally(() => {
      document.documentElement.classList.remove('a-film-vt')
      anchor.style.viewTransitionName = ''
      delete anchor.dataset.vt
      openingRef.current = false
    })
  }

  const details = open
    ? [open.place && w(open.place.zh, open.place.en), open.stock, open.camera].filter(Boolean)
    : []

  return (
    <div className="a-film">
      <div className="a-film-backdrop" aria-hidden="true">
        <Art frame={backdrop} prepared={homePainting().src} still />
      </div>
      <header className="a-film-head">
        <h1 data-rise>{w('胶片', 'Film')}</h1>
        <p>
          {w(
            '平时拍的 35mm 胶片，拍完就一卷一卷收在这儿。点一个胶卷筒把底片拉出来，点开单张可以看原片，也能切到油画重绘版。',
            '35mm film rolls I’ve shot, added one roll at a time. Click a canister to pull out the strip, and open any frame to view it as shot or in the repainted oil version.',
          )}
        </p>
      </header>
      <ul className="a-shelf" aria-label={w('胶卷', 'Rolls')}>
        {rolls.map((roll) => (
          <li key={roll.id}>
            <button
              type="button"
              aria-expanded={open?.id === roll.id}
              aria-controls="a-roll-open"
              onClick={() => choose(roll.id)}
            >
              {roll.canister ? (
                <img
                  className="a-canister a-canister-photo"
                  src={roll.canister}
                  alt=""
                  data-open={open?.id === roll.id ? '' : undefined}
                  draggable={false}
                />
              ) : (
                <Canister
                  stock={roll.stock}
                  tape={roll.date ?? w(roll.title.zh, roll.title.en)}
                  open={open?.id === roll.id}
                />
              )}
              <span className="a-shelf-title">{w(roll.title.zh, roll.title.en)}</span>
              <span className="a-shelf-count">
                {roll.frames.length} {w('格', roll.frames.length === 1 ? 'frame' : 'frames')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <section
          className="a-roll"
          id="a-roll-open"
          ref={strip}
          key={open.id}
          data-settled={settledRoll === open.id ? '' : undefined}
          aria-labelledby="a-roll-title"
        >
          <header>
            <span className="a-edge-print">{open.date ?? '—'}</span>
            <h2 id="a-roll-title">{w(open.title.zh, open.title.en)}</h2>
            {details.length > 0 && <p>{details.join(' · ')}</p>}
          </header>
          {open.note && <p className="a-roll-note">{w(open.note.zh, open.note.en)}</p>}
          <ol className="a-roll-strip">
            {open.frames.map((frame, i) => {
              const isReturning = returning === frame.name
              return (
                <li key={frame.id} style={{ animationDelay: `${i * 60}ms` }}>
                  <Link
                    to={`/film/${open.id}/${frame.name}`}
                    data-frame={frame.name}
                    data-vt={isReturning ? '' : undefined}
                    style={
                      isReturning
                        ? ({ viewTransitionName: vtName(open.id, frame.name) } as CSSProperties)
                        : undefined
                    }
                    onClick={(e) => openFrame(e, open.id, frame)}
                    aria-label={w(frame.alt.zh, frame.alt.en)}
                  >
                    <img
                      {...filmImage(frame, 'preview')}
                      style={{ objectPosition: frame.focus }}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  </Link>
                  <span className="a-edge-print" aria-hidden="true">
                    ▸ {String(i + 1).padStart(2, '0')}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </div>
  )
}
