import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { jumpTo } from '../motion'
import { recordRouteMemory } from '../pigmentMemory'
import { setSoundRoute } from '../soundscape'

export default function LocationEffects() {
  const { pathname, search, hash } = useLocation()
  useEffect(() => {
    recordRouteMemory(pathname, search)
    setSoundRoute(pathname)
  }, [pathname, search])
  useEffect(() => {
    window.history.scrollRestoration = 'manual'
    let timer: ReturnType<typeof setTimeout> | undefined
    let observer: MutationObserver | undefined
    if (hash) {
      const find = () => {
        const element = document.getElementById(
          decodeURIComponent(hash.slice(1)),
        )
        if (element) {
          element.scrollIntoView({ behavior: 'auto' })
          observer?.disconnect()
          return true
        }
        return false
      }
      if (!find()) {
        observer = new MutationObserver(find)
        observer.observe(document.body, { childList: true, subtree: true })
        timer = setTimeout(() => observer?.disconnect(), 4000)
      }
    } else jumpTo(0)
    if (pathname.startsWith('/film/')) document.title = 'Film · 阿黄'
    else if (pathname.startsWith('/former/')) document.title = '旧址 · 阿黄'
    else if (!pathname.startsWith('/blog/'))
      document.title = `${({ '/': 'tdwhere', '/projects': 'Projects', '/film': 'Film', '/alaya': 'Alaya', '/exodus': 'Exodus', '/do-it': 'do-it', '/sentinel': 'SENTINEL', '/about': 'About', '/blog': 'Notes', '/former': '旧址', '/playground': 'Elsewhere' } as Record<string, string>)[pathname] || '404'} · 阿黄`
    return () => {
      if (timer) clearTimeout(timer)
      observer?.disconnect()
    }
  }, [pathname, hash])
  return null
}
