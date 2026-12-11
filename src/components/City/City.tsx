import { useContext, useEffect, useRef } from 'react'

import { AppContext } from 'contexts/App.context'
import { CityContext } from 'contexts/City.context'
import { LofiContext } from 'contexts/Lofi.context'
import { PomoContext } from 'contexts/Pomo.context'

import { CityEngine, CityMode } from './engine'

import styles from './City.module.scss'

const MODES: Record<string, CityMode> = {
  READY: 'setup',
  STARTING: 'breathe',
  STARTED: 'focus',
  COMPLETED: 'done',
  BREAK: 'break',
}

/** Matches the dock heights in Lofi.module.scss. */
const dockHeight = () => (window.innerWidth <= 760 ? 150 : 100)

export const City = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { engineRef, progress, setProgress } = useContext(CityContext)
  const { scene, ambience } = useContext(AppContext)
  const { isPlaying, isBuffering } = useContext(LofiContext)
  const { state } = useContext(PomoContext)

  // The engine is created once; these refs carry the latest values into it.
  const latest = useRef({ progress, setProgress, scene })
  latest.current = { progress, setProgress, scene }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const engine = new CityEngine(canvas, {
      progress: latest.current.progress,
      scene: latest.current.scene,
      onProgress: (p) => latest.current.setProgress(p),
      dockHeight,
    })
    engineRef.current = engine

    let resizeTimer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => engine.resize(), 120)
    }
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      clearTimeout(resizeTimer)
      engine.destroy()
      engineRef.current = null
    }
  }, [engineRef])

  useEffect(() => {
    engineRef.current?.setScene(scene)
  }, [engineRef, scene])

  useEffect(() => {
    engineRef.current?.setHeavyRain(ambience !== 'OFF')
  }, [engineRef, ambience])

  useEffect(() => {
    engineRef.current?.setMusicPlaying(isPlaying && !isBuffering)
  }, [engineRef, isPlaying, isBuffering])

  useEffect(() => {
    engineRef.current?.setMode(MODES[state] ?? 'setup')
  }, [engineRef, state])

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.scrim} aria-hidden="true" />
    </>
  )
}
