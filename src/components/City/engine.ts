import { Scene, SCENES } from './scenes'

/**
 * A generative pixel city drawn on a low resolution canvas and scaled up with
 * crisp pixels. While you focus, one tower fills with light floor by floor;
 * finishing the session lights it fully, with searchlights and fireworks.
 * Breaks bring the sky towards dawn.
 *
 * The engine is plain TypeScript and owns its own animation loop, so React
 * only tells it what is happening (mode, progress, scene) and never re-renders
 * per frame.
 */

export type CityMode = 'setup' | 'breathe' | 'focus' | 'done' | 'break'

export interface CityProgress {
  /** Towers finished, all time. */
  towers: number
  /** Windows already lit in the tower being worked on. */
  part: number
}

interface CityOptions {
  progress: CityProgress
  scene: number
  onProgress: (progress: CityProgress) => void
  /** Height in CSS pixels of the radio dock, so the street sits above it. */
  dockHeight: () => number
}

type Rgb = [number, number, number]

interface Building {
  x: number
  w: number
  h: number
  top: number
  layer: LayerKey
  feat: number
  feat2: number
  wins: Win[]
  beacon?: boolean
  /** Windows bottom to top, the order a tower fills in. */
  order?: Win[]
}

interface Win {
  x: number
  y: number
  w: number
  h: number
  amb: number
  flick: boolean
  phase: number
  earned: boolean
  t: number
}

type LayerKey = 'far' | 'mid' | 'near'

interface Layer {
  key: LayerKey
  par: number
  bs: Building[]
}

interface Firework {
  x: number
  y: number
  vy: number
  stage: 0 | 1
  c: string
  p: { x: number; y: number; vx: number; vy: number; l: number }[]
}

