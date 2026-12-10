import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { CUBE_STAGE_IDS, type CubeStageId } from './cubeData'
import {
  createInitialExploration,
  ExplorationContext,
  type Exploration,
} from './explorationContext'

export function ExplorationProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(createInitialExploration)

  const markSeen = useCallback((id: CubeStageId) => {
    setProgress((p) => (p[id].seen ? p : { ...p, [id]: { ...p[id], seen: true } }))
  }, [])

  const markMechanism = useCallback((id: CubeStageId) => {
    setProgress((p) => (p[id].mechanism ? p : { ...p, [id]: { ...p[id], mechanism: true } }))
  }, [])

  const value = useMemo<Exploration>(() => {
    let litCount = 0
    for (const id of CUBE_STAGE_IDS) {
      if (progress[id].seen || progress[id].mechanism) litCount += 1
    }
    return {
      progress,
      markSeen,
      markMechanism,
      isLit: (id: CubeStageId) => progress[id].seen || progress[id].mechanism,
      litCount,
    }
  }, [progress, markSeen, markMechanism])

  return <ExplorationContext.Provider value={value}>{children}</ExplorationContext.Provider>
}
