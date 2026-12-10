import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Pause, Play, RotateCcw, ArrowRight, ChevronDown } from 'lucide-react'
import { evidence, recallFixture, type QueryId } from '../model'
import { useSequence, useWords } from '../hooks'
import { Caption, DemoNote } from './Primitives'
import { Constellation, type ConstellationHandle } from './Constellation'
import {
  QUERY_APERTURE_SCREEN,
  mapEvidenceToScreen,
  type ScreenPercent,
} from '../memory/glassStrata'

function QuestionField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: QueryId
  options: { id: QueryId; label: string }[]
  onChange: (id: QueryId) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  const current = options.find((option) => option.id === value)
  return (
    <div className="a-query" ref={root}>
      <span>{label}</span>
      <button
        type="button"
        className="a-query-current"
        aria-expanded={open}
        aria-haspopup="listbox"
        data-testid="memory-query"
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        {current?.label}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <ul className="a-query-list" role="listbox" aria-label={label}>
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                role="option"
                aria-selected={option.id === value}
                onClick={() => {
                  onChange(option.id)
                  setOpen(false)
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const stages: [string, string][] = [
  ['提出问题', 'Question'],
  ['划定范围', 'Scope'],
  ['激活候选', 'Candidates'],
  ['关联展开', 'Links'],
  ['预算筛选', 'Budget'],
]

const explanations: [string, string][] = [
  [
    '先定下这次要回答的问题。问题一换，后面能对得上的记录就不一样。',
    'Start with the question at hand. Different questions pull different records into scope.',
  ],
  [
    '把已经作废的记录（比如“旧立方体导航”）推到焦外，只把当前还有效的留在焦段内。',
    'Push superseded records (like “Old cube navigation”) out of focus so only current records stay inside the focal bracket.',
  ],
  [
    '和当前问题直接相关的有效记录先亮起暖光。它们只是候选，还不等于最终采用。',
    'Current records matching the question catch warm light as candidates—not yet chosen for context.',
  ],
  [
    '顺着已有关系拉出相邻记录，看看哪些线索互相支撑；展开有边界，不会无限扩散。',
    'Follow existing links between related plates to see what supports what, within bounded hops.',
  ],
  [
    '按上下文预算只把最互补的几条拉进清晰焦面，并带上出处。拖动滑块可以改预算上限。',
    'Pull only the highest-gain, non-redundant records into sharp focus within budget, carrying their sources. Drag the slider to change the cap.',
  ],
]

export default function MemoryScene() {
  const w = useWords(),
    seq = useSequence(5)
  const [query, setQuery] = useState<QueryId>('design'),
    [budget, setBudget] = useState(3),
    [inspected, inspect] = useState('canvas'),
    [hoveredPlate, setHoveredPlate] = useState<string | null>(null)
  const [slidePositions, setSlidePositions] = useState<Record<string, ScreenPercent>>({})
  const result = recallFixture(query, budget),
    note = evidence.find((e) => e.id === inspected)!
  const map = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<ConstellationHandle | null>(null)
  const labelEls = useRef<Record<string, HTMLButtonElement | null>>({})
  const lastDomPos = useRef<Record<string, { left: number; top: number }>>({})

  const handlePositions = useCallback((positions: Record<string, ScreenPercent>) => {
    lastDomPos.current = {}
    setSlidePositions(positions)
  }, [])

  // Direct 60fps DOM pinning for HTML slide labels during 3D Z-gliding and camera parallax.
  const handleFrameProject = useCallback((positions: Record<string, ScreenPercent>) => {
    const cache = lastDomPos.current
    for (const id in positions) {
      const btn = labelEls.current[id]
      if (!btn) continue
      const p = positions[id]
      const prev = cache[id]
      if (
        prev
        && Math.abs(p.left - prev.left) <= 0.02
        && Math.abs(p.top - prev.top) <= 0.02
      ) {
        continue
      }
      if (prev) {
        prev.left = p.left
        prev.top = p.top
      } else {
        cache[id] = { left: p.left, top: p.top }
      }
      btn.style.left = `${p.left.toFixed(2)}%`
      btn.style.top = `${p.top.toFixed(2)}%`
    }
  }, [])

  const normalizedPoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = map.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const nx = (event.clientX - rect.left) / rect.width
    const ny = (event.clientY - rect.top) / rect.height
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null
    return { nx, ny }
  }

  const onMapPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('.a-memory-inspector')) {
      fieldRef.current?.pointerAt(0.5, 0.5, false)
      setHoveredPlate(null)
      return
    }
    const pt = normalizedPoint(event)
    if (!pt) return
    const hit = fieldRef.current?.pointerAt(pt.nx, pt.ny, true) ?? null
    setHoveredPlate((prev) => (prev === hit ? prev : hit))
  }

  const onMapPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('button, .a-memory-inspector')) return
    const pt = normalizedPoint(event)
    if (!pt) return
    const hit = fieldRef.current?.pickAt(pt.nx, pt.ny)
    if (hit) {
      inspect(hit)
      fieldRef.current?.focusSlide(hit, 1)
    }
  }

  const labels: Record<QueryId, [string, string]> = {
    design: ['这次设计要保留什么？', 'What should this design keep?'],
    ship: ['上线前要检查哪些事？', 'What needs checking before shipping?'],
    access: ['手机和键盘访问怎么保证？', 'How do touch and keyboard work?'],
  }

  return (
    <div
      className="a-memory-scene"
      data-testid="atelier-memory"
      data-stage={seq.step}
    >
      <div className="a-memory-header">
        <Caption>
          {w('召回过程 · 9 条样例', 'Recall flow · 9 fixture records')}
        </Caption>
        <span className="a-micro">
          {w('点任意底片查看原文与出处', 'Click any glass plate for text & source')}
        </span>
      </div>
      <div
        className="a-memory-map"
        ref={map}
        data-hovering={hoveredPlate ? 'true' : undefined}
        onPointerMove={onMapPointerMove}
        onPointerLeave={() => {
          fieldRef.current?.pointerAt(0.5, 0.5, false)
          setHoveredPlate(null)
        }}
        onPointerDown={onMapPointerDown}
      >
        <Constellation
          query={query}
          stage={seq.step}
          budget={budget}
          inspected={inspected}
          fieldRef={fieldRef}
          onSlidePositions={handlePositions}
          onFrameProject={handleFrameProject}
        />
        <span
          className="a-query-locus"
          style={{
            left: `${QUERY_APERTURE_SCREEN.x * 100}%`,
            top: `${QUERY_APERTURE_SCREEN.y * 100}%`,
          }}
          aria-hidden="true"
        >
          Q
        </span>
        {evidence.map((e, idx) => {
          const pos = slidePositions[e.id]
          const fallbackPt = mapEvidenceToScreen(e, 1.6)
          const left = pos ? pos.left : fallbackPt.x * 100
          const top = pos ? pos.top : Math.min(92, fallbackPt.y * 100 + 6.4)
          const isSelected =
            seq.step === 4 && result.selected.some((n) => n.id === e.id)
          const isActive = seq.step >= 2 && e.query.includes(query) && e.current
          return (
            <button
              key={e.id}
              ref={(el) => {
                labelEls.current[e.id] = el
              }}
              type="button"
              className="a-star-label"
              style={{ left: `${left}%`, top: `${top}%` }}
              onClick={() => {
                inspect(e.id)
                fieldRef.current?.focusSlide(e.id, e.current ? 1.0 : 0.55)
              }}
              onPointerEnter={() => {
                fieldRef.current?.focusSlide(e.id, e.current ? 0.52 : 0.3)
              }}
              aria-pressed={inspected === e.id}
              data-selected={isSelected}
              data-active={isActive}
              data-stale={!e.current}
              data-hovered={hoveredPlate === e.id || undefined}
              aria-label={w(...e.title)}
            >
              <span className="a-slide-index" aria-hidden="true">
                {String(idx + 1).padStart(2, '0')}
              </span>
              {w(...e.title)}
            </button>
          )
        })}
        <aside className="a-memory-inspector" aria-live="polite">
          <span className="a-micro">
            {note.current
              ? w('当前有效', 'Current')
              : w('已被替代', 'Superseded')}{' '}
            · {w('权重', 'Weight')} {note.weight}
          </span>
          <h4>{w(...note.title)}</h4>
          <p>{w(...note.body)}</p>
          <small>
            {w('出处：', 'Source: ')}
            {w(...note.source)}
          </small>
        </aside>
      </div>
      <div className="a-memory-console">
        <QuestionField
          label={w('当前问题', 'Question')}
          value={query}
          options={(Object.keys(labels) as QueryId[]).map((id) => ({
            id,
            label: w(...labels[id]),
          }))}
          onChange={(id) => {
            setQuery(id)
            seq.reset()
          }}
        />
        <label className="a-budget">
          {w('上下文预算', 'Context budget')} <output>{budget}</output>
          <input
            type="range"
            min="1"
            max="4"
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            aria-label={w(
              '最多放进上下文的证据条数',
              'Maximum records allowed into context',
            )}
          />
        </label>
        <div className="a-playback">
          <button
            type="button"
            onClick={seq.play}
            aria-label={
              seq.playing ? w('暂停演示', 'Pause') : w('自动播放演示', 'Play')
            }
            data-testid="memory-play"
          >
            {seq.playing ? <Pause size={16} /> : <Play size={16} />}
            {seq.playing ? w('暂停', 'Pause') : w('自动播放', 'Play')}
          </button>
          <button
            type="button"
            onClick={seq.reset}
            aria-label={w('重置演示', 'Reset')}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>
      <div
        className="a-stages"
        role="group"
        aria-label={w('召回步骤', 'Recall stages')}
      >
        {stages.map((s, i) => (
          <button
            key={s[1]}
            type="button"
            aria-pressed={seq.step === i}
            onClick={() => {
              seq.pause()
              seq.setStep(i)
            }}
            data-testid={`memory-stage-${i}`}
          >
            <span>{i + 1}</span>
            {w(...s)}
          </button>
        ))}
      </div>
      <div className="a-memory-explanation">
        <p aria-live="polite">{w(...explanations[seq.step])}</p>
        <div
          className="a-evidence-result"
          data-testid="evidence-result"
          aria-live="polite"
        >
          {seq.step === 4 ? (
            <>
              <ArrowRight size={16} aria-hidden="true" />
              {result.selected.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  data-evidence={e.id}
                  onClick={() => {
                    inspect(e.id)
                    fieldRef.current?.focusSlide(e.id, 1.0)
                  }}
                >
                  {w(...e.title)}
                </button>
              ))}
            </>
          ) : (
            <span>
              {w(
                '走到第 5 步，最终进上下文的记录会列在这里。',
                'Step to stage 5 to see the records kept for context.',
              )}
            </span>
          )}
        </div>
      </div>
      <DemoNote />
    </div>
  )
}
