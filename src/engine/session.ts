import { Outcomes, randomFace } from './outcomes'
import { trajectory, home, type Flick, type Pose } from './motion'
import { AudioFX, buzz, vibrate } from '../input/devices'
import type { Point } from '../input/gestures'
import { ease, clamp } from '../scene/materials'
import { save, type Settings } from '../store/settings'

export type Panel = 'stage' | 'pin' | 'settings'
export type Status = 'closed' | 'opening' | 'tray' | 'held' | 'half' | 'shown' | 'back' | 'closing'
export interface Frame {
  pose: Pose
  open: number
  step: number
  flip: number
  twist: number
}
export function initial(s: Settings): Frame {
  return { pose: home(s), open: 0, step: 0, flip: 0, twist: 0 }
}
export class Session {
  outcomes: Outcomes
  audio = new AudioFX()
  panel: Panel = 'stage'
  status: Status = 'closed'
  frame: Frame
  rolling = false
  moving = false
  result = 5
  info = 'Ready'
  revision = 0
  listeners = new Set<() => void>()
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  snapshot = () => this.revision
  emit = () => {
    this.revision++
    this.listeners.forEach((f) => f())
  }
  paint = () => {}
  private animation = 0
  private unwind = 0
  private before?: Pose
  private settle?: () => void
  private turn = 0
  constructor(
    public settings: Settings,
    readonly practice = false,
  ) {
    this.outcomes = new Outcomes(randomFace, !practice)
    this.outcomes.configure(settings, true)
    this.frame = initial(settings)
  }
  update(s: Settings) {
    this.settings = s
    if (!this.practice) save('settings', s)
    this.outcomes.configure(s)
    this.frame = initial(s)
    this.result = 5
    this.status = 'closed'
    this.emit()
  }
  sound = () => {
    this.settings = { ...this.settings, sound: !this.settings.sound }
    if (!this.practice) save('settings', this.settings)
    this.emit()
  }
  busy = () => this.moving || this.rolling || this.panel !== 'stage'
  opened = () => this.status !== 'closed'
  report = (info: string) => {
    if (this.practice) {
      this.info = info
      this.emit()
    }
  }
  private animate(ms: number, step: (t: number) => void, done: () => void) {
    const start = performance.now()
    let last = start
    const tick = (now: number) => {
      if (this.rolling && (document.hidden || now - last > 1200)) {
        this.suspend()
        return
      }
      last = now
      const t = clamp((now - start) / ms)
      step(t)
      this.paint()
      if (t < 1) this.animation = requestAnimationFrame(tick)
      else {
        this.settle = undefined
        done()
        this.emit()
      }
    }
    this.settle = () => {
      step(1)
      done()
    }
    this.animation = requestAnimationFrame(tick)
    this.emit()
  }
  roll = (flick?: Flick, testFace?: number) => {
    if (this.busy() || this.opened()) return
    const s = this.settings
    const roll =
      this.practice && testFace ? { face: testFace, forced: true } : this.outcomes.begin()
    if (!roll) return
    this.rolling = true
    this.before = this.frame.pose
    const path = trajectory(s, this.before, roll.face, flick)
    let sound = 0
    this.audio.play(s, 0.4)
    this.report(roll.forced ? 'Forced roll' : 'Random roll')
    this.animate(
      path.duration,
      (t) => {
        this.frame.pose = path.sample(t)
        while (sound < path.sounds.length && path.sounds[sound].at <= t) {
          const impact = path.sounds[sound++]
          if (t - impact.at < 0.09) this.audio.play(s, impact.power, impact.wall)
        }
      },
      () => {
        this.rolling = false
        this.before = undefined
        this.result = roll.face
        if (!testFace) this.outcomes.finish(true)
        if (!roll.forced && s.rollBuzz) vibrate(16)
        this.report('Rolled ' + this.result)
      },
    )
  }
  arm = (face: number) => {
    if (this.busy() || this.opened()) return
    this.outcomes.arm(face, this.settings)
    buzz(this.settings, 1)
    this.report('Armed ' + face)
  }
  cancel = () => {
    this.outcomes.clear()
    buzz(this.settings, 2)
    this.report('Cancelled')
  }
  access = () => {
    if (this.busy()) return
    if (this.settings.accessBuzz && this.settings.haptics) vibrate(this.settings.buzz + 25)
    if (this.practice) {
      this.report('Access recognized')
      return
    }
    this.twist(0)
    this.panel = 'pin'
    this.emit()
  }
  enter(pin: string) {
    if (this.panel !== 'pin' || pin !== this.settings.pin) return false
    this.panel = 'settings'
    this.emit()
    return true
  }
  exit() {
    if (this.panel === 'settings') {
      this.frame = initial(this.settings)
      this.status = 'closed'
      this.result = 5
    }
    this.panel = 'stage'
    this.emit()
  }
  twist = (degrees: number) => {
    cancelAnimationFrame(this.unwind)
    if (this.opened() || this.moving) return
    if (degrees !== 0) {
      this.frame.twist = degrees
      this.paint()
      return
    }
    const from = this.frame.twist,
      start = performance.now()
    if (!from) return
    const relax = (time: number) => {
      const t = ease((time - start) / 310)
      this.frame.twist = from * (1 - t)
      this.paint()
      if (t < 1) this.unwind = requestAnimationFrame(relax)
    }
    this.unwind = requestAnimationFrame(relax)
  }
  open = () => {
    if (this.busy() || this.opened()) return
    cancelAnimationFrame(this.unwind)
    const s = this.settings
    this.turn = this.frame.twist
    this.moving = true
    this.status = 'opening'
    this.audio.play(s, 0.45, false, true)
    this.animate(
      (s.reduced ? 550 : 1620) / s.openSpeed,
      (t) => {
        this.frame.open = t
        this.frame.twist = this.turn + (s.direction === 'Clockwise' ? 32 : -32) * ease(t / 0.2)
      },
      () => {
        this.moving = false
        this.status = 'tray'
        this.report('Compartment open')
      },
    )
  }
  private change(target: number, flip: number, status: Status) {
    const f = this.frame,
      from = f.step,
      side = f.flip,
      s = this.settings
    this.moving = true
    this.animate(
      ((s.reduced ? 275 : 655) * Math.max(1, Math.abs(target - from))) / s.speed,
      (t) => {
        f.step = from + (target - from) * t
        f.flip = side + (flip - side) * ease(t)
      },
      () => {
        this.status = status
        this.moving = false
        this.report(status)
      },
    )
  }
  private close() {
    const s = this.settings,
      start = this.frame.twist
    this.status = 'closing'
    this.moving = true
    this.animate(
      (s.reduced ? 550 : 1500) / s.closeSpeed,
      (t) => {
        this.frame.open = 1 - t
        this.frame.twist = start * (1 - ease((t - 0.78) / 0.22))
      },
      () => {
        this.status = 'closed'
        this.moving = false
        this.audio.play(s, 0.36, true, true)
      },
    )
  }
  card = (hit: boolean, swipe?: Point) => {
    if (this.busy() || !this.opened()) return
    const s = this.settings
    const reverse = swipe ? swipe.y > Math.abs(swipe.x) || swipe.x < -Math.abs(swipe.y) : !hit
    if (reverse) {
      switch (this.status) {
        case 'back':
          this.change(3, 0, 'shown')
          break
        case 'shown':
          this.change(2, 0, 'half')
          break
        case 'half':
          this.change(1, 0, 'held')
          break
        case 'held':
          this.change(0, 0, 'tray')
          break
        case 'tray':
          this.close()
      }
      return
    }
    if (!hit) return
    if (this.status === 'tray') {
      if (!swipe) s.mode === 'Automatic' ? this.change(3, 0, 'shown') : this.change(1, 0, 'held')
    } else if (this.frame.step === 3) {
      if (s.flip) this.status === 'back' ? this.change(3, 0, 'shown') : this.change(3, 1, 'back')
    } else if (s.mode !== 'Folded only' && (s.mode === 'Swipe' ? !!swipe : !swipe)) {
      this.status === 'held' ? this.change(2, 0, 'half') : this.change(3, 0, 'shown')
    }
  }
  suspend() {
    cancelAnimationFrame(this.animation)
    cancelAnimationFrame(this.unwind)
    if (this.rolling) {
      if (this.before) this.frame.pose = this.before
      this.rolling = false
      this.before = undefined
      this.outcomes.finish(false)
    } else if (this.moving) this.settle?.()
    else if (!this.opened()) this.frame.twist = 0
    this.settle = undefined
    this.paint()
    this.emit()
  }
  reset = (feedback = true) => {
    cancelAnimationFrame(this.animation)
    cancelAnimationFrame(this.unwind)
    this.settle = undefined
    this.before = undefined
    this.outcomes.finish(false)
    this.outcomes.clear()
    this.rolling = false
    this.moving = false
    this.status = 'closed'
    this.result = 5
    this.frame = initial(this.settings)
    if (feedback) buzz(this.settings, 3)
    this.report('Reset')
    this.paint()
    this.emit()
  }
  destroy() {
    this.suspend()
    this.audio.destroy()
  }
}
