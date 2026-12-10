import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Lang } from '@/context/LangContext'
import Stamp from '@/components/Stamp'
import { cn } from '@/lib/utils'
import { useCopyText } from './hooks'
import { useLegacyLang } from './content'

/** Inline 阿黄 white-character seal (restored from 4081cad). */
export function SealMark({
  size = 64,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 400 400"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="阿黄 seal"
    >
      <defs>
        <filter id="former-seal-worn" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="11" result="n" />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 1.4 1.4 0 -2.1"
            result="speck"
          />
          <feComposite in="SourceGraphic" in2="speck" operator="out" />
        </filter>
        <filter id="former-seal-rough" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" />
        </filter>
      </defs>
      <g transform="rotate(-1.5 200 200)">
        <g filter="url(#former-seal-rough)">
          <g filter="url(#former-seal-worn)">
            <path
              d="M 58 62 Q 200 52 342 60 Q 350 200 344 340 Q 200 350 56 342 Q 50 200 58 62 Z"
              fill="#8F4A32"
            />
            <path
              d="M 84 88 Q 200 80 316 86 Q 322 200 318 314 Q 200 322 82 316 Q 78 200 84 88 Z"
              fill="none"
              stroke="#E9E4D9"
              strokeWidth="5"
              opacity="0.85"
            />
            <text
              x="200"
              y="196"
              textAnchor="middle"
              fontFamily="'Noto Serif SC','Songti SC',serif"
              fontWeight="700"
              fontSize="112"
              fill="#E9E4D9"
            >
              阿
            </text>
            <text
              x="200"
              y="308"
              textAnchor="middle"
              fontFamily="'Noto Serif SC','Songti SC',serif"
              fontWeight="700"
              fontSize="112"
              fill="#E9E4D9"
            >
              黄
            </text>
          </g>
        </g>
      </g>
    </svg>
  )
}

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: 'zh', label: '中' },
  { value: 'en', label: 'EN' },
]

/** mono 中 | EN — active: ink text + 2px seal underline; inactive: faint. */
export function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLegacyLang()
  return (
    <div
      className={cn('flex items-center gap-2 font-mono text-[13px] tracking-[0.08em]', className)}
      role="group"
      aria-label="Language / 语言"
    >
      {LANG_OPTIONS.map((opt, i) => (
        <span key={opt.value} className="flex items-center gap-2">
          {i > 0 && <span className="select-none text-faint">|</span>}
          <button
            type="button"
            onClick={() => setLang(opt.value)}
            aria-pressed={lang === opt.value}
            className={cn(
              'relative pb-[3px] transition-colors duration-300',
              lang === opt.value ? 'text-ink' : 'text-faint hover:text-ink-3',
            )}
          >
            {opt.label}
            <span
              aria-hidden="true"
              className={cn(
                'absolute -bottom-[1px] left-1/2 h-[2px] -translate-x-1/2 bg-seal transition-all duration-300 ease-zen',
                lang === opt.value ? 'w-4' : 'w-0',
              )}
            />
          </button>
        </span>
      ))}
    </div>
  )
}

/** 1px hairline with a 9×9px open "gate" at center — the section divider. */
export function GateDivider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('relative flex items-center justify-center', className)}>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-hairline" />
      <span className="relative z-10 block h-[9px] w-[9px] border border-hairline bg-paper" />
    </div>
  )
}

/** Horizontal brass rule for 4081cad coda. */
export function BrassRule({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 8"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <line
        x1="0"
        y1="4"
        x2="240"
        y2="4"
        stroke="var(--museum-brass)"
        strokeWidth="0.75"
        opacity="0.45"
      />
      <circle cx="120" cy="4" r="2" fill="var(--museum-brass)" opacity="0.55" />
    </svg>
  )
}

