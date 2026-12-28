import type { ShellContext } from '../shell/Shell'
import { printWidth } from '../../../docs/art/cube-blue/train-view.js'

type Host = HTMLIFrameElement & { drawTrain?: (progress: number, dt: number) => void }
const clamp = (n: number) => Math.max(0, Math.min(n, 1))
function ease(n: number, a: number, b: number) {
  const t = clamp((n - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function passage(page: HTMLElement, setTone?: ShellContext['setTone']) {
  const host = window.frameElement as Host | null
  const roll = page.querySelector<HTMLElement>('.x-roll')!
  const spread = page.querySelector<HTMLElement>('.x-spread')!
  const mat = page.querySelector<HTMLElement>('.x-mat')!
  const print = page.querySelector<HTMLElement>('.x-print')!
  const copy = page.querySelector<HTMLElement>('.x-copy')!
  const demo = page.querySelector<HTMLElement>('.x-demo')!
  const canvas = page.querySelector('canvas')!
  const controller = new AbortController()
  const { signal } = controller
  let raf = 0, last = 0, clock = 0, distance = 1
  let draw: Host['drawTrain']
  let previous = -1, slow = 0, night = true
  setTone?.('night')
  let w = 0, h = 0, width = 0, x = 0, y = 0

  let cropX = 0, cropY = 0
  function measure() {
    const box = mat.getBoundingClientRect()
    w = document.documentElement.clientWidth
    h = innerHeight
    // Keep the original 1600 x 1206 frame until the zoom recedes.
    // Only then crop it to the desktop or phone demo's bounds.
    width = Math.max(box.width, box.height * 1600 / 1206)
    const height = width * 1206 / 1600
    cropX = Math.max(0, width - box.width) / 2
    cropY = Math.max(0, height - box.height) / 2
    print.style.width = width + 'px'
    print.style.height = height + 'px'
    x = box.left + box.width / 2
    y = box.top - spread.getBoundingClientRect().top + box.height / 2
    distance = Math.max(1, roll.offsetHeight - spread.offsetHeight)
    previous = -1
    wake()
  }
  function update(now: number) {
    raf = 0
    if (signal.aborted || document.hidden || !width) return
    const p = clamp(-roll.getBoundingClientRect().top / distance)
    const t = clamp(p / .52)
    if (night !== (p < .70)) {
      night = p < .70
      setTone?.(night ? 'night' : 'paper')
    }
    // On software WebGL, let scrolling drive the camera without continually
    // submitting more expensive frames while the reader is sitting still.
    if (last && now - last > 140) slow++
    else if (last) slow = Math.max(0, slow - 1)
    const dt = last ? Math.min(.08, (now - last) / 1000) : 0
    if (draw && p < .57 && (t < 1 || previous !== 1)) {
      clock += dt
      draw(t, host?.drawTrain ? dt : clock)
      previous = t
    } else if (p >= .57) previous = -1
    // First register the unmoving pigment with the same rays as the
    // window shader. Only reveal paper when the print fills the screen.
    const reveal = ease(p, .50, .55)
    const pull = ease(p, .54, .90)
    const zoom = (printWidth(w, h) / width) ** (1 - pull)
    const shift = 1 - pull
    const dx = (w / 2 - x) * shift
    const dy = (h / 2 - y) * shift
    print.style.transform = `translate(${dx}px, ${dy}px) scale(${zoom})`
    print.style.clipPath = `inset(${cropY * pull}px ${cropX * pull}px)`
    print.style.opacity = String(reveal)
    page.style.setProperty('--paper', String(ease(p, .55, .59)))
    page.style.setProperty('--grain', String(.05 + .58 * ease(p, .50, .59) * (1 - pull)))
    copy.style.opacity = String(ease(p, .87, .99))
    demo.style.opacity = String(ease(p, .8, .98))
    demo.inert = copy.inert = p < .94
    if (p < .52 && draw && slow < 3) {
      last = now
      wake()
    } else last = 0
  }
  function wake() {
    if (!raf && !document.hidden && !signal.aborted) raf = requestAnimationFrame(update)
  }
  function skip() {
    window.scrollTo({ top: scrollY + roll.getBoundingClientRect().top + distance, behavior: 'instant' })
    wake()
  }
  function flat() {
    if (signal.aborted) return
    dispose()
  }
  function dispose() {
    if (signal.aborted) return
    controller.abort()
    setTone?.(null)
    cancelAnimationFrame(raf)
    observer.disconnect()
    if (host?.drawTrain) host.removeAttribute('data-train')
    page.removeAttribute('data-host')
    page.removeAttribute('data-moving')
    page.removeAttribute('style')
    print.removeAttribute('style')
    copy.removeAttribute('style')
    demo.removeAttribute('style')
    demo.inert = copy.inert = false
  }

  const observer = new ResizeObserver(measure)
  page.setAttribute('data-moving', '')
  if (host?.drawTrain) {
    host.setAttribute('data-train', '')
    page.setAttribute('data-host', '')
    draw = host.drawTrain
    // Only a new upward gesture at the seat exits the compartment.
    let atSeat = false, touch = 0, lastWheel = 0
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || host.inert) return
      const gap = e.timeStamp - lastWheel
      lastWheel = e.timeStamp
      if (scrollY <= 0 && gap > 145 && e.deltaY < -5) parent.history.back()
    }, { signal, passive: true })
    window.addEventListener('touchstart', e => {
      atSeat = scrollY <= 0 && e.touches.length === 1
      touch = e.touches[0].clientY
    }, { signal, passive: true })
    window.addEventListener('touchend', e => {
      if (atSeat && !host.inert && e.changedTouches[0].clientY > touch + 64) parent.history.back()
      atSeat = false
    }, { signal, passive: true })
    window.addEventListener('keydown', e => {
      if (!host.inert && scrollY <= 0 && ['ArrowUp', 'PageUp'].includes(e.key)) parent.history.back()
    }, { signal })
  } else {
    canvas.addEventListener('webglcontextlost', flat, { signal })
    if (!window.WebGL2RenderingContext || !window.DecompressionStream) {
      flat()
      return dispose
    }
    import('../../../docs/art/cube-blue/solo-train.js')
      .then(({ openTrain }) => openTrain(canvas, signal))
      .then(render => {
        if (signal.aborted) return
        draw = render
        wake()
      }).catch(flat)
  }
  page.querySelector('.x-skip')!.addEventListener('click', () => {
    skip()
    copy.inert = false
    copy.focus({ preventScroll: true })
  }, { signal })
  window.addEventListener('scroll', wake, { signal, passive: true })
  window.addEventListener('resize', measure, { signal })
  document.addEventListener('visibilitychange', wake, { signal })
  observer.observe(mat)
  observer.observe(spread)
  measure()
  return dispose
}
