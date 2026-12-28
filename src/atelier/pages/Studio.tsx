import { useState } from 'react'
import { useWords } from '../hooks'

// Isolate the full-window renderer and its history from the reading shell.
// Leaving the route releases the scene, event listeners and animation loop.
export default function Studio() {
  const w = useWords()
  const [src] = useState(() => import.meta.env.BASE_URL + 'docs/art/inside/shell.html' + location.hash)
  return (
    <main id="content" style={{ position: 'fixed', inset: 0, background: '#071428' }}>
      <iframe title={w('四个房间', 'Four rooms')} src={src}
        style={{ display: 'block', width: '100%', height: '100%', border: 0 }} />
    </main>
  )
}
