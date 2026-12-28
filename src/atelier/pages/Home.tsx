import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { Art } from '../components/Primitives'
import { useNarrow, useQuiet, useWords } from '../hooks'
import { centerOf, paint } from '../paint/bus'
import { projects } from '../projects'
import { EASE, T, glideTo, gsap, ScrollTrigger } from '../motion'
import { useOpened } from '../shell/opening'
import type { ShellContext } from '../shell/Shell'
import {
  activeStationIndex,
  clamp01,
  computeStationPose,
  interpolateHomeGlaze,
  lerp,
  readSentinelArchive,
  STATIONS,
} from '../home/homeSpace'

const more = [
  {
    id: 'film',
    to: '/film',
    name: ['胶片', 'Film'],
    line: ['平时拍的 35mm 胶卷，一卷一卷收在这儿。', '35mm rolls I’ve shot, archived one roll at a time.'],
  },
  {
    id: 'notes',
    to: '/blog',
    name: ['手记', 'Notes'],
    line: ['关于 AI、记忆和做项目的文章，也夹了几篇小说。', 'Essays on AI, memory, and building things, plus a few short stories.'],
  },
  {
    id: 'former',
    to: '/former',
    name: ['旧址', 'Former sites'],
    line: ['这片海之前换过的六版旧首页，都能点进去看原页。', 'The six earlier homepages that stood here before this sea, restored in full.'],
  },
  {
    id: 'about',
    to: '/about',
    name: ['关于', 'About'],
    line: ['我平时在折腾什么，以及怎么做东西。', 'What I spend my time on and how I build things.'],
  },
] as const

/** Preload & active windows `[start, end]` in `.a-dive` progress so inactive 2D oil canvases sleep. */
const STATION_AWAKE_WINDOWS: readonly [number, number][] = [
  [0.0, 0.45],
  [0.27, 0.78],
  [0.6, 1.0],
] as const

const SURGE_MS = 250

/**
 * The person first, over the sea (shell/HomeFrame.tsx): the name is written on, then plain
 * first-person lines about the work. Scrolling zooms into the living 2D Zhujiajian oil painting
 * (revealing closer impasto brush hair & canvas tooth under shifting chapter oil glazes) while
 * three live 2D oil-painted project studies pull forward from deep Z-space, lock into focus, and
 * fly past the camera lens. Clicking a project surges straight into its painting.
 */
