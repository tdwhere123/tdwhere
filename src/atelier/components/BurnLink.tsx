import type { MouseEvent, ReactNode } from 'react'
import { Link, useLocation, useResolvedPath } from 'react-router-dom'
import { burnable, burnTo } from '../shell/burn'

/** A link to another note that ignites the center of the sheet to reveal the next (shell/BurnLayer.tsx). */
export default function BurnLink({
  to,
  className,
  children,
}: {
  to: string
  className?: string
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const resolved = useResolvedPath(to)

  const turn = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !burnable.value ||
      resolved.pathname === pathname
    ) {
      return
    }
    if (burnTo({ to })) e.preventDefault()
  }

  return (
    <Link to={to} className={className} onClick={turn}>
      {children}
    </Link>
  )
}
