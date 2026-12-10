import { lazy, Suspense, useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, GitCommitHorizontal } from 'lucide-react'
import { useWords } from '../hooks'
import { CURRENT_GENERATION, FORMER_ERAS, eraById, type EraId } from '../former/data'

const ArchiveStage3D = lazy(() => import('../former/ArchiveStage3D'))

export default function FormerSites() {
  const w = useWords()
  const navigate = useNavigate()
  const [activeEra, setActiveEra] = useState<EraId>('cube')
  const era = eraById(activeEra)

  const handleStageSelect = useCallback(
    (selected: EraId) => {
      if (selected === activeEra) {
        navigate(`/former/${selected}`)
      } else {
        setActiveEra(selected)
      }
    },
    [activeEra, navigate],
  )

  return (
    <div className="a-former">
      <header className="a-former-hero">
        <h1 data-rise>{w('旧址', 'Former sites')}</h1>
        <p className="a-former-lead" data-fade>
          {w(
            '在现在这版首页之前，这个地址前后换过六套完全不同的首页。每一版都认真做完、上线用过一阵子，后来觉得不顺手就推倒重来了。现在我把它们从 git 历史里完整找了回来——点开任意一版，看到的都是当时真正跑在网上的那一整页。',
            'Before the current homepage, this address went through six completely different front pages. Each one was built and shipped for a while before I decided it no longer fit and started over. All six are restored from git history below—click any one to open the actual full page as it ran.',
          )}
        </p>
      </header>

      <section
        className="a-former-archive"
        aria-label={w('潮滩三维旧址展台', 'Coastal 3D former-sites archive')}
      >
        <Suspense fallback={<div className="a-former-stage-wait" aria-hidden="true" />}>
          <ArchiveStage3D activeEra={activeEra} onSelectEra={handleStageSelect} />
        </Suspense>

        <nav className="a-former-tabs" aria-label={w('选择旧版主页', 'Choose a retired homepage')}>
          {FORMER_ERAS.map((item) => {
            const active = item.id === activeEra
            return (
              <button
                key={item.id}
                type="button"
                className="a-former-tab"
                aria-pressed={active}
                onClick={() => setActiveEra(item.id)}
              >
                <span className="a-former-tab-title">{w(...item.shortTitle)}</span>
                <span className="a-former-tab-span">{w(...item.span)}</span>
              </button>
            )
          })}
        </nav>
      </section>

      <section className="a-former-exhibit" aria-live="polite">
        <article className="a-former-chronicle">
          <div className="a-former-meta">
            <span className="a-former-commit">
              <GitCommitHorizontal size={14} aria-hidden="true" />
              <code>{era.commit}</code>
            </span>
            <span>{era.date}</span>
            <span>·</span>
            <span>{w(...era.monument)}</span>
          </div>

          <h2>{w(...era.title)}</h2>
          <p className="a-former-summary">{w(...era.summary)}</p>

          <div className="a-former-actions">
            <Link className="a-former-enter" to={era.route}>
              <span>{w(...era.enterLabel)}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <span className="a-former-enter-note">
              {w('整页还原 · 随时可从左下角返回', 'Full-page restore · return anytime from bottom-left')}
            </span>
          </div>

          <dl className="a-former-notes">
            <div>
              <dt>{w('当时想做什么', 'What I was trying to do')}</dt>
              <dd>{w(...era.whatItTried)}</dd>
            </div>
            <div>
              <dt>{w('为什么换掉了', 'Why I replaced it')}</dt>
              <dd>{w(...era.whyRetired)}</dd>
            </div>
          </dl>
        </article>

        <aside className="a-former-directory" aria-label={w('全部六代旧址直达', 'Direct links to all six eras')}>
          <div className="a-former-directory-head">
            <span>{w('全部六版原页直达', 'Open any restored homepage')}</span>
            <span>01 — 06</span>
          </div>
          <ol className="a-former-directory-list">
            {FORMER_ERAS.map((item, idx) => {
              const current = item.id === activeEra
              return (
                <li key={item.id} data-active={current ? '' : undefined}>
                  <Link
                    to={item.route}
                    className="a-former-directory-link"
                    onMouseEnter={() => setActiveEra(item.id)}
                    onFocus={() => setActiveEra(item.id)}
                  >
                    <span className="a-former-directory-num">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="a-former-directory-body">
                      <strong>{w(...item.title)}</strong>
                      <small>
                        {item.date} · <code>{item.commit}</code>
                      </small>
                    </span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ol>
        </aside>
      </section>

      <footer className="a-former-colophon" data-fade>
        <div className="a-former-colophon-copy">
          <p className="a-former-colophon-title">{w(...CURRENT_GENERATION.title)}</p>
          <p>{w(...CURRENT_GENERATION.note)}</p>
        </div>
        <Link className="a-link" to="/">
          <span className="a-flip" data-text={w(...CURRENT_GENERATION.linkLabel)}>
            <span>{w(...CURRENT_GENERATION.linkLabel)}</span>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </footer>
    </div>
  )
}
