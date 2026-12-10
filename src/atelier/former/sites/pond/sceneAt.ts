/**
 * Scene of a layered pond painting at a scroll position, restored from 5f03bc1.
 */
export function sceneAt(chapters: { center: number; scene: number }[], line: number) {
  if (!chapters.length) return 0
  if (line <= chapters[0].center) return chapters[0].scene
  for (let i = 0; i < chapters.length - 1; i++) {
    const a = chapters[i]
    const b = chapters[i + 1]
    if (line >= b.center) continue
    const u = (line - a.center) / Math.max(1, b.center - a.center)
    const t = Math.min(1, Math.max(0, (u - 0.2) / 0.6))
    return a.scene + (b.scene - a.scene) * t * t * (3 - 2 * t)
  }
  return chapters[chapters.length - 1].scene
}
