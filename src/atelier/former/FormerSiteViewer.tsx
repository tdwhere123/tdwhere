import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLang } from '@/context/LangContext'
import { useWords } from '../hooks'
import { eraById, isEraId, type EraId } from './data'

const ERA_PAGES: Record<EraId, ComponentType> = {
  cube: lazy(() => import('./sites/cube/CubeHomePage')),
  field: lazy(() => import('./sites/field/FieldHomePage')),
  atelier: lazy(() => import('./sites/atelier/AtelierHomePage')),
  pond: lazy(() => import('./sites/pond/PondHomePage')),
  pool: lazy(() => import('./sites/pool/PoolHomePage')),
  lake: lazy(() => import('./sites/lake/LakeHomePage')),
}

function ViewerLoading() {
  const w = useWords()
  return (
    <div className="a-former-viewer-loading" role="status">
      <span>{w('正在还原这一版旧首页…', 'Restoring historical homepage…')}</span>
    </div>
  )
}

/**
 * Full-page viewer for `/former/:era` (mounted outside `<Shell />`).
 * Lazy-loads the authentic historical homepage restored from git history and
 * keeps a quiet floating archival bar at bottom-left to return to `/former`.
 */
export default function FormerSiteViewer() {
  const { era: rawEra } = useParams<{ era: string }>()
  const w = useWords()
  const { lang, setLang } = useLang()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [rawEra])

  if (!isEraId(rawEra)) {
    return <Navigate to="/former" replace />
  }

  const meta = eraById(rawEra)
  const EraPage = ERA_PAGES[rawEra]
  const darkTheme = rawEra === 'lake' || rawEra === 'pool'

  return (
    <div className="a-former-viewer" data-era={rawEra}>
      <Suspense fallback={<ViewerLoading />}>
        <EraPage />
      </Suspense>

      <aside
        className="a-former-bar"
        data-former-bar=""
        data-dark={darkTheme ? '' : undefined}
        aria-label={w('旧址归档导航', 'Former site archive bar')}
      >
        <Link className="a-former-bar-back" to="/former">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>{w('回到旧址', 'Former sites')}</span>
        </Link>

        <span className="a-former-bar-sep" aria-hidden="true" />

        <span className="a-former-bar-info">
          <strong>{w(...meta.shortTitle)}</strong>
          <code>{meta.commit}</code>
          <span>{meta.date}</span>
        </span>

        <span className="a-former-bar-sep" aria-hidden="true" />

        <div className="a-former-bar-lang" role="group" aria-label="Language / 语言">
          <button
            type="button"
            aria-pressed={lang === 'zh'}
            onClick={() => setLang('zh')}
          >
            中
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            EN
          </button>
        </div>
      </aside>
    </div>
  )
}
