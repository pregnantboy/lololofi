import { useEffect, useRef } from 'react'

/**
 * Space bar shortcut for the main action of a screen. It stays out of the way
 * while typing or when a button, link or slider has focus, since those already
 * react to Space themselves.
 */
export function useSpaceKey(onSpace: () => void) {
  const handler = useRef(onSpace)
  handler.current = onSpace

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) {
        return
      }
      const target = e.target as HTMLElement | null
      if (
        target?.closest('input, textarea, button, a, [role="slider"]') ||
        target?.isContentEditable
      ) {
        return
      }
      e.preventDefault()
      handler.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
