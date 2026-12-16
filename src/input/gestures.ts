import type { Settings } from '../store/settings'
import type { Flick } from '../engine/motion'
export interface Point {
  x: number
  y: number
}
export type Control = 'sound' | 'roll' | null
export interface Actions {
  settings: Settings
  inside: (p: Point) => boolean
  cardHit: (p: Point) => boolean
  busy: () => boolean
  opened: () => boolean
  access: () => void
  reset: () => void
  cancel: () => void
  arm: (face: number) => void
  twist: (degrees: number) => void
  open: () => void
  roll: (flick?: Flick) => void
  sound: () => void
  card: (hit: boolean, swipe?: Point) => void
  report?: (message: string) => void
}
type Finger = {
  start: Point
  now: Point
  inside: boolean
  zone: number
  control: Control
  top: boolean
  bottom: boolean
}
type Mode = 'idle' | 'one' | 'access' | 'cancel' | 'rotate' | 'reset' | 'blocked' | 'used'
export function region(p: Point, w: number, h: number) {
  return Math.min(2, Math.max(0, Math.floor((p.y * 3) / h))) * 2 + (p.x < w / 2 ? 1 : 2)
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
export const wrap = (degrees: number) => ((degrees + 540) % 360) - 180
export class Gestures {
  private fingers = new Map<number, Finger>()
  private mode: Mode = 'idle'
  private since = 0
  private timer?: ReturnType<typeof setTimeout>
  private expiry?: ReturnType<typeof setTimeout>
  private startSpan = 0
  private lastAngle = 0
  private total = 0
  private moved = false
  private taps: number[] = []
  private deadline = 0
  constructor(private a: Actions) {}
  get occupied() {
    return !!this.fingers.size || !!this.deadline || !!this.taps.length
  }
  private resetAccess() {
    this.taps = []
    this.deadline = 0
    clearTimeout(this.expiry)
  }
  private transition(next: Mode) {
    clearTimeout(this.timer)
    if (this.mode === 'rotate' && next !== 'used') this.a.twist(0)
    this.mode = next
  }
  private hold(ms: number, action: () => void) {
    this.timer = setTimeout(() => {
      this.transition('used')
      action()
    }, ms)
  }
  clear() {
    this.transition('idle')
    this.fingers.clear()
    this.resetAccess()
  }
  down(id: number, p: Point, w: number, h: number, control: Control = null) {
    const a = this.a,
      s = a.settings,
      now = performance.now()
    if (this.fingers.has(id)) return
    const center = Math.abs(p.x / w - 0.5) < 0.18
    const top = center && p.y < Math.min(95, h * 0.12)
    const bottom = center && p.y > h - Math.min(105, h * 0.145)
    const f = { start: p, now: p, inside: a.inside(p), zone: region(p, w, h), control, top, bottom }
    this.fingers.set(id, f)
    const all = Array.from(this.fingers.values())
    const count = all.length
    this.since = now
    const prior = this.mode
    this.transition('blocked')
    if (count === 1) {
      this.moved = false
      if (bottom && this.deadline && now <= this.deadline) {
        this.resetAccess()
        this.transition('access')
        this.hold(s.accessTime, () => a.access())
        return
      }
      if (!top || this.deadline) this.resetAccess()
      if (a.busy() && control !== 'sound') return
      this.transition('one')
      if (!control && s.force && !a.opened() && !a.busy()) {
        this.hold(s.hold, () => {
          this.resetAccess()
          a.arm(+s.mapping[f.zone - 1])
        })
      }
      return
    }
    this.resetAccess()
    if (count === 3 && s.quick && all.every((t) => t.inside)) {
      this.transition('reset')
      this.hold(s.resetTime, () => a.reset())
      return
    }
    if (
      count !== 2 ||
      prior !== 'one' ||
      a.busy() ||
      a.opened() ||
      all.some((t) => t.control) ||
      this.moved
    )
      return
    const [one, two] = all
    if (s.cancel && one.zone + two.zone === 7 && Math.min(one.zone, two.zone) === 1) {
      this.transition('cancel')
      this.hold(s.cancelTime, () => a.cancel())
      return
    }
    this.startSpan = distance(one.now, two.now)
    if (!s.reveal || !one.inside || !two.inside || this.startSpan < s.spacing) return
    this.lastAngle = angle(one.now, two.now)
    this.total = 0
    this.transition('rotate')
    this.timer = setTimeout(() => this.transition('blocked'), s.maxTurn)
  }
  move(id: number, p: Point) {
    const a = this.a,
      s = a.settings,
      t = this.fingers.get(id)
    if (!t) return
    t.now = p
    if (this.mode === 'rotate') {
      const [a1, a2] = Array.from(this.fingers.values())
      const span = distance(a1.now, a2.now)
      if (span < s.spacing || Math.abs(span / this.startSpan - 1) > s.spread / 100) {
        this.transition('blocked')
        return
      }
      const next = angle(a1.now, a2.now)
      this.total += wrap(next - this.lastAngle)
      this.lastAngle = next
      a.report?.('Rotation ' + Math.round(this.total) + '°')
      a.twist(Math.abs(this.total) > 6 ? this.total : 0)
      const d = this.total * (s.direction === 'Clockwise' ? 1 : -1)
      const age = performance.now() - this.since
      if (d >= s.degrees && age >= s.minTurn && age <= s.maxTurn) {
        this.transition('used')
        a.open()
      }
      return
    }
    if (distance(p, t.start) > s.tolerance) {
      this.moved = true
      if (this.mode === 'one') {
        clearTimeout(this.timer)
        this.resetAccess()
      } else if (this.mode !== 'used') this.transition('blocked')
    }
  }
  up(id: number, p: Point) {
    const t = this.fingers.get(id)
    if (!t) return
    if (distance(t.now, p) > 0) this.move(id, p)
    this.fingers.delete(id)
    const state = this.mode
    this.transition(this.fingers.size ? 'blocked' : 'idle')
    if (state !== 'one') return
    const a = this.a,
      s = a.settings
    const now = performance.now(),
      dt = now - this.since
    if (this.moved) {
      const length = distance(p, t.start)
      if (t.control || dt > 850 || length < 38 || a.busy()) return
      const swipe = { x: p.x - t.start.x, y: p.y - t.start.y }
      if (a.opened()) a.card(a.cardHit(t.start), swipe)
      else if (s.swipe && t.inside)
        a.roll({ x: swipe.x, z: swipe.y, speed: length / Math.max(1, dt) })
      return
    }
    if (dt >= Math.min(s.hold, 550)) return
    if (t.top && !t.control) {
      this.taps = this.taps.filter((stamp) => now - stamp <= s.tapTime)
      this.taps.push(now)
      clearTimeout(this.expiry)
      if (this.taps.length === s.tapCount) {
        this.deadline = now + 5000
        this.expiry = setTimeout(() => this.resetAccess(), 5000)
      } else this.expiry = setTimeout(() => this.resetAccess(), s.tapTime)
      return
    }
    if (t.control === 'sound') {
      a.sound()
      return
    }
    if (a.busy()) return
    if (a.opened()) {
      a.card(a.cardHit(t.start))
      return
    }
    if (t.control === 'roll' ? s.button : t.inside && s.tap) a.roll()
  }
}
export function bindGestures(element: HTMLElement, g: Gestures, activate: () => void) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  const local = (e: PointerEvent) => {
    const rect = element.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  element.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      activate()
      element.setPointerCapture(e.pointerId)
      const button = (e.target as Element).closest<HTMLElement>('[data-control]')
      g.down(
        e.pointerId,
        local(e),
        element.clientWidth,
        element.clientHeight,
        (button?.dataset.control as Control) || null,
      )
    },
    options,
  )
  element.addEventListener('pointermove', (e) => g.move(e.pointerId, local(e)), options)
  element.addEventListener('pointerup', (e) => g.up(e.pointerId, local(e)), options)
  element.addEventListener('pointercancel', () => g.clear(), options)
  element.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.buttons) g.clear()
    },
    options,
  )
  element.addEventListener('contextmenu', (e) => e.preventDefault(), options)
  return () => {
    controller.abort()
    g.clear()
  }
}
