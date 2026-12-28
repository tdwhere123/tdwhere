import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { LangProvider } from '@/context/LangProvider'
import ErrorBoundary from '@/components/ErrorBoundary'
import LocationEffects from './shell/LocationEffects'
import Shell from './shell/Shell'
import Studio from './pages/Studio'
import './atelier.css'
const Home = lazy(() => import('./pages/Home')),
  Projects = lazy(() => import('./pages/Projects')),
  Film = lazy(() => import('./pages/Film')),
  FilmViewer = lazy(() => import('./pages/FilmViewer')),
  Alaya = lazy(() => import('./pages/Alaya')),
  Exodus = lazy(() => import('./pages/Exodus')),
  DoIt = lazy(() => import('./pages/DoIt')),
  About = lazy(() => import('./pages/About')),
  Blog = lazy(() => import('./pages/Blog')),
  Article = lazy(() => import('./pages/Article')),
  Playground = lazy(() => import('./pages/Playground')),
  FormerSites = lazy(() => import('./pages/FormerSites')),
  FormerSiteViewer = lazy(() => import('./former/FormerSiteViewer')),
  Sentinel = lazy(() => import('./pages/Sentinel')),
  NotFound = lazy(() => import('./pages/NotFound'))
export default function AtelierApp() {
  return (
    <LangProvider>
      <BrowserRouter
        basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}
      >
        <LocationEffects />
        <ErrorBoundary>
          <Routes>
            <Route
              path="former/:era"
              element={
                <Suspense fallback={<div className="a-former-viewer-loading" role="status">Loading…</div>}>
                  <FormerSiteViewer />
                </Suspense>
              }
            />
            <Route index element={<Studio />} />
            <Route element={<Shell />}>
              <Route path="painting" element={<Home />} />
              <Route path="projects" element={<Projects />} />
              <Route path="film" element={<Film />} />
              <Route path="film/:roll/:frame" element={<FilmViewer />} />
              <Route path="alaya" element={<Alaya />} />
              <Route path="exodus" element={<Exodus />} />
              <Route path="do-it" element={<DoIt />} />
              <Route path="about" element={<About />} />
              <Route path="blog" element={<Blog />} />
              <Route path="blog/:slug" element={<Article />} />
              <Route path="sentinel" element={<Sentinel />} />
              <Route path="former" element={<FormerSites />} />
              <Route path="playground" element={<Playground />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </LangProvider>
  )
}
