import { useContext, useEffect, useRef } from 'react'

import { LofiContext } from 'contexts/Lofi.context'
import { setStaticLevel, staticBurst } from 'utils/radioStatic'

import { FM_MAX, FM_MIN, stationFrequency } from './stations'

import tracklist from 'assets/data/tracklist.json'

import styles from './Dial.module.scss'

interface DialProps {
  /** Station under the needle while dragging, -1 between stations, null when idle. */
  onPreview: (index: number | null) => void
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/**
 * An FM dial you can drag. Moving between stations crackles with static, and
 * letting go snaps the needle to the nearest station. A visualiser sways behind
 * the scale while music plays. The streams come from YouTube, which cannot be
 * analysed, so the bars are drawn to the beat rather than measured.
 */
export const Dial = ({ onPreview }: DialProps) => {
  const {
    trackIndex,
    trackCount,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    dispatch,
  } = useContext(LofiContext)

  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tune = useRef(stationFrequency(trackIndex, trackCount))
  const dragging = useRef(false)
  const sweepRaf = useRef(0)

  // Latest values for the draw loop and pointer handlers.
  const live = useRef({
    trackIndex,
    trackCount,
    isPlaying,
    isBuffering,
    volume: isMuted ? 0 : volume,
  })
  live.current = {
    trackIndex,
    trackCount,
    isPlaying,
    isBuffering,
    volume: isMuted ? 0 : volume,
  }

  const nearest = (f: number) => {
    const n = live.current.trackCount
    let best = 0
    let bestDistance = Infinity
    for (let i = 0; i < n; i++) {
      const d = Math.abs(stationFrequency(i, n) - f)
      if (d < bestDistance) {
        bestDistance = d
        best = i
      }
    }
    return { index: best, lock: clamp(1 - (bestDistance - 0.15) / 0.5, 0, 1) }
  }

  const sweepTo = (f: number) => {
    cancelAnimationFrame(sweepRaf.current)
    const from = tune.current
    const t0 = performance.now()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduce ? 1 : 520
    const step = () => {
      const k = clamp((performance.now() - t0) / duration, 0, 1)
      tune.current = from + (f - from) * ease(k)
      if (k < 1) {
        sweepRaf.current = requestAnimationFrame(step)
      }
    }
    step()
  }

  // Follow station changes from the buttons, media keys or a dead stream.
  useEffect(() => {
    if (!dragging.current) {
      sweepTo(stationFrequency(trackIndex, trackCount))
    }
  }, [trackIndex, trackCount])

  // Draw loop.
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) {
      return
    }
    let raf = 0
    let energy = 0
    const draw = (now: number) => {
      const T = now / 1000
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (r.width && canvas.width !== Math.round(r.width * dpr)) {
        canvas.width = Math.round(r.width * dpr)
        canvas.height = Math.round(r.height * dpr)
      }
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const fx = (f: number) =>
        ((f - FM_MIN) / (FM_MAX - FM_MIN)) * (w - 24 * dpr) + 12 * dpr
      const {
        trackCount: n,
        isPlaying: playing,
        isBuffering: buffering,
      } = live.current

      // Visualiser, swaying to a lofi tempo.
      const target = playing && !buffering ? 1 : 0
      energy += (target - energy) * 0.06
      const bars = 32
      const bw = w / bars
      const beat = (T % (60 / 74)) / (60 / 74)
      const kick = Math.exp(-beat * 6)
      for (let i = 0; i < bars; i++) {
        const shape = Math.sin((i / bars) * Math.PI) * 0.6 + 0.4
        const sway =
          0.35 * Math.abs(Math.sin(T * (1.3 + (i % 5) * 0.37) + i * 1.7)) +
          0.25 * Math.abs(Math.sin(T * 2.9 + i * 0.6)) +
          0.3 * kick * (i < 10 ? 1 : 0.4)
        const idle = 0.04 + 0.03 * Math.sin(T * 1.5 + i * 0.5)
        const v = idle + energy * shape * sway
        const bh = v * h * 0.7
        ctx.fillStyle = `rgba(255,176,74,${(0.08 + v * 0.22).toFixed(3)})`
        ctx.fillRect(i * bw + dpr, h - bh, bw - 2 * dpr, bh)
      }

      // Scale.
      ctx.fillStyle = 'rgba(246,239,216,.35)'
      for (let f = 88; f <= 108; f += 0.5) {
        const major = f % 2 === 0
        ctx.fillRect(fx(f), 6 * dpr, dpr, (major ? 9 : 5) * dpr)
      }
      if (w > 300 * dpr) {
        ctx.font = `${10 * dpr}px "IBM Plex Mono", monospace`
        ctx.textAlign = 'center'
        ctx.fillStyle = 'rgba(246,239,216,.45)'
        for (let f = 88; f <= 108; f += 4) {
          ctx.fillText(String(f), fx(f), 28 * dpr)
        }
      }

      // Stations.
      for (let i = 0; i < n; i++) {
        const f = stationFrequency(i, n)
        const on = Math.abs(f - tune.current) < 0.3
        ctx.fillStyle = on ? '#ffb04a' : 'rgba(255,176,74,.55)'
        ctx.beginPath()
        ctx.arc(fx(f), h - 12 * dpr, (on ? 4 : 2.5) * dpr, 0, Math.PI * 2)
        ctx.fill()
      }

      // Needle.
      const nx = fx(tune.current)
      const grd = ctx.createLinearGradient(nx - 14 * dpr, 0, nx + 14 * dpr, 0)
      grd.addColorStop(0, 'rgba(255,90,70,0)')
      grd.addColorStop(0.5, 'rgba(255,90,70,.28)')
      grd.addColorStop(1, 'rgba(255,90,70,0)')
      ctx.fillStyle = grd
      ctx.fillRect(nx - 14 * dpr, 0, 28 * dpr, h)
      ctx.fillStyle = '#ff5a46'
      ctx.fillRect(nx - dpr, 0, 2 * dpr, h)

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(
    () => () => {
      cancelAnimationFrame(sweepRaf.current)
      setStaticLevel(0, 0)
    },
    []
  )

  const tuneAt = (clientX: number) => {
    const r = wrapRef.current!.getBoundingClientRect()
    const k = clamp((clientX - r.left - 12) / (r.width - 24), 0, 1)
    tune.current = Math.round((FM_MIN + k * (FM_MAX - FM_MIN)) * 10) / 10
    const { index, lock } = nearest(tune.current)
    onPreview(lock > 0.5 ? index : -1)
    if (live.current.isPlaying) {
      setStaticLevel(1 - lock, live.current.volume)
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    cancelAnimationFrame(sweepRaf.current)
    tuneAt(e.clientX)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging.current) {
      tuneAt(e.clientX)
    }
  }

  const endDrag = () => {
    if (!dragging.current) {
      return
    }
    dragging.current = false
    const { index } = nearest(tune.current)
    sweepTo(stationFrequency(index, live.current.trackCount))
    onPreview(null)
    setStaticLevel(0, live.current.volume)
    if (index !== live.current.trackIndex) {
      if (live.current.isPlaying) {
        staticBurst(live.current.volume)
      }
      dispatch({ type: 'SET_TRACK', index })
    }
  }

  const step = (dir: 1 | -1) => {
    if (live.current.isPlaying) {
      staticBurst(live.current.volume)
    }
    dispatch({ type: dir === 1 ? 'NEXT' : 'PREV' })
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      step(1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      step(-1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      dispatch({ type: 'SET_TRACK', index: 0 })
    } else if (e.key === 'End') {
      e.preventDefault()
      dispatch({ type: 'SET_TRACK', index: trackCount - 1 })
    }
  }

  const freq = stationFrequency(trackIndex, trackCount)

  return (
    <div
      ref={wrapRef}
      className={styles.dial}
      role="slider"
      tabIndex={0}
      aria-label="Radio tuner"
      aria-valuemin={1}
      aria-valuemax={trackCount}
      aria-valuenow={trackIndex + 1}
      aria-valuetext={`${freq.toFixed(1)} FM, ${tracklist[trackIndex]?.title ?? ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvasRef} />
    </div>
  )
}
