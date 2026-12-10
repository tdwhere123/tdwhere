import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Github, Menu, X } from 'lucide-react'
import InkReveal from '@/components/InkReveal'
import Stamp from '@/components/Stamp'
import { ZEN } from '@/lib/motion'
import { cn } from '@/lib/utils'
import {
  CopyEmail,
  GateDivider,
  LangToggle,
  NavScramble,
  SealMark,
  SiteClue,
} from '../shared/chrome'
import { useLegacyLang } from '../shared/content'
import CubeShowcase from '../shared/CubeShowcase'
import { ExplorationProvider } from '../shared/exploration'
import { useCopyText } from '../shared/hooks'
import AboutTeaser from './AboutTeaser'
import AssociativeField from './AssociativeField'
import FieldSection from './FieldSection'
import './field.css'

/** Restored c7fdb1f Navbar with NavScramble hover effect. */
function FieldNavbar() {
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
          'fixed inset-x-0 top-0 z-50 border-b transition-all duration-300 ease-zen',
          scrolled ? 'h-14 border-hairline' : 'h-16 border-transparent',
        )}
        style={{
          background: scrolled
            ? 'color-mix(in srgb, var(--paper) 88%, transparent)'
            : 'transparent',
          backdropFilter: scrolled ? 'blur(16px)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(16px)' : 'none',
        }}
      >
        <div className="mx-auto flex h-full max-w-shell items-center justify-between px-5 md:px-10">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group flex items-center gap-2.5"
            aria-label="阿黄 tdwhere · home"
          >
            <SealMark size={28} className="shrink-0" />
            <span className="font-display text-lg font-semibold leading-none text-ink transition-colors duration-300 group-hover:text-cobalt">
              阿黄
            </span>
            <span className="mt-0.5 font-mono text-xs leading-none text-faint">tdwhere</span>
          </button>

          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
            <a
              href="#works"
              aria-label={t.nav.projects}
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-cobalt transition-colors duration-300"
            >
              <NavScramble text={t.nav.projects} />
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-full bg-cobalt transition-all duration-300 ease-zen"
              />
            </a>
            <Link
              to="/about"
              aria-label={t.nav.about}
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-ink-3 transition-colors duration-300 hover:text-cobalt"
            >
              <NavScramble text={t.nav.about} />
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-0 bg-cobalt transition-all duration-300 ease-zen group-hover:w-full"
              />
            </Link>
            <a
              href={t.meta.githubUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={t.nav.github}
              className="group relative font-mono text-xs uppercase tracking-[0.14em] text-ink-3 transition-colors duration-300 hover:text-cobalt"
            >
              <NavScramble text={t.nav.github} />
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-px w-0 bg-cobalt transition-all duration-300 ease-zen group-hover:w-full"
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
            key="field-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.3, ease: ZEN }}
            className="fixed inset-0 z-40 flex flex-col bg-paper lg:hidden"
          >
            <nav className="flex flex-1 flex-col justify-center gap-2 px-8 pt-16" aria-label="Mobile">
              <a
                href="#works"
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-hairline py-4 font-display text-4xl font-semibold text-cobalt"
              >
                <span className="font-mono text-xs text-cobalt">01</span>
                {t.nav.projects}
              </a>
              <Link
                to="/about"
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-hairline py-4 font-display text-4xl font-semibold text-ink-3"
              >
                <span className="font-mono text-xs text-cobalt">02</span>
                {t.nav.about}
              </Link>
              <a
                href={t.meta.githubUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-hairline py-4 font-display text-4xl font-semibold text-ink-3"
              >
                <span className="font-mono text-xs text-cobalt">03</span>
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
                className="text-ink-3 transition-colors duration-300 hover:text-cobalt"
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

/** Restored c7fdb1f HomeCoda. */
function FieldHomeCoda() {
  const { t } = useLegacyLang()
  const { copied, copy } = useCopyText(t.meta.email)

  return (
    <section className="home-coda relative mx-auto max-w-reading border-t border-hairline px-5 py-20 text-center md:py-28">
      <div aria-hidden="true" className="mx-auto mb-10 h-px w-24 bg-ink/20" />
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

      <p className="font-display text-[24px] font-semibold leading-snug text-museum-ink md:text-[28px]">
        {t.coda.line}
      </p>

      <div className="mt-8 flex flex-col items-center gap-3">
        <a
          href={t.meta.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-sm text-museum-muted transition-colors hover:text-cobalt"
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
            className="rounded-full border border-ink/25 px-7 py-3.5 font-mono text-sm text-museum-ink transition-colors duration-300 hover:border-cobalt hover:text-cobalt"
          >
            {t.meta.email}
          </motion.button>
          <AnimatePresence>
            {copied && (
              <motion.span
                key="field-coda-copied"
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

/** Restored c7fdb1f Footer. */
function FieldFooter() {
  const { t } = useLegacyLang()
  return (
    <footer className="relative overflow-hidden bg-museum-stone">
      <GateDivider className="relative z-10" />

      <div className="relative z-10 mx-auto max-w-shell px-5 pb-10 pt-16 md:px-10 md:pt-24">
        <div className="flex items-start justify-between gap-8">
          <div className="max-w-xl">
            <InkReveal>
              <p className="font-display text-[clamp(24px,3.4vw,40px)] font-semibold leading-snug text-ink">
                {t.footer.bigLine}
              </p>
            </InkReveal>

            <InkReveal delay={0.12} className="mt-8 flex flex-col gap-4">
              <CopyEmail textClassName="text-sm" />
              <a
                href={t.meta.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="group relative w-fit font-mono text-sm text-ink-3 transition-colors duration-300 hover:text-cobalt"
              >
                {t.meta.github}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 left-0 h-px w-0 bg-cobalt transition-all duration-300 ease-zen group-hover:w-full"
                />
              </a>
            </InkReveal>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
          <p className="font-mono text-xs text-faint">
            {t.footer.copyright} · {t.footer.license}
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={t.common.backTop}
            className="group grid h-11 w-11 place-items-center rounded-full border border-hairline text-ink-3 transition-all duration-300 ease-zen hover:-translate-y-1 hover:border-cobalt hover:text-cobalt"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  )
}

/** Authentic Era II (c7fdb1f, 2026-08-02) full-page historical homepage. */
export default function FieldHomePage() {
  return (
    <ExplorationProvider>
      <div className="a-former-era-field">
        <FieldNavbar />
        <main className="cube-home-theme">
          <CubeShowcase
            tone="gallery"
            backdrop={
              <AssociativeField
                variant="hero"
                className="pointer-events-none absolute inset-0 z-0 h-full w-full"
              />
            }
          />
          <div className="bg-paper">
            <FieldSection />
            <AboutTeaser />
            <FieldHomeCoda />
          </div>
        </main>
        <FieldFooter />
      </div>
    </ExplorationProvider>
  )
}
