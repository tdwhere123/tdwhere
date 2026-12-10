import { createContext, useContext } from 'react'
import { CUBE_STAGE_IDS, type CubeStageId } from './cubeData'

export type FaceProgress = {
  seen: boolean
  mechanism: boolean
}

export type Exploration = {
  progress: Record<CubeStageId, FaceProgress>
  markSeen: (id: CubeStageId) => void
  markMechanism: (id: CubeStageId) => void
  isLit: (id: CubeStageId) => boolean
  litCount: number
}

export function createInitialExploration(): Record<CubeStageId, FaceProgress> {
  return Object.fromEntries(
    CUBE_STAGE_IDS.map((id) => [id, { seen: false, mechanism: false }]),
  ) as Record<CubeStageId, FaceProgress>
}

export const ExplorationContext = createContext<Exploration | null>(null)

export function useExploration(): Exploration {
  const ctx = useContext(ExplorationContext)
  if (!ctx) throw new Error('useExploration must be used inside <ExplorationProvider>')
  return ctx
}