interface CityData {
  layers: Layer[]
  towers: Building[]
  stars: { x: number; y: number; p: number; s: number }[]
  clouds: { x: number; y: number; w: number; v: number }[]
  lamps: number[]
  drops: { x: number; y: number; v: number; l: number }[]
  sparks: { x: number; y: number; vx: number; vy: number; life: number }[]
  fw: Firework[]
  train: { x: number; next: number }
  plane: { x: number; y: number; next: number }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const AMBER = '#ffb04a'
const FIREWORK_COLOURS = ['#ffb04a', '#ffd28a', '#ff7aa8', '#7ef0ff']

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const hex = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
]
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]
const rgb = (c: Rgb, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/** Seeded random, so the skyline is the same city every visit. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class CityEngine {
  private cv: HTMLCanvasElement
  private cx: CanvasRenderingContext2D
  private opts: CityOptions
  private reduceMotion: MediaQueryList

  private W = 0
  private H = 0
  private GY = 0
  private city!: CityData

  private sceneIndex: number
  private heavyRain = false
  private mode: CityMode = 'setup'
  private progress: CityProgress
  private tw: Building | null = null
  private twIndex: number | null = null
  private base = 0
  private litThisSession = 0

  private dawn = 0
  private dawnTarget = 0
  private flash = 0
  private pulse = 0
  private breathStart = 0
  private musicPlaying = false
  private nextBeat = 0

  private mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  private skyImg: ImageData | null = null
  private skyKey = ''
  private raf = 0
  private last = 0
  private T = 0
  private timers: ReturnType<typeof setTimeout>[] = []

  constructor(canvas: HTMLCanvasElement, opts: CityOptions) {
    this.cv = canvas
    this.cx = canvas.getContext('2d')!
    this.opts = opts
    this.progress = { ...opts.progress }
    this.sceneIndex = clamp(opts.scene, 0, SCENES.length - 1)
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    window.addEventListener('pointermove', this.onPointerMove)
    this.build()
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('pointermove', this.onPointerMove)
    this.timers.forEach(clearTimeout)
  }

  // ---------------------------------------------------------------- inputs

  resize() {
    this.build()
  }

  setScene(index: number) {
    this.sceneIndex = clamp(index, 0, SCENES.length - 1)
    this.skyKey = ''
    this.resetDrops()
  }

  /** Rain sounds on means a proper downpour; off is a light drizzle. */
  setHeavyRain(heavy: boolean) {
    if (heavy === this.heavyRain) {
      return
    }
    this.heavyRain = heavy
    this.resetDrops()
  }

  setMusicPlaying(playing: boolean) {
    this.musicPlaying = playing
  }

  setMode(mode: CityMode) {
    this.mode = mode
    if (mode === 'breathe') {
      this.breathStart = performance.now()
    }
    if (mode !== 'break') {
      this.dawnTarget = 0
    }
  }

  /** Picks the tower to fill for a new focus session. */
  beginTower() {
    const { towers } = this.city
    if (!towers.length) {
      this.tw = null
      return
    }
    const index = this.progress.towers % towers.length
    const tw = towers[index]
    // Every tower already shines: start the cycle again with this one.
    if (tw.order!.every((w) => w.earned)) {
      tw.beacon = false
      tw.wins.forEach((w) => {
        w.earned = false
        w.t = -1
      })
      this.progress.part = 0
    }
    this.tw = tw
    this.twIndex = index
    this.base = tw.order!.filter((w) => w.earned).length
    this.litThisSession = 0
  }

  /** 0 to 1 through the focus session. */
  setFocusProgress(p: number) {
    const tw = this.tw
    if (!tw) {
      return
    }
    const n = tw.order!.length
    const target = this.base + Math.floor((n - this.base) * clamp(p, 0, 1))
    let changed = false
    while (this.progress.part < target && this.earnWindow()) {
      changed = true
    }
    if (changed) {
      this.opts.onProgress({ ...this.progress })
    }
  }

  /** How full the current tower is, 0 to 1. */
  towerFill() {
    const tw = this.tw
    if (!tw) {
      return 0
    }
    return tw.order!.filter((w) => w.earned).length / tw.order!.length
  }

  /** Session stopped early: the tower keeps what was lit. */
  endTowerEarly() {
    const lit = this.litThisSession
    this.tw = null
    this.twIndex = null
    this.litThisSession = 0
    return lit
  }

  completeTower() {
    const tw = this.tw
    this.progress = { towers: this.progress.towers + 1, part: 0 }
    this.opts.onProgress({ ...this.progress })
    if (tw) {
      this.lightTower(tw, false)
      this.celebrate(tw)
    }
    this.flash = this.reduceMotion.matches ? 0.3 : 1
  }

  /** 0 to 1 through the break, which brings the sky towards dawn. */
  setDawn(p: number) {
    this.dawnTarget = clamp(p, 0, 1)
  }

  // ----------------------------------------------------------------- build

  private onPointerMove = (e: PointerEvent) => {
    this.mouse.tx = (e.clientX / window.innerWidth - 0.5) * 60
    this.mouse.ty = (e.clientY / window.innerHeight - 0.5) * 30
  }

  private build() {
    const dockH = this.opts.dockHeight()
    const SC = clamp(
      Math.round(Math.min(window.innerHeight / 220, window.innerWidth / 120)),
      2,
      6
    )
    const W = (this.W = Math.ceil(window.innerWidth / SC))
    const H = (this.H = Math.ceil(window.innerHeight / SC))
    this.cv.width = W
    this.cv.height = H
    const GY = (this.GY = H - Math.ceil((dockH / SC) * 0.55))
    this.skyKey = ''

    const R = rng(7331)
    const specs: {
      key: LayerKey
      hMin: number
      hMax: number
      wMin: number
      wMax: number
      gap: [number, number]
      win: boolean
      par: number
    }[] = [
      {
        key: 'far',
        hMin: 0.3,
        hMax: 0.62,
        wMin: 10,
        wMax: 24,
        gap: [0, 3],
        win: false,
        par: 0.15,
      },
      {
        key: 'mid',
        hMin: 0.2,
        hMax: 0.52,
        wMin: 12,
        wMax: 26,
        gap: [1, 5],
        win: true,
        par: 0.35,
      },
      {
        key: 'near',
        hMin: 0.1,
        hMax: 0.36,
        wMin: 14,
        wMax: 30,
        gap: [2, 8],
        win: true,
        par: 0.7,
      },
    ]

    const layers: Layer[] = []
    for (const sp of specs) {
      const bs: Building[] = []
      let x = -12 - ((R() * 8) | 0)
      while (x < W + 12) {
        const w = sp.wMin + ((R() * (sp.wMax - sp.wMin)) | 0)
        let h = (sp.hMin + R() * (sp.hMax - sp.hMin)) * GY
        // The odd tall tower.
        if (sp.key !== 'far' && R() < 0.12) {
          h *= 1.45
        }
        h = Math.min(h | 0, GY - 24)
        const b: Building = {
          x,
          w,
          h,
          top: GY - h,
          layer: sp.key,
          feat: R(),
          feat2: R(),
          wins: [],
        }
        if (sp.win) {
          const ww = sp.key === 'near' ? 2 : 1
          const gx = ww + 2
          const gy = sp.key === 'near' ? 4 : 3
          const cols = Math.max(1, ((w - 3) / gx) | 0)
          const off = ((w - (cols * gx - 2)) / 2) | 0
          for (let yy = GY - h + 4; yy < GY - 4; yy += gy) {
            for (let c = 0; c < cols; c++) {
              b.wins.push({
                x: x + off + c * gx,
                y: yy,
                w: ww,
                h: 2,
                amb: R() < 0.16 ? 1 + ((R() * 4) | 0) : 0,
                flick: R() < 0.06,
                phase: R() * 100,
                earned: false,
                t: -1,
              })
            }
          }
        }
        bs.push(b)
        x += w + sp.gap[0] + ((R() * (sp.gap[1] - sp.gap[0])) | 0)
      }
      layers.push({ key: sp.key, par: sp.par, bs })
    }

    // Towers you fill: tall, wide buildings in front, kept clear of the
    // centre where the clock sits when possible.
    const fits = (b: Building) =>
      b.wins.length >= 12 && b.x > 2 && b.x + b.w < W - 2
    let cand = layers[2].bs.filter((b) => fits(b) && b.w >= 15)
    if (cand.length < 4) {
      cand = cand.concat(layers[1].bs.filter(fits))
    }
    const score = (b: Building) =>
      b.h *
      (b.layer === 'near' ? 1.5 : 1) *
      Math.min(1, b.w / 20) *
      (Math.abs((b.x + b.w / 2) / W - 0.5) < 0.16 ? 0.55 : 1)
    const towers = cand.sort((a, b) => score(b) - score(a)).slice(0, 12)
    towers.forEach((b) => {
      b.order = b.wins.slice().sort((p, q) => q.y - p.y || p.x - q.x)
    })

    const lamps: number[] = []
    for (let lx = 6 + ((R() * 10) | 0); lx < W; lx += 34 + ((R() * 20) | 0)) {
      lamps.push(lx)
    }

    this.city = {
      layers,
      towers,
      stars: Array.from({ length: Math.round((W * H) / 90) }, () => ({
        x: (R() * W) | 0,
        y: (R() * GY * 0.7) | 0,
        p: R() * 6.28,
        s: R(),
      })),
      clouds: Array.from({ length: 4 }, () => ({
        x: R() * W,
        y: 8 + R() * GY * 0.35,
        w: (24 + R() * 40) | 0,
        v: 0.6 + R() * 0.8,
      })),
      lamps,
      drops: [],
      sparks: [],
      fw: [],
      train: { x: -200, next: 4 },
      plane: { x: -50, y: 10, next: 2 },
    }

    // Re-apply what has been earned so far.
    const { towers: done, part } = this.progress
    if (towers.length) {
      const cur = done % towers.length
      towers.forEach((tw, i) => {
        if (i !== cur && i < done) {
          this.lightTower(tw, true)
        }
      })
      const curTower = towers[cur]
      curTower.order!.slice(0, part).forEach((w) => {
        w.earned = true
        w.t = 99
      })
      // Keep the same tower in play after a resize.
      if (this.twIndex !== null && towers[this.twIndex]) {
        this.tw = towers[this.twIndex]
        this.base = Math.max(0, part - this.litThisSession)
      } else {
        this.tw = null
        this.twIndex = null
      }
    }
    this.resetDrops()
  }

  private resetDrops() {
    const sc = SCENES[this.sceneIndex]
    const per = sc.weather === 'snow' ? 110 : 150
    const density = this.heavyRain || sc.weather === 'snow' ? 1 : 0.35
    const n = Math.round(((this.W * this.H) / per) * density)
    this.city.drops = Array.from({ length: n }, () => ({
      x: Math.random() * this.W,
      y: Math.random() * this.H,
      v: 0.6 + Math.random() * 0.6,
      l: (2 + Math.random() * 3) | 0,
    }))
  }

  private lightTower(b: Building, instant: boolean) {
    b.beacon = true
    b.wins.forEach((w) => {
      if (!w.earned) {
        w.earned = true
        w.t = instant ? 99 : -((this.GY - w.y) * 0.008 + Math.random() * 0.1)
      }
    })
  }

  private earnWindow() {
    const w = this.tw?.order!.find((win) => !win.earned)
    if (!w) {
      return false
    }
    w.earned = true
    w.t = 0
    this.litThisSession++
    this.progress.part++
    if (!this.reduceMotion.matches) {
      for (let i = 0; i < 3; i++) {
        this.city.sparks.push({
          x: w.x + w.w / 2,
          y: w.y,
          vx: (Math.random() - 0.5) * 14,
          vy: -14 - Math.random() * 16,
          life: 1,
        })
      }
    }
    return true
  }

  private celebrate(tw: Building) {
    if (this.reduceMotion.matches) {
      return
    }
    for (let i = 0; i < 5; i++) {
      this.timers.push(
        setTimeout(
          () => {
            const x = clamp(
              tw.x + tw.w / 2 + (Math.random() - 0.5) * this.W * 0.35,
              10,
              this.W - 10
            )
            this.city.fw.push({
              x,
              y: this.GY - 2,
              vy: -(70 + Math.random() * 30) * Math.sqrt(this.H / 220),
              stage: 0,
              c: FIREWORK_COLOURS[i % FIREWORK_COLOURS.length],
              p: [],
            })
          },
          150 + i * 420
        )
      )
    }
  }

  // ---------------------------------------------------------------- render

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.T += dt
    // A soft beat while music plays, so the city breathes with it.
    if (
      this.musicPlaying &&
      !this.reduceMotion.matches &&
      now > this.nextBeat
    ) {
      this.pulse = 1
      this.nextBeat = now + 60000 / 74
    }
    this.render(dt, now)
    this.raf = requestAnimationFrame(this.frame)
  }

  private sky(sc: Scene) {
    const { W, GY } = this
    const d = this.dawn
    const f = this.flash
    const key = `${this.sceneIndex}|${d.toFixed(3)}|${f.toFixed(2)}|${W}x${GY}`
    if (key === this.skyKey && this.skyImg) {
      return this.skyImg
    }
    this.skyKey = key
    const a = sc.sky.map(hex)
    const b = sc.dawn.map(hex)
    const c = [mix(a[0], b[0], d), mix(a[1], b[1], d), mix(a[2], b[2], d)]
    if (f > 0) {
      const amber: Rgb = [255, 176, 74]
      c[2] = mix(c[2], amber, f * 0.6)
      c[1] = mix(c[1], amber, f * 0.25)
    }
    const img = this.cx.createImageData(W, GY)
    const px = img.data
    const steps = 40
    const size = 255 / steps
    for (let y = 0; y < GY; y++) {
      const t = y / (GY - 1)
      const lo = t < 0.55 ? c[0] : c[1]
      const hi = t < 0.55 ? c[1] : c[2]
      const tt = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45
      for (let x = 0; x < W; x++) {
        const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16
        const i = (y * W + x) * 4
        for (let k = 0; k < 3; k++) {
          const n = (lo[k] + (hi[k] - lo[k]) * tt) / size
          const base = Math.floor(n)
          px[i + k] = (n - base > th ? base + 1 : base) * size
        }
        px[i + 3] = 255
      }
    }
    this.skyImg = img
    return img
  }

  private disc(x: number, y: number, r: number, col: string) {
    const { cx } = this
    cx.fillStyle = col
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy))
      cx.fillRect(x - w, y + dy, w * 2 + 1, 1)
    }
  }

  private render(dt: number, now: number) {
    const { cx, W, H, GY, city, mouse, T } = this
    const sc = SCENES[this.sceneIndex]
    const still = this.reduceMotion.matches
    const snow = sc.weather === 'snow'
    const lit = sc.lit

    mouse.x = lerp(mouse.x, mouse.tx, 0.05)
    mouse.y = lerp(mouse.y, mouse.ty, 0.05)
    this.dawn = lerp(this.dawn, this.dawnTarget, dt * 0.6)
    this.flash = Math.max(0, this.flash - dt * 0.5)
    this.pulse = Math.max(0, this.pulse - dt * 3)

    cx.putImageData(this.sky(sc), 0, 0)
    cx.fillStyle = sc.ground
    cx.fillRect(0, GY, W, H - GY)

    // Stars fade as dawn comes.
    const starA = (1 - this.dawn) * 0.9
    for (const s of city.stars) {
      const tw = still ? 0.7 : 0.55 + 0.45 * Math.sin(T * (0.8 + s.s * 2) + s.p)
      cx.fillStyle = `rgba(255,248,230,${(starA * tw * (s.s > 0.85 ? 1 : 0.55)).toFixed(3)})`
      cx.fillRect(s.x - ((mouse.x * 0.05) | 0), s.y, 1, 1)
    }

    // The moon swells and shrinks with your breath.
    let mr = Math.max(4, Math.round(H * 0.035))
    if (this.mode === 'breathe') {
      const ph = (((now - this.breathStart) / 1000) % 10) / 5
      const e = ph < 1 ? ease(ph) : 1 - ease(ph - 1)
      mr = Math.round(mr * (1 + 1.1 * e))
    }
    const mx = Math.round(W * 0.82 - mouse.x * 0.08)
    const my = Math.round(GY * 0.2 - this.dawn * GY * 0.08)
    for (let k = 4; k >= 1; k--) {
      cx.globalAlpha = 0.05 + this.pulse * 0.02
      this.disc(mx, my, mr + k * 3, sc.moon)
    }
    cx.globalAlpha = 1
    this.disc(mx, my, mr, sc.moon)
    cx.fillStyle = 'rgba(0,0,0,.08)'
    cx.fillRect(
      mx - Math.round(mr * 0.4),
      my - Math.round(mr * 0.2),
      Math.max(1, (mr * 0.35) | 0),
      Math.max(1, (mr * 0.3) | 0)
    )
    cx.fillRect(
      mx + Math.round(mr * 0.2),
      my + Math.round(mr * 0.3),
      Math.max(1, (mr * 0.25) | 0),
      Math.max(1, (mr * 0.2) | 0)
    )

    // Clouds.
    for (const c of city.clouds) {
      if (!still) {
        c.x += c.v * dt * (this.heavyRain ? 2.2 : 1)
      }
      if (c.x > W + 60) {
        c.x = -c.w - 10
      }
      const x = c.x | 0
      const y = c.y | 0
      cx.fillStyle = rgb(hex(sc.cloud), 0.55)
      cx.fillRect(x, y, c.w, 3)
      cx.fillRect(x + 4, y - 2, c.w - 12, 2)
      cx.fillRect(x + 10, y - 4, (c.w * 0.4) | 0, 2)
      cx.fillStyle = rgb(hex(sc.moon), 0.12)
      cx.fillRect(x + 4, y - 2, c.w - 12, 1)
    }

    // A plane blinking across now and then.
    const pl = city.plane
    if (!still) {
      pl.next -= dt
      if (pl.next < 0 && pl.x < -20) {
        pl.x = W + 10
        pl.y = 6 + Math.random() * GY * 0.2
        pl.next = 25 + Math.random() * 20
      }
    }
    if (pl.x > -20) {
      pl.x -= dt * 9
      cx.fillStyle = 'rgba(255,255,255,.6)'
      cx.fillRect(pl.x | 0, pl.y | 0, 1, 1)
      if ((T * 2) % 2 < 1) {
        cx.fillStyle = '#ff4d5e'
        cx.fillRect((pl.x | 0) + 2, pl.y | 0, 1, 1)
      }
    }

    // Buildings, back to front.
    const col: Record<LayerKey, string> = {
      far: sc.far,
      mid: sc.mid,
      near: sc.near,
    }
    const edge = hex(sc.edge)
    for (const L of city.layers) {
      const ox = Math.round(-mouse.x * L.par * 0.12)
      for (const b of L.bs) {
        const x = b.x + ox
        if (x > W || x + b.w < 0) {
          continue
        }
        cx.fillStyle = col[L.key]
        cx.fillRect(x, b.top, b.w, b.h)
        // Moonlit edge.
        cx.fillStyle = rgb(edge, L.key === 'far' ? 0.25 : 0.5)
        cx.fillRect(x + b.w - 1, b.top, 1, b.h)

        if (L.key !== 'far') {
          this.drawRoof(b, x, col[L.key], still)
        } else {
          cx.fillStyle = rgb(hex(lit[0]), 0.18)
          for (let yy = b.top + 3; yy < GY - 3; yy += 5) {
            for (let xx = x + 2; xx < x + b.w - 2; xx += 4) {
              if ((xx * 7 + yy * 13 + b.x) % 11 === 0) {
                cx.fillRect(xx, yy, 1, 1)
              }
            }
          }
        }

        for (const w of b.wins) {
          this.drawWindow(w, w.x + ox, sc, dt, still)
        }
      }

      // Marker on the tower you're filling, searchlights once it's done.
      const tw = this.tw
      if (
        tw &&
        tw.layer === L.key &&
        (this.mode === 'focus' || this.mode === 'done')
      ) {
        const x = tw.x + ox + ((tw.w / 2) | 0)
        if (this.mode === 'focus') {
          const a = still ? 0.8 : 0.45 + 0.45 * Math.sin(T * 3)
          cx.fillStyle = `rgba(255,176,74,${a.toFixed(2)})`
          cx.fillRect(x, tw.top - 3, 1, 2)
          cx.fillStyle = `rgba(255,176,74,${(a * 0.25).toFixed(2)})`
          cx.fillRect(x - 1, tw.top - 4, 3, 4)
        } else {
          this.beams(x, tw.top, still)
        }
      }

      if (L.key === 'mid') {
        this.drawTrain(dt, sc, still)
      }
    }

    // Street, lamps and wet reflections.
    const raining = !snow
    cx.fillStyle = snow ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.03)'
    cx.fillRect(0, GY, W, 1)
    for (const lx of city.lamps) {
      const x = lx - Math.round(mouse.x * 0.09)
      cx.fillStyle = sc.near
      cx.fillRect(x, GY - 10, 1, 10)
      cx.fillRect(x, GY - 10, 3, 1)
      cx.fillStyle = '#ffd59a'
      cx.fillRect(x + 2, GY - 9, 1, 1)
      cx.fillStyle = 'rgba(255,200,120,.07)'
      for (let k = 1; k < 9; k++) {
        cx.fillRect(x + 2 - (k >> 1), GY - 9 + k, k + 1, 1)
      }
      if (raining) {
        cx.fillStyle = 'rgba(255,200,120,.18)'
        cx.fillRect(x + 1, GY + 2, 3, 1)
        cx.fillRect(x + 2, GY + 4 + ((T * 3) % 2 < 1 ? 0 : 1), 1, 2)
      }
    }
    if (raining) {
      const near = city.layers[2]
      const ox = Math.round(-mouse.x * near.par * 0.12)
      for (const b of near.bs) {
        for (const w of b.wins) {
          if (!(w.earned && w.t >= 0) && !w.amb) {
            continue
          }
          if ((w.x + w.y) % 3) {
            continue
          }
          const x =
            w.x + ox + (still ? 0 : Math.round(Math.sin(T * 2 + w.y) * 0.6))
          const yy = GY + 2 + (((GY - w.y) * 0.12) | 0)
          if (yy >= H) {
            continue
          }
          cx.fillStyle = w.earned
            ? 'rgba(255,176,74,.22)'
            : rgb(hex(lit[w.amb - 1]), 0.14)
          cx.fillRect(x, yy, w.w, 1)
        }
      }
    }

    // Weather.
    cx.fillStyle = snow ? 'rgba(255,255,255,.8)' : 'rgba(170,190,255,.28)'
    const n = still ? (city.drops.length / 3) | 0 : city.drops.length
    for (let i = 0; i < n; i++) {
      const d = city.drops[i]
      if (!still) {
        if (snow) {
          d.y += d.v * dt * 14
          d.x += Math.sin(T + d.l * 3 + i) * dt * 4 - dt * 2
        } else {
          d.y += d.v * dt * 150
          d.x -= d.v * dt * 32
        }
        if (d.y > H) {
          d.y = -4
          d.x = Math.random() * (W + 40)
        }
        if (d.x < -5) {
          d.x += W + 10
        }
      }
      cx.fillRect(d.x | 0, d.y | 0, 1, snow ? 1 : d.l)
    }
    if (raining && this.heavyRain && !still) {
      cx.fillStyle = 'rgba(200,215,255,.35)'
      for (let k = 0; k < 3; k++) {
        cx.fillRect(
          (Math.random() * W) | 0,
          GY + 1 + ((Math.random() * (H - GY - 1)) | 0),
          1,
          1
        )
      }
    }

    // Sparks from windows as they light.
    for (let i = city.sparks.length - 1; i >= 0; i--) {
      const s = city.sparks[i]
      s.life -= dt * 1.2
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.vy += 18 * dt
      if (s.life <= 0) {
        city.sparks.splice(i, 1)
        continue
      }
      cx.fillStyle = `rgba(255,190,100,${s.life.toFixed(2)})`
      cx.fillRect(s.x | 0, s.y | 0, 1, 1)
    }

    // Fireworks.
    for (let i = city.fw.length - 1; i >= 0; i--) {
      const f = city.fw[i]
      if (f.stage === 0) {
        f.y += f.vy * dt
        f.vy += 22 * dt
        cx.fillStyle = '#ffe1a8'
        cx.fillRect(f.x | 0, f.y | 0, 1, 2)
        if (f.vy > -6) {
          f.stage = 1
          f.p = Array.from({ length: 28 }, (_, k) => {
            const a = (k / 28) * 6.283
            const sp = 18 + Math.random() * 16
            return {
              x: f.x,
              y: f.y,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              l: 1,
            }
          })
        }
      } else {
        let alive = 0
        const c = hex(f.c)
        for (const p of f.p) {
          p.l -= dt * 0.7
          if (p.l <= 0) {
            continue
          }
          alive++
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.vy += 14 * dt
          p.vx *= 0.985
          cx.fillStyle = rgb(c, p.l)
          cx.fillRect(p.x | 0, p.y | 0, 1, 1)
        }
        if (!alive) {
          city.fw.splice(i, 1)
        }
      }
    }
  }

  private drawRoof(b: Building, x: number, fill: string, still: boolean) {
    const { cx, T } = this
    if (b.feat < 0.3) {
      // Water tank.
      cx.fillStyle = fill
      cx.fillRect(x + 3, b.top - 4, 5, 3)
      cx.fillRect(x + 3, b.top - 1, 1, 1)
      cx.fillRect(x + 7, b.top - 1, 1, 1)
    } else if (b.feat < 0.55) {
      // Antenna, amber once the tower is yours.
      const ax = x + ((b.w / 2) | 0)
      cx.fillStyle = fill
      cx.fillRect(ax, b.top - 8, 1, 8)
      const on = b.beacon
        ? Math.sin(T * 3) > 0 || still
        : (T + b.feat2 * 3) % 2.4 < 0.5
      if (on) {
        cx.fillStyle = b.beacon ? AMBER : '#ff4d5e'
        cx.fillRect(ax, b.top - 9, 1, 1)
        if (b.beacon) {
          cx.fillStyle = 'rgba(255,176,74,.25)'
          cx.fillRect(ax - 1, b.top - 10, 3, 3)
        }
      }
    } else if (b.feat < 0.7) {
      cx.fillStyle = fill
      cx.fillRect(x + 2, b.top - 2, b.w - 4, 2)
    }
    if (b.beacon && b.feat >= 0.55) {
      // A crown of light for finished towers without an antenna.
      cx.fillStyle = `rgba(255,176,74,${(0.35 + this.pulse * 0.3).toFixed(2)})`
      cx.fillRect(x, b.top, b.w, 1)
    }
  }

  private drawWindow(
    w: Win,
    wx: number,
    sc: Scene,
    dt: number,
    still: boolean
  ) {
    const { cx, T } = this
    if (w.earned) {
      if (w.t < 99) {
        w.t += dt
      }
      if (w.t < 0) {
        cx.fillStyle = sc.off
        cx.fillRect(wx, w.y, w.w, w.h)
        return
      }
      // Flicker on, like a fluorescent tube.
      if (
        w.t < 0.7 &&
        !still &&
        ![1, 0, 1, 1, 0, 1, 1, 1][((w.t * 11) | 0) % 8]
      ) {
        cx.fillStyle = sc.off
        cx.fillRect(wx, w.y, w.w, w.h)
        return
      }
      const glow = w.t < 1.2 ? 1 - w.t / 1.2 : 0
      cx.fillStyle = `rgba(255,170,60,${(0.07 + glow * 0.2).toFixed(3)})`
      cx.fillRect(wx - 2, w.y - 2, w.w + 4, w.h + 4)
      cx.fillStyle = `rgba(255,176,74,${(0.22 + glow * 0.35 + this.pulse * 0.08).toFixed(3)})`
      cx.fillRect(wx - 1, w.y - 1, w.w + 2, w.h + 2)
      cx.fillStyle = '#ffbb55'
      cx.fillRect(wx, w.y, w.w, w.h)
      if (glow > 0.2) {
        cx.fillStyle = `rgba(255,236,190,${glow.toFixed(2)})`
        cx.fillRect(wx, w.y, w.w, 1)
      }
    } else if (w.amb) {
      let a = 0.62
      if (w.flick && !still) {
        a =
          0.45 +
          0.25 *
            Math.sin(T * 9 + w.phase) *
            (Math.sin(T * 0.7 + w.phase) > 0.6 ? 1 : 0)
      }
      cx.fillStyle = rgb(
        hex(sc.lit[w.amb - 1]),
        clamp(a, 0, 1) * (1 - this.dawn * 0.4)
      )
      cx.fillRect(wx, w.y, w.w, w.h)
    } else {
      cx.fillStyle = sc.off
      cx.fillRect(wx, w.y, w.w, w.h)
    }
  }

  private drawTrain(dt: number, sc: Scene, still: boolean) {
    const { cx, W, GY, city, mouse } = this
    const tr = city.train
    const y = GY - Math.round(GY * 0.13)
    // Viaduct.
    cx.fillStyle = sc.mid
    cx.fillRect(0, y + 5, W, 2)
    for (let x = (-(mouse.x * 0.06) | 0) % 24; x < W; x += 24) {
      cx.fillRect(x, y + 7, 2, GY - y - 7)
    }
    if (!still) {
      tr.next -= dt
      if (tr.next < 0 && tr.x < -200) {
        tr.x = W + 4
        tr.next = 38 + Math.random() * 20
      }
      if (tr.x > -90) {
        tr.x -= dt * 34
      }
    }
    if (tr.x > -90 && tr.x < W + 4) {
      const x = tr.x | 0
      for (let c = 0; c < 4; c++) {
        const cx0 = x + c * 21
        cx.fillStyle = '#1e1a36'
        cx.fillRect(cx0, y, 20, 5)
        cx.fillStyle = '#ffe2a8'
        for (let k = 2; k < 18; k += 3) {
          cx.fillRect(cx0 + k, y + 1, 2, 2)
        }
      }
      cx.fillStyle = '#fff3d0'
      cx.fillRect(x - 1, y + 3, 1, 1)
      cx.fillStyle = 'rgba(255,226,168,.06)'
      cx.fillRect(x, y - 3, 84, 11)
    }
  }

  private beams(x: number, y: number, still: boolean) {
    const { cx, T } = this
    cx.save()
    cx.globalCompositeOperation = 'lighter'
    for (let k = 0; k < 2; k++) {
      const a =
        -Math.PI / 2 +
        (still ? (k ? 0.35 : -0.35) : Math.sin(T * 0.7 + k * 2.4) * 0.55)
      const len = y + 20
      const spread = 0.07
      cx.beginPath()
      cx.moveTo(x, y)
      cx.lineTo(x + Math.cos(a - spread) * len, y + Math.sin(a - spread) * len)
      cx.lineTo(x + Math.cos(a + spread) * len, y + Math.sin(a + spread) * len)
      cx.closePath()
      cx.fillStyle = 'rgba(255,190,110,.16)'
      cx.fill()
    }
    cx.restore()
  }
}
