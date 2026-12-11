/**
 * Synthesised radio static for tuning between stations. The YouTube streams
 * play in a cross-origin iframe, so this sits on top of them rather than
 * mixing into them.
 */

let ctx: AudioContext | null = null
let gain: GainNode | null = null

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    return true
  }
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AC) {
    return false
  }
  ctx = new AC()
  const len = ctx.sampleRate * 2
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) {
    // White noise with the odd crackle.
    data[i] =
      Math.random() < 0.001
        ? Math.random() * 2 - 1
        : (Math.random() * 2 - 1) * 0.5
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1800
  band.Q.value = 0.6
  gain = ctx.createGain()
  gain.gain.value = 0
  source.connect(band)
  band.connect(gain)
  gain.connect(ctx.destination)
  source.start()
  return true
}

/** 0 (silent) to 1 (between stations), scaled by the player volume. */
export function setStaticLevel(level: number, volume: number) {
  // Silence needs no audio context, and creating one unprompted warns.
  if (!ctx && level <= 0) {
    return
  }
  if (!ensure() || !ctx || !gain) {
    return
  }
  const target = Math.max(0, Math.min(1, level)) * volume * 0.18
  gain.gain.setTargetAtTime(target, ctx.currentTime, 0.04)
}

/** A short crackle as the needle lands on a new station. */
export function staticBurst(volume: number) {
  if (!ensure() || !ctx || !gain) {
    return
  }
  const t = ctx.currentTime
  gain.gain.cancelScheduledValues(t)
  gain.gain.setValueAtTime(volume * 0.16, t)
  gain.gain.setTargetAtTime(0, t + 0.25, 0.12)
}
