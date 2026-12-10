import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useWords } from '../hooks'
import { Art } from '../components/Primitives'
import { projects } from '../projects'

/**
 * Projects as a plain index, one row each. Pointing at a row brings that
 * project's painting up faintly behind the page.
 */
export default function Projects() {
  const w = useWords()
  const [shown, setShown] = useState<number | null>(null)
  const [visited, setVisited] = useState<number[]>([])
  const [revealed, setRevealed] = useState<number | null>(null)

  const show = (index: number) => {
    setShown(index)
    setVisited((seen) => (seen.includes(index) ? seen : [...seen, index]))
  }

  const clear = () => {
    setShown(null)
    setRevealed(null)
  }

  // Defer `data-on` until after a freshly mounted artwork paints at opacity 0
  // so the first hover cross-dissolves smoothly instead of popping in.
  useEffect(() => {
    if (shown === null) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setRevealed(shown)
      })
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [shown])

  const mood = shown !== null ? projects[shown]?.to : undefined
  return (
    <div className="a-index" data-mood={mood}>
      <div className="a-index-art" aria-hidden="true">
        {projects.map((p, i) => (
          <div key={p.to} data-on={revealed === i ? '' : undefined}>
            {visited.includes(i) && ('image' in p ? (
              <img className="a-art a-index-picture" src={p.image} alt="" draggable={false} />
            ) : (
              <Art name={p.art} still />
            ))}
          </div>
        ))}
      </div>
      <header className="a-index-head">
        <h1 data-rise>{w('项目', 'Projects')}</h1>
        <p data-fade="0.2">
          {w(
            '手头在做和之前折腾过的几个项目，大多和 AI agent 有关。',
            'Projects I’m working on and a few I’ve built before—mostly around AI agents.',
          )}
        </p>
      </header>
      <ol className="a-index-list" onPointerLeave={clear}>
        {projects.map((p, i) => (
          <li key={p.to} data-fade={i * 0.08}>
            <Link
              to={p.to}
              onPointerEnter={() => show(i)}
              onFocus={() => show(i)}
              onBlur={(e) => {
                if (!e.currentTarget.closest('.a-index-list')?.contains(e.relatedTarget as Node | null)) {
                  clear()
                }
              }}
            >
              <strong>{p.name}</strong>
              <span className="a-index-kind">{w(...p.kind)}</span>
              <span className="a-index-line">{w(...p.line)}</span>
              <ArrowUpRight size={20} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
