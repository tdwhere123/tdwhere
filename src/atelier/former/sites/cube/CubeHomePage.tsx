import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Github, Menu, X } from 'lucide-react'
import InkReveal from '@/components/InkReveal'
import Stamp from '@/components/Stamp'
import { asset } from '@/lib/asset'
import { ZEN } from '@/lib/motion'
import { cn } from '@/lib/utils'
import {
  BrassRule,
  CopyEmail,
  GateDivider,
  LangToggle,
  SealMark,
  SiteClue,
} from '../shared/chrome'
import { useLegacyLang } from '../shared/content'
import CubeShowcase from '../shared/CubeShowcase'
import { ExplorationProvider } from '../shared/exploration'
import { useCopyText } from '../shared/hooks'
import './cube.css'

/** Restored 4081cad Museum Navbar. */
function CubeNavbar() {
  const { t } = useLegacyLang()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-zen',
          scrolled ? 'h-14 border-b border-hairline' : 'h-16 border-b border-transparent',
        )}
        style={{
          background: scrolled
            ? 'color-mix(in srgb, var(--museum-bg) 88%, transparent)'
            : 'transparent',
          backdropFilter: scrolled ? 'blur(16px)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(16px)' : 'none',
        }}
      >
        <div className="mx-auto flex h-full max-w-shell items-center justify-between px-5 md:px-10">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5"
            aria-label="阿黄 tdwhere — home"
          >
            <SealMark size={28} className="shrink-0" />
            <span className="font-serif text-lg font-semibold leading-none text-ink">阿黄</span>
            <span className="mt-0.5 font-mono text-xs leading-none text-faint">tdwhere</span>
          </button>

          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors duration-300"
            >
              {t.nav.projects}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-full transition-all duration-300 ease-zen"
                style={{ background: 'var(--museum-brass)' }}
              />
            </button>
            <Link
              to="/about"
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-ink-3 transition-colors duration-300 hover:text-ink"
            >
              {t.nav.about}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-0 transition-all duration-300 ease-zen group-hover:w-full"
                style={{ background: 'var(--museum-brass)' }}
              />
            </Link>
            <a
              href={t.meta.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-ink-3 transition-colors duration-300 hover:text-ink"
            >
              {t.nav.github}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-0 transition-all duration-300 ease-zen group-hover:w-full"
                style={{ background: 'var(--museum-brass)' }}
              />
            </a>
            <LangToggle />
          </nav>

          <button
            type="button"
            className="grid h-10 w-10 place-items-center text-ink lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            key="cube-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.3, ease: ZEN }}
            className="fixed inset-0 z-40 flex flex-col bg-paper lg:hidden"
          >
            <nav className="flex flex-1 flex-col justify-center gap-2 px-8 pt-16" aria-label="Mobile">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="flex items-baseline gap-4 border-b border-hairline py-4 text-left font-serif text-4xl font-semibold text-ink"
              >
                <span className="font-mono text-xs" style={{ color: 'var(--museum-brass)' }}>
                  01
                </span>
                {t.nav.projects}
              </button>
              <Link
                to="/about"
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-hairline py-4 font-serif text-4xl font-semibold text-ink-3"
              >
                <span className="font-mono text-xs" style={{ color: 'var(--museum-brass)' }}>
                  02
                </span>
                {t.nav.about}
              </Link>
              <a
                href={t.meta.githubUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-hairline py-4 font-serif text-4xl font-semibold text-ink-3"
              >
                <span className="font-mono text-xs" style={{ color: 'var(--museum-brass)' }}>
                  03
                </span>
                {t.nav.github}
              </a>
            </nav>
            <div className="flex items-center justify-between border-t border-hairline px-8 py-8">
              <LangToggle />
              <a
                href={t.meta.githubUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub · tdwhere123"
                className="text-ink-3 transition-colors duration-300 hover:text-ink"
              >
                <Github className="h-5 w-5" />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/** Restored 4081cad HomeCoda. */
function CubeHomeCoda() {
  const { t, lang } = useLegacyLang()
  const { copied, copy } = useCopyText(t.meta.email)
  const line = lang === 'zh' ? '所有项目都在 GitHub 上。' : 'Every project lives on GitHub.'

  return (
    <section className="home-coda relative mx-auto max-w-reading px-5 py-20 text-center md:py-28">
      <BrassRule className="mx-auto mb-10 h-2 w-40" />
      <div className="relative mx-auto mb-2 flex w-fit items-center justify-center gap-3">
        <SealMark size={36} className="opacity-80" />
        <SiteClue
          variant="timestamp"
          label={{ zh: '审讯', en: 'ASK' }}
          hint={{
            zh: '去角落的 SENTINEL 终端输入 interrogate。',
            en: 'In the playground SENTINEL terminal, type interrogate.',
          }}
          command="interrogate"
        />
      </div>

      <p className="font-serif text-[24px] font-semibold leading-snug text-museum-ink md:text-[28px]">
        {line}
      </p>

      <div className="mt-8 flex flex-col items-center gap-3">
        <a
          href={t.meta.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-sm text-museum-muted transition-colors hover:text-museum-ink"
        >
          {t.meta.github}
        </a>

        <span className="relative inline-flex">
          <motion.button
            type="button"
            onClick={copy}
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.25, ease: ZEN }}
            aria-label={`${t.common.copy}: ${t.meta.email}`}
            className="rounded-full border px-7 py-3.5 font-mono text-sm text-museum-ink transition-colors duration-300 hover:bg-museum-stone/40"
            style={{ borderColor: 'color-mix(in srgb, var(--museum-brass) 45%, transparent)' }}
          >
            {t.meta.email}
          </motion.button>
          <AnimatePresence>
            {copied && (
              <motion.span
                key="coda-copied"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute -top-10 right-0"
              >
                <Stamp text={t.common.copied} animateOnView={false} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </div>
    </section>
  )
}

/** Restored 4081cad Footer with distant ink mountains strip & vertical motto. */
function CubeFooter() {
  const { t } = useLegacyLang()
  return (
    <footer className="relative overflow-hidden bg-museum-stone">
      <img
        src={asset('ink-strip.png')}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full select-none opacity-[0.12]"
      />
      <GateDivider className="relative z-10" />

      <div className="relative z-10 mx-auto max-w-shell px-5 pb-10 pt-16 md:px-10 md:pt-24">
        <div className="flex items-start justify-between gap-8">
          <div className="max-w-xl">
            <InkReveal>
              <p className="font-serif text-[clamp(24px,3.4vw,40px)] font-semibold leading-snug text-ink">
                {t.footer.bigLine}
              </p>
            </InkReveal>

            <InkReveal delay={0.12} className="mt-8 flex flex-col gap-4">
              <CopyEmail textClassName="text-sm" />
              <a
                href={t.meta.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="group relative w-fit font-mono text-sm text-ink-3 transition-colors duration-300 hover:text-ink"
              >
                {t.meta.github}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 left-0 h-px w-0 bg-ink transition-all duration-300 ease-zen group-hover:w-full"
                />
              </a>
            </InkReveal>
          </div>

          <span
            aria-hidden="true"
            className="vertical-rl hidden shrink-0 select-none font-serif text-base text-faint md:block"
          >
            {t.footer.vertical}
          </span>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
          <p className="font-mono text-xs text-faint">
            {t.footer.copyright} · {t.footer.license}
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={t.common.backTop}
            className="group grid h-11 w-11 place-items-center rounded-full border border-hairline text-ink-3 transition-all duration-300 ease-zen hover:-translate-y-1 hover:border-ink hover:text-ink"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  )
}

/** Authentic Era I (4081cad, 2026-07-27) full-page historical homepage. */
export default function CubeHomePage() {
  return (
    <ExplorationProvider>
      <div className="a-former-era-cube">
        <CubeNavbar />
        <main className="cube-home-theme">
          <CubeShowcase tone="museum" />
          <div className="home-coda-bridge" aria-hidden="true" />
          <div className="bg-paper">
            <CubeHomeCoda />
          </div>
        </main>
        <CubeFooter />
      </div>
    </ExplorationProvider>
  )
}
