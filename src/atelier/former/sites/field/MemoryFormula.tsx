import { useEffect, useMemo, useRef, useState } from 'react'
import 'katex/dist/katex.min.css'
import { motion, useReducedMotion } from 'framer-motion'
import { ZEN } from '@/lib/motion'
import { useLegacyLang } from '../shared/content'

type KatexModule = typeof import('katex').default

let cachedKatex: KatexModule | null = null
let katexPromise: Promise<KatexModule> | null = null

function loadKatex(): Promise<KatexModule> {
  if (cachedKatex) return Promise.resolve(cachedKatex)
  if (!katexPromise) {
    katexPromise = import('katex').then((mod) => {
      const k = mod.default ?? (mod as unknown as KatexModule)
      cachedKatex = k
      return k
    })
  }
  return katexPromise
}

const PIPELINE = String.raw`q,\, S_t \;\xrightarrow{\mathcal{Q}}\; Q_q \;\xrightarrow{\Omega}\; H_q \;\xrightarrow{\mathcal{A}}\; X_q \;\xrightarrow{\mathcal{G}_L}\; \widetilde{X}_q \;\xrightarrow{\mathcal{M}}\; Z_q \;\xrightarrow{\operatorname{Select}_{\Gamma}}\; D_q`

const PILLARS = [
  {
    key: 'write' as const,
    tex: String.raw`S_{t+1} = \mathcal{W}(S_t,\, x_t)`,
    place: 'sm:col-span-4 sm:col-start-1 sm:text-left',
  },
  {
    key: 'propagate' as const,
    tex: String.raw`p_q = \sum_{\ell,\, r} \beta_{\ell r}\, G_r^{\ell}\, \phi(b)`,
    place: 'sm:col-span-4 sm:col-start-5 sm:mt-12 sm:text-center',
  },
  {
    key: 'select' as const,
    tex: String.raw`D_q = \operatorname*{arg\,max}_{X \subseteq F_q}\; F_q(X)`,
    place: 'sm:col-span-4 sm:col-start-9 sm:text-right',
  },
]

function TeX({
  tex,
  display = false,
  katex,
}: {
  tex: string
  display?: boolean
  katex: KatexModule | null
}) {
  const html = useMemo(
    () => (katex ? katex.renderToString(tex, { displayMode: display, throwOnError: false }) : null),
    [katex, tex, display],
  )
  if (!html) {
    return <code className="font-mono text-[0.82em] opacity-80">{tex}</code>
  }
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

/** Restored verbatim from c7fdb1f: UGAF mathematics of memory band. */
export default function MemoryFormula() {
  const { t } = useLegacyLang()
  const reduce = useReducedMotion()
  const f = t.works.formula
  const containerRef = useRef<HTMLDivElement>(null)
  const [katex, setKatex] = useState<KatexModule | null>(() => cachedKatex)

  useEffect(() => {
    if (katex) return
    let cancelled = false
    const startLoad = () => {
      void loadKatex()
        .then((mod) => {
          if (!cancelled) setKatex(() => mod)
        })
        .catch(() => {
          /* Keep mono fallback cleanly if KaTeX chunk fails to load */
        })
    }

    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      startLoad()
      return () => {
        cancelled = true
      }
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          io.disconnect()
          startLoad()
        }
      },
      { rootMargin: '320px' },
    )
    io.observe(el)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [katex])

  return (
    <div ref={containerRef} className="mt-20 md:mt-28">
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
        {f.title}
      </p>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 1, ease: ZEN }}
        className="mt-7 overflow-x-auto pb-1 text-center text-ink"
      >
        <span className="inline-block text-[clamp(16px,2.3vw,26px)]">
          <TeX tex={PIPELINE} display katex={katex} />
        </span>
      </motion.div>

      <div className="mt-12 grid grid-cols-1 gap-8 text-center sm:grid-cols-12 sm:gap-4 md:mt-14">
        {PILLARS.map(({ key, tex, place }, i) => (
          <motion.div
            key={key}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.7, ease: ZEN, delay: reduce ? 0 : i * 0.1 }}
            className={place}
          >
            <div className="overflow-x-auto pb-1 text-[14px] text-ink-2">
              <span className="inline-block">
                <TeX tex={tex} display katex={katex} />
              </span>
            </div>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
              {f[key]}
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
