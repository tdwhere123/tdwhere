export const POOL_CHANNEL = 'former-pool-home'

const listeners = new Set<() => void>()

export function replayPoolOverture() {
  listeners.forEach((fn) => fn())
}

export function onPoolReplay(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
