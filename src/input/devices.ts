import type { Settings } from '../store/settings'

export class ShakeDetector {
  private peaks: number[] = []
  private lastPeak = -Infinity
  private wasHigh = false
  private prior = [0, 0, 0]
  private lastMotion = -Infinity
  private lastRoll = -Infinity
  private latched = false
  private gravity?: number[]
  sample(xyz: number[], gravity: boolean, time: number, s: Settings, blocked: boolean) {
    if (!xyz.every(Number.isFinite)) return { magnitude: 0, fire: false }
    if (gravity) this.gravity ??= xyz.slice()
    const filtered = gravity
      ? xyz.map((v, i) => {
          const axis = this.gravity!
          axis[i] += 0.16 * (v - axis[i])
          return v - axis[i]
        })
      : xyz
    const magnitude = Math.hypot(...filtered)
    if (time - this.lastMotion > Math.max(420, s.window)) this.latched = false
    const high = magnitude >= s.sensitivity
    const reversal = filtered.reduce((d, n, i) => d + n * this.prior[i], 0) < 0
    const peak = high && (!this.wasHigh || reversal)
    if (high) {
      this.lastMotion = time
      this.prior = filtered
      this.wasHigh = true
    } else if (magnitude < s.sensitivity * 0.68) this.wasHigh = false
    if (blocked) {
      this.peaks = []
      if (magnitude >= s.sensitivity) this.latched = true
    }
    if (this.latched || blocked || time - this.lastRoll < s.cooldown)
      return { magnitude, fire: false }
    this.peaks = this.peaks.filter((t) => time - t <= s.window)
    if (peak && time - this.lastPeak >= 75) {
      this.peaks.push(time)
      this.lastPeak = time
    }
    const fire = this.peaks.length >= 3
    if (fire) {
      this.latched = true
      this.lastRoll = time
      this.peaks = []
    }
    return { magnitude, fire }
  }
}

type Motion = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }
export async function motionPermission() {
  const motion = window.DeviceMotionEvent as Motion | undefined
  if (!motion) return 'Unavailable'
  try {
    return motion.requestPermission
      ? (await motion.requestPermission()) === 'granted'
        ? 'Enabled'
        : 'Denied'
      : 'Enabled'
  } catch {
    return 'Denied'
  }
}
export const vibrate = (pattern: number | number[]) => {
  try {
    return navigator.vibrate?.(pattern) || false
  } catch {
    return false
  }
}
export function buzz(s: Settings, count: number) {
  if (s.haptics) vibrate(Array.from({ length: count * 2 - 1 }, (_, i) => (i % 2 ? 58 : s.buzz)))
}

export class AudioFX {
  private context?: AudioContext
  unlock() {
    try {
      this.context ??= new AudioContext()
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch {
      /* Audio is optional. */
    }
  }
  play(s: Settings, power: number, wall = false, mechanical = false) {
    const c = this.context
    if (
      !c ||
      !s.sound ||
      !s.volume ||
      c.state !== 'running' ||
      !(mechanical ? s.mechanical : s.impacts)
    )
      return
    const t = c.currentTime,
      volume = (s.volume / 100) * power
    const pitch = (0.89 + Math.random() * 0.24) * (mechanical ? 0.63 : wall ? 1.34 : 1)
    for (const [freq, amp, life] of [
      [276, 0.39, 0.064],
      [958, 0.3, 0.037],
      [1830, 0.24, 0.032],
      [3470, 0.16, 0.023],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain()
      o.frequency.setValueAtTime(freq * pitch, t)
      o.frequency.exponentialRampToValueAtTime(freq * pitch * 0.84, t + life)
      g.gain.setValueAtTime(amp * volume, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + life)
      o.connect(g).connect(c.destination)
      o.start()
      o.stop(t + life)
    }
    const b = c.createBuffer(1, Math.floor(c.sampleRate * 0.044), c.sampleRate)
    const data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / data.length) * 7) * 0.55 * volume
    const src = c.createBufferSource()
    src.buffer = b
    src.connect(c.destination)
    src.start()
  }
  destroy() {
    void this.context?.close().catch(() => {})
  }
}

export function wakeLock() {
  let lock: WakeLockSentinel | undefined,
    done = false
  async function acquire() {
    if (done || document.hidden || !navigator.wakeLock || (lock && !lock.released)) return
    try {
      lock = await navigator.wakeLock.request('screen')
      if (done) await lock.release()
    } catch {
      /* Unsupported or low battery */
    }
  }
  void acquire()
  document.addEventListener('visibilitychange', acquire)
  return () => {
    done = true
    document.removeEventListener('visibilitychange', acquire)
    void lock?.release().catch(() => {})
  }
}
