import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { posts } from '@/content/posts'
import { useWords } from '../hooks'

export default function Blog() {
  const w = useWords(),
    [search, setSearch] = useState(''),
    [tag, setTag] = useState('all'),
    tags = useMemo(() => ['all', ...new Set(posts.flatMap((p) => p.tags))], [])
  const visible = posts.filter(
    (p) =>
      (tag === 'all' || p.tags.includes(tag)) &&
      `${p.title} ${p.summary} ${p.tags.join(' ')}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  return (
    <div className="a-blog">
      <header className="a-notes-hero">
        <h1 data-rise>{w('手记', 'Notes')}</h1>
        <p data-fade="0.2">
          {w(
            '平时写的一些关于 AI、记忆和学习方法的文章，也夹了几篇小说。翻到下一篇时，这一页会从中间烧掉。',
            'Essays on AI, memory, and learning, plus a few short stories. Turning to the next post burns this page away from the center.',
          )}
        </p>
      </header>
      <section className="a-archive">
        <div className="a-archive-controls">
          <label className="a-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={w('搜索文章', 'Search notes')}
              aria-label={w('搜索文章', 'Search notes')}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={w('清空搜索', 'Clear search')}
              >
                <X size={14} />
              </button>
            )}
          </label>
          <div
            className="a-archive-tags"
            role="group"
            aria-label={w('文章主题', 'Article topics')}
          >
            {tags.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => setTag(t)}
              >
                {t === 'all' ? w('全部', 'All') : t}
              </button>
            ))}
          </div>
        </div>
        <p className="a-archive-count" aria-live="polite">
          {w(`${visible.length} 篇`, `${visible.length} ${visible.length === 1 ? 'post' : 'posts'}`)} ·{' '}
          {w('正文均为中文', 'Written in Chinese')}
        </p>
        <div className="a-archive-grid">
          {visible.map((p) => (
            <Link
              className="a-archive-entry"
              data-kind={p.kind ?? 'essay'}
              key={p.slug}
              to={`/blog/${p.slug}`}
            >
              <div className="a-archive-entry-top">
                <time dateTime={p.date}>{p.date.replaceAll('-', '.')}</time>
                <ArrowUpRight size={18} aria-hidden="true" />
              </div>
              <h2 lang="zh">{p.title}</h2>
              <p lang="zh">{p.summary}</p>
              <small>{p.tags.join(' · ')}</small>
            </Link>
          ))}
        </div>
        {visible.length === 0 && (
          <div className="a-empty-state">
            <p>{w('没找到匹配的文章。', 'No matching notes.')}</p>
            <button
              type="button"
              className="a-link"
              onClick={() => {
                setSearch('')
                setTag('all')
              }}
            >
              {w('看全部', 'Show all')}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