export default function Home() {
  const quiet = useQuiet()
  const narrow = useNarrow()
  const opened = useOpened()
  const w = useWords()
  const navigate = useNavigate()
  const { setTone } = useOutletContext<ShellContext>()
  const root = useRef<HTMLDivElement>(null)
  const diveRef = useRef<HTMLElement>(null)
  const depthRef = useRef(0)
  const moreHoverRef = useRef<number | null>(null)
  const pointerTargetRef = useRef({ x: 0, y: 0 })
  const pointerSmoothRef = useRef({ x: 0, y: 0 })
  const surgeRef = useRef<{ station: number; startedAt: number } | null>(null)
  const surgeNavTimer = useRef<number | null>(null)
  const wakePoseRef = useRef<(() => void) | null>(null)
  const artRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const [activeStation, setActiveStation] = useState<number | null>(null)
  const [hoveredStation, setHoveredStation] = useState<number | null>(null)
  const [sentinelArchive] = useState(() => readSentinelArchive())

  useEffect(() => {
    setTone('night')
    return () => setTone(null)
  }, [setTone])

  // Manage held paint signals for the sea and per-station 2D oil canvases
  useEffect(() => {
    if (!quiet) {
      STATIONS.forEach((s, idx) => {
        paint(s.channel, { type: 'suspend', value: idx !== 0 })
      })
    }
    return () => {
      if (surgeNavTimer.current !== null) window.clearTimeout(surgeNavTimer.current)
      paint('home', { type: 'depth', value: 0 })
      paint('home', { type: 'pan', x: 0, y: 0 })
      paint('home', { type: 'glaze', color: null })
      STATIONS.forEach((s) => {
        paint(s.channel, { type: 'suspend', value: false })
      })
    }
  }, [quiet])

  // Viewport pointer parallax: pans the zoomed 2D sea painting & tilts the active suspended oil canvas
  useEffect(() => {
    if (quiet) return
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const wWin = Math.max(1, window.innerWidth)
      const hWin = Math.max(1, window.innerHeight)
      const x = (e.clientX / wWin) * 2 - 1
      const y = 1 - (e.clientY / hWin) * 2
      pointerTargetRef.current = { x, y }
      paint('home', { type: 'pan', x, y })
      if (depthRef.current > 0.01) wakePoseRef.current?.()
    }
    const onLeave = () => {
      pointerTargetRef.current = { x: 0, y: 0 }
      paint('home', { type: 'pan', x: 0, y: 0 })
      if (depthRef.current > 0.01) wakePoseRef.current?.()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [quiet])

  // After the opening (or at once, when there was none): hero reveal + Z-space 2D oil-canvas flight
  useEffect(() => {
    const el = root.current
    if (!opened || !el) return
    el.dataset.in = ''
    if (quiet) return

    const plates = Array.from(el.querySelectorAll<HTMLElement>('.a-plate'))
    const plateArts = plates.map((p) => p.querySelector<HTMLElement>('.a-plate-art'))
    const plateTexts = plates.map((p) => p.querySelector<HTMLElement>('.a-plate-text'))
    const wasVisible = plates.map(() => true)
    const wasAwake = STATIONS.map((_, idx) => idx === 0)
    let poseRaf = 0

    const renderPlates = (now = performance.now()) => {
      const d = depthRef.current
      const surge = surgeRef.current
      const surgeAmt = surge ? clamp01((now - surge.startedAt) / SURGE_MS) : 0

      const pt = pointerTargetRef.current
      const ps = pointerSmoothRef.current
      ps.x = lerp(ps.x, pt.x, 0.12)
      ps.y = lerp(ps.y, pt.y, 0.12)

      for (let i = 0; i < STATIONS.length; i++) {
        const [w0, w1] = STATION_AWAKE_WINDOWS[i]
        const isSurging = surge?.station === i
        const awake = isSurging || (d >= w0 && d <= w1 && d > 0.004)
        if (awake !== wasAwake[i]) {
          wasAwake[i] = awake
          paint(STATIONS[i].channel, { type: 'suspend', value: !awake })
        }
      }

      plates.forEach((plate, i) => {
        const isSurging = surge?.station === i
        const otherSurging = surge !== null && surge.station !== i
        const pose = computeStationPose(d, i, {
          pointer: { x: ps.x, y: -ps.y },
          narrow,
          surge: isSurging ? surgeAmt : 0,
        })
        const effectiveWeight = otherSurging ? pose.weight * (1 - surgeAmt) : pose.weight
        const visible = effectiveWeight > 0.01
        if (!visible && !wasVisible[i]) return
        wasVisible[i] = visible

        const artEl = plateArts[i]
        const textEl = plateTexts[i]
        if (!visible) {
          plate.style.opacity = '0'
          plate.style.visibility = 'hidden'
          plate.style.pointerEvents = 'none'
          delete plate.dataset.active
          if (artEl) {
            artEl.style.transform = ''
            artEl.style.setProperty('--a-wipe', '22%')
          }
          if (textEl) {
            textEl.style.transform = ''
            textEl.style.opacity = ''
          }
          return
        }

        plate.style.opacity = effectiveWeight.toFixed(4)
        plate.style.visibility = 'visible'
        plate.style.pointerEvents = effectiveWeight > 0.34 ? 'auto' : 'none'

        if (artEl) {
          artEl.style.transform = `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, ${pose.z.toFixed(1)}px) rotateX(${pose.rotateX.toFixed(2)}deg) rotateY(${pose.rotateY.toFixed(2)}deg)`
          artEl.style.setProperty('--a-wipe', `${pose.wipePct.toFixed(1)}%`)
        }
        if (textEl) {
          textEl.style.transform = `translate3d(${pose.textX.toFixed(1)}px, ${pose.textY.toFixed(1)}px, ${pose.textZ.toFixed(1)}px)`
          textEl.style.opacity = isSurging ? (1 - surgeAmt * 0.85).toFixed(3) : '1'
        }

        if (effectiveWeight > 0.45) plate.dataset.active = ''
        else delete plate.dataset.active
      })
    }

    const tickPose = (now: number) => {
      poseRaf = 0
      renderPlates(now)
      const pt = pointerTargetRef.current
      const ps = pointerSmoothRef.current
      const pointerSettling = Math.hypot(pt.x - ps.x, pt.y - ps.y) > 0.004 && depthRef.current > 0.01
      const surgeRunning = surgeRef.current !== null && now - surgeRef.current.startedAt < SURGE_MS + 40
      if (pointerSettling || surgeRunning) {
        poseRaf = requestAnimationFrame(tickPose)
      }
    }

    const wakePose = () => {
      if (!poseRaf) poseRaf = requestAnimationFrame(tickPose)
    }
    wakePoseRef.current = wakePose

    const applyDepth = (rawProgress: number) => {
      const d = clamp01(rawProgress)
      depthRef.current = d
      const surgeBoost = surgeRef.current ? 0.14 : 0
      // Drives true 2D camera zoom-in (`1.0x -> ~2.9x`) into the Zhujiajian oil brushstrokes
      paint('home', { type: 'depth', value: Math.min(1, d + surgeBoost) })
      paint('home', { type: 'glaze', color: interpolateHomeGlaze(d, moreHoverRef.current) })

      renderPlates()

      const nextIdx = activeStationIndex(d)
      setActiveStation((prev) => (prev === nextIdx ? prev : nextIdx))
    }

    const ctx = gsap.context(() => {
      gsap.from('.a-home-lead, .a-home-sub', {
        yPercent: 34,
        autoAlpha: 0,
        duration: T.slow,
        ease: EASE,
        stagger: 0.12,
        delay: 0.9,
      })
      gsap.from('.a-home-plate, .a-home-cue', {
        autoAlpha: 0,
        duration: T.base,
        ease: EASE,
        delay: 1.5,
      })

      // Camera pushes forward past the hero words into the sea painting
      gsap.to('.a-home-hero-inner', {
        scale: 1.13,
        yPercent: -10,
        autoAlpha: 0,
        transformOrigin: '32% 55%',
        ease: 'none',
        scrollTrigger: {
          trigger: '.a-home-hero',
          start: 'top top',
          end: 'bottom 20%',
          scrub: true,
        },
      })

      const dive = diveRef.current
      if (dive) {
        ScrollTrigger.create({
          trigger: dive,
          start: 'top bottom',
          end: 'bottom bottom',
          onUpdate: (self) => applyDepth(self.progress),
          onLeave: () => applyDepth(1),
          onLeaveBack: () => applyDepth(0),
        })
      }
    }, el)

    applyDepth(0)

    return () => {
      wakePoseRef.current = null
      if (poseRaf) cancelAnimationFrame(poseRaf)
      ctx.revert()
      plates.forEach((plate, i) => {
        plate.style.opacity = ''
        plate.style.visibility = ''
        plate.style.pointerEvents = ''
        delete plate.dataset.active
        const artEl = plateArts[i]
        if (artEl) {
          artEl.style.transform = ''
          artEl.style.removeProperty('--a-wipe')
        }
        const textEl = plateTexts[i]
        if (textEl) {
          textEl.style.transform = ''
          textEl.style.opacity = ''
        }
      })
    }
  }, [opened, quiet, narrow])

  const ripple = (e: SyntheticEvent<HTMLElement>) => {
    if (quiet) return
    const at = centerOf(e.currentTarget)
    if (at) paint('home', { type: 'pulse', ...at, radius: 0.06, amount: 0.4 })
  }

  const stir = {
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') ripple(e)
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (e.currentTarget.matches(':focus-visible')) ripple(e)
    },
  }

  /** Sends a gentle wet brushstroke across the active project's 2D oil canvas on title/link hover. */
  const brushProjectCanvas = (idx: number) => {
    if (quiet) return
    const artEl = artRefs.current[idx]
    const station = STATIONS[idx]
    if (!artEl || !station) return
    const r = artEl.getBoundingClientRect()
    if (r.width < 10 || r.height < 10) return
    const yMid = r.top + r.height * 0.52
    paint(station.channel, {
      type: 'drag',
      x0: r.left + r.width * 0.24,
      y0: yMid + r.height * 0.06,
      x1: r.left + r.width * 0.76,
      y1: yMid - r.height * 0.06,
    })
    paint(station.channel, {
      type: 'pulse',
      x: r.left + r.width * 0.52,
      y: yMid,
      radius: 0.11,
      amount: 0.55,
    })
  }

  const enterStationHover = (idx: number, e: SyntheticEvent<HTMLElement>, brushArt = true) => {
    setHoveredStation(idx)
    ripple(e)
    if (brushArt) brushProjectCanvas(idx)
  }

  const leaveStationHover = (idx: number) => {
    setHoveredStation((prev) => (prev === idx ? null : prev))
  }

  /** Click-to-zoom surge: pulls the clicked 2D oil painting straight into the lens before route change. */
  const handleCanvasDive = (idx: number, to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      quiet ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return
    }
    e.preventDefault()
    brushProjectCanvas(idx)
    surgeRef.current = { station: idx, startedAt: performance.now() }
    paint('home', { type: 'depth', value: Math.min(1, depthRef.current + 0.18) })
    wakePoseRef.current?.()
    if (surgeNavTimer.current !== null) window.clearTimeout(surgeNavTimer.current)
    surgeNavTimer.current = window.setTimeout(() => {
      surgeNavTimer.current = null
      navigate(to)
    }, 215)
  }

  const setMoreHover = (idx: number | null) => {
    moreHoverRef.current = idx
    if (!quiet) {
      paint('home', { type: 'glaze', color: interpolateHomeGlaze(depthRef.current, idx) })
    }
  }

  const glideToStation = (idx: number) => {
    const dive = diveRef.current
    if (!dive) return
    const top = dive.getBoundingClientRect().top + window.scrollY
    const total = dive.offsetHeight
    const targetY = Math.max(0, top - window.innerHeight + total * STATIONS[idx].progress)
    glideTo(targetY)
  }

  const shown = STATIONS.map(({ id }) => projects.find((project) => project.to === `/${id}`)!)

  return (
    <div className="a-home" ref={root} data-still={quiet ? '' : undefined}>
      <section className="a-home-hero">
        <div className="a-home-hero-inner">
          <h1 className="a-signature">
            <span className="a-sig-cn" aria-label="阿黄">
              {['阿', '黄'].map((c, i) => (
                <span key={c} className="a-sig-char" style={{ '--i': i } as CSSProperties} aria-hidden="true">
                  {c}
                </span>
              ))}
            </span>
            <span className="a-sig-en">tdwhere</span>
          </h1>
          <p className="a-home-lead">{w('我是阿黄。', 'I’m 阿黄.')}</p>
          <p className="a-home-sub">
            {w(
              '平时围绕 coding agent 做长期记忆和工作流工具，也拍 35mm 胶片，写点文章和小说。',
              'I spend my time building memory and guardrail tools for coding agents—and shooting 35mm film and writing on the side.',
            )}
          </p>
        </div>
        <p className="a-home-plate">
          {w('朱家尖，舟山 · 2023 年 11 月 · Kodak Gold，重画', 'Zhujiajian, Zhoushan · Nov 2023 · Kodak Gold, repainted')}
        </p>
        <span className="a-home-cue" aria-hidden="true">
          {w('向下', 'Scroll')}
          <ArrowDown size={14} />
        </span>
      </section>

      <section className="a-dive" ref={diveRef} aria-label={w('正在做', 'Current work')}>
        <div className="a-dive-stage">
          <p className="a-dive-label">{w('正在做', 'Current work')}</p>
          <nav className="a-dive-stations" aria-label={w('项目定位', 'Project stations')}>
            {shown.map((p, i) => (
              <button
                key={p.to}
                type="button"
                className="a-dive-station-btn"
                data-active={activeStation === i ? '' : undefined}
                style={{ '--station-accent': STATIONS[i].accentHex } as CSSProperties}
                onClick={() => glideToStation(i)}
              >
                {p.name}
              </button>
            ))}
          </nav>

          {shown.map((p, i) => {
            const station = STATIONS[i]
            const isSentinel = p.to === '/sentinel'
            const isHovered = hoveredStation === i
            return (
              <article
                className="a-plate"
                key={p.to}
                data-side={station.artSide}
                data-station={station.id}
                data-hovered={isHovered ? '' : undefined}
                style={{ '--station-accent': station.accentHex } as CSSProperties}
              >
                <div className="a-plate-text">
                  <span className="a-plate-kind">{w(...p.kind)}</span>
                  <h2
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') enterStationHover(i, e)
                    }}
                    onPointerLeave={() => leaveStationHover(i)}
                  >
                    <Link
                      to={p.to}
                      className="a-plate-title-link"
                      onClick={handleCanvasDive(i, p.to)}
                      onFocus={(e) => {
                        if (e.currentTarget.matches(':focus-visible')) enterStationHover(i, e)
                      }}
                      onBlur={() => leaveStationHover(i)}
                    >
                      {p.name}
                    </Link>
                  </h2>
                  <p className="a-plate-desc">{w(...p.line)}</p>
                  {isSentinel && sentinelArchive && (
                    <p className="a-plate-memory">
                      {w(`上次归档 · 《${sentinelArchive[0]}》`, `Last archived · “${sentinelArchive[1]}”`)}
                    </p>
                  )}
                  <Link
                    to={p.to}
                    className="a-plate-link"
                    onClick={handleCanvasDive(i, p.to)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') enterStationHover(i, e)
                    }}
                    onPointerLeave={() => leaveStationHover(i)}
                    onFocus={(e) => {
                      if (e.currentTarget.matches(':focus-visible')) enterStationHover(i, e)
                    }}
                    onBlur={() => leaveStationHover(i)}
                  >
                    <span className="a-flip" data-text={w(`进入 ${p.name}`, `Open ${p.name}`)}>
                      <span>{w(`进入 ${p.name}`, `Open ${p.name}`)}</span>
                    </span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </div>

                <Link
                  to={p.to}
                  ref={(node) => {
                    artRefs.current[i] = node
                  }}
                  className="a-plate-art"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={handleCanvasDive(i, p.to)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') enterStationHover(i, e, false)
                  }}
                  onPointerLeave={() => leaveStationHover(i)}
                >
                  <div className="a-plate-canvas">
                    {'image' in p ? (
                      <Art prepared={p.image} channel={station.channel} eager />
                    ) : (
                      <Art name={p.art} channel={station.channel} eager />
                    )}
                  </div>
                </Link>
              </article>
            )
          })}
        </div>
      </section>

      <section className="a-home-more">
        <nav aria-label={w('其他入口', 'More')}>
          {more.map((m, idx) => (
            <Link
              key={m.to}
              to={m.to}
              className="a-more-entry"
              data-wash={m.id}
              {...stir}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  ripple(e)
                  setMoreHover(idx)
                }
              }}
              onPointerLeave={() => {
                if (moreHoverRef.current === idx) setMoreHover(null)
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) {
                  ripple(e)
                  setMoreHover(idx)
                }
              }}
              onBlur={() => {
                if (moreHoverRef.current === idx) setMoreHover(null)
              }}
              data-fade
            >
              <strong>{w(m.name[0], m.name[1])}</strong>
              <span>{w(m.line[0], m.line[1])}</span>
              <ArrowUpRight size={22} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  )
}
