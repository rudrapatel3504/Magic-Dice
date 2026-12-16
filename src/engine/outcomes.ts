import { read, save, type Settings } from '../store/settings'

export function randomFace(draw = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const limit = 2 ** 32 - (2 ** 32 % 6)
  let n: number
  do {
    n = draw()
  } while (n >= limit)
  return 1 + (n % 6)
}
export type Phase =
  'normal' | 'armed' | 'random-remaining' | 'forced-in-progress' | 'completed' | 'cancelled'
interface Pending {
  face: number
  left: number
  expires: number
}
export class Outcomes {
  phase: Phase = 'normal'
  pending: Pending | null = null
  private active: { target: Pending | null; forced: boolean } | null = null
  constructor(
    private random = randomFace,
    private storage = false,
  ) {}
  private persistent = false
  configure(s: Settings, restore = false) {
    this.persistent = this.storage && s.persist
    if (this.persistent && restore) {
      const p = read('pending') as Pending | null
      if (
        p &&
        Number.isInteger(p.face) &&
        p.face >= 1 &&
        p.face <= 6 &&
        Number.isInteger(p.left) &&
        p.left >= 0 &&
        p.left <= 20 &&
        Number.isSafeInteger(p.expires) &&
        p.expires >= 0
      ) {
        this.pending = p
        this.phase = p.left ? 'random-remaining' : 'armed'
      }
    }
    if (!s.force) this.clear()
    this.expire()
    this.write()
  }
  private write() {
    if (this.storage) save('pending', this.persistent ? this.pending : null)
  }
  arm(face: number, s: Settings) {
    if (!s.force || this.active) return
    this.pending = { face, left: s.delay, expires: s.expiry ? Date.now() + 1000 * s.expiry : 0 }
    this.phase = 'armed'
    this.write()
  }
  clear() {
    this.pending = null
    this.phase = 'cancelled'
    this.write()
    this.phase = 'normal'
  }
  expire() {
    if (this.pending?.expires && Date.now() >= this.pending.expires && !this.active?.forced)
      this.clear()
  }
  begin() {
    if (this.active) return null
    this.expire()
    const p = this.pending
    const forced = p !== null && p.left === 0
    const face = forced ? p.face : this.random()
    this.active = { target: p, forced }
    if (forced) this.phase = 'forced-in-progress'
    else if (!p) this.phase = 'normal'
    return { face, forced }
  }
  finish(success: boolean) {
    const roll = this.active
    this.active = null
    if (!roll || !roll.target || roll.target !== this.pending) return
    if (success && roll.forced) {
      this.pending = null
      this.phase = 'completed'
    } else if (success) {
      roll.target.left--
      this.phase = 'random-remaining'
    } else this.phase = roll.target.left ? 'random-remaining' : 'armed'
    this.expire()
    this.write()
  }
}
