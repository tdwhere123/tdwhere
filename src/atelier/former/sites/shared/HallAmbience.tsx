import { cubeProjects, type CubeStageId } from './cubeData'
import type { FaceProgress } from './explorationContext'

type Props = {
  activeId: CubeStageId
  progress: Record<CubeStageId, FaceProgress>
  litCount: number
}

/** 展厅环境光 · Hall ambience (restored from 4081cad / c7fdb1f). */
export default function HallAmbience({ activeId, progress, litCount }: Props) {
  return (
    <div className="hall" aria-hidden="true" data-active={activeId}>
      <span className="hall__wash" />
      {cubeProjects.map((p) => {
        const fp = progress[p.id]
        const lit = fp.seen || fp.mechanism
        const complete = fp.seen && fp.mechanism
        return (
          <span
            key={p.id}
            className="hall__glow"
            data-face={p.id}
            data-lit={lit || undefined}
            data-complete={complete || undefined}
          />
        )
      })}
      <span
        className="hall__vignette"
        style={{ opacity: Math.max(0.28, 0.95 - litCount * 0.11) }}
      />
      <span className="hall__intro" />
    </div>
  )
}