/** Click-to-copy email with stamp animation. */
export function CopyEmail({
  className,
  textClassName,
  showHint = true,
}: {
  className?: string
  textClassName?: string
  showHint?: boolean
}) {
  const { t } = useLegacyLang()
  const { copied, copy } = useCopyText(t.meta.email)

  return (
    <span className={cn('relative inline-flex items-center gap-3', className)}>
      <button
        type="button"
        onClick={copy}
        aria-label={`${t.common.copy}: ${t.meta.email}`}
        className={cn(
          'group relative font-mono text-ink-3 transition-colors duration-300 hover:text-ink',
          textClassName,
        )}
      >
        {t.meta.email}
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 left-0 h-px w-0 bg-ink transition-all duration-300 ease-zen group-hover:w-full"
        />
      </button>
      {showHint && <span className="font-mono text-xs text-faint">{t.common.copyHint}</span>}
      <AnimatePresence>
        {copied && (
          <motion.span
            key="copied-stamp"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            className="absolute -top-9 right-0"
          >
            <Stamp text={t.common.copied} animateOnView={false} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

export type SiteClueVariant = 'stamp' | 'timestamp' | 'seal' | 'marginalia'

/** Subtle cross-site clue restored from 4081cad/c7fdb1f. */
export function SiteClue({
  variant,
  label,
  hint,
  command,
  className,
}: {
  variant: SiteClueVariant
  label: { zh: string; en: string }
  hint: { zh: string; en: string }
  command?: string
  className?: string
}) {
  const { lang } = useLegacyLang()
  const [toast, setToast] = useState(false)
  const [copied, setCopied] = useState(false)

  const reveal = useCallback(async () => {
    setToast(true)
    if (command) {
      try {
        await navigator.clipboard.writeText(command)
        setCopied(true)
      } catch {
        setCopied(false)
      }
    }
    window.setTimeout(() => {
      setToast(false)
      setCopied(false)
    }, 2800)
  }, [command])

  const labelText = label[lang]
  const hintText = hint[lang]

  return (
    <span className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => void reveal()}
        aria-label={hintText}
        className={cn(
          'group cursor-pointer border-0 bg-transparent p-0 transition-opacity duration-500',
          'opacity-[0.38] hover:opacity-90 focus-visible:opacity-90 focus-visible:outline-none',
          variant === 'timestamp' && 'font-mono text-[10px] tracking-[0.18em]',
          variant === 'stamp' && 'font-mono text-[9px] uppercase tracking-[0.24em]',
          variant === 'seal' && 'font-mono text-[9px] uppercase tracking-[0.2em]',
          variant === 'marginalia' && 'font-serif text-[11px] italic',
        )}
        style={{ color: 'color-mix(in srgb, var(--museum-brass, var(--cobalt)) 72%, var(--museum-ink))' }}
      >
        <span className="underline decoration-dotted underline-offset-[3px]">{labelText}</span>
      </button>

      <AnimatePresence>
        {toast && (
          <motion.span
            key="site-clue-toast"
            role="status"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-50 w-max max-w-[min(240px,70vw)] -translate-x-1/2 rounded-[6px] border px-3 py-2 text-center text-[11px] leading-snug shadow-md"
            style={{
              borderColor: 'color-mix(in srgb, var(--museum-brass, var(--cobalt)) 40%, transparent)',
              background: 'color-mix(in srgb, var(--museum-stone) 92%, white)',
              color: 'var(--museum-ink)',
            }}
          >
            {hintText}
            {command && (
              <span className="mt-1 block font-mono text-[10px] text-museum-muted">
                {copied
                  ? lang === 'zh'
                    ? `已复制：${command}`
                    : `Copied: ${command}`
                  : lang === 'zh'
                    ? `去 SENTINEL 终端试试：${command}`
                    : `Try in SENTINEL: ${command}`}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

const GLYPHS = '!<>-_/[]{}=+*^?#01'

/** Hover text-scramble for c7fdb1f nav links. */
export function NavScramble({ text, className }: { text: string; className?: string }) {
  const [display, setDisplay] = useState(text)
  const [prevText, setPrevText] = useState(text)
  const rafRef = useRef(0)

  if (text !== prevText) {
    setPrevText(text)
    setDisplay(text)
  }

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }, [])

  useEffect(() => () => stop(), [text, stop])

  const start = useCallback(() => {
    if (typeof window === 'undefined') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    stop()

    const chars = Array.from(text)
    const perChar = 4
    const tail = 10
    const total = chars.length * perChar + tail
    let frame = 0

    const tick = () => {
      frame += 1
      let done = true
      const next = chars
        .map((ch, i) => {
          if (ch === ' ') return ch
          if (frame >= i * perChar + tail) return ch
          done = false
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        })
        .join('')
      setDisplay(done ? text : next)
      if (!done && frame < total) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = 0
      }
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [text, stop])

  const restore = useCallback(() => {
    stop()
    setDisplay(text)
  }, [stop, text])

  return (
    <span aria-hidden="true" className={className} onMouseEnter={start} onMouseLeave={restore}>
      {display}
    </span>
  )
}
