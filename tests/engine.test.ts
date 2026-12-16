import { beforeEach, afterEach, describe, test, expect, vi } from 'vitest'
import { Session } from '../src/engine/session'
import { Outcomes, randomFace } from '../src/engine/outcomes'
import { defaults, validate, loadSettings, save } from '../src/store/settings'
import { faces, up } from '../src/engine/faces'
import { home, support, trajectory } from '../src/engine/motion'
import { motionPermission, ShakeDetector, vibrate } from '../src/input/devices'

const s = { ...defaults, haptics: false }
function memory() {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  })
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('transactional outcomes', () => {
  test('unbiased normal rolls reject the four excess integers', () => {
    const values = [2 ** 32 - 1, 2 ** 32 - 4, 0, 1, 2, 3, 4, 5]
    const o = new Outcomes(() => randomFace(() => values.shift()!))
    for (let n = 1; n <= 6; n++) {
      expect(o.begin()).toEqual({ face: n, forced: false })
      o.finish(true)
    }
  })
  test('allows a natural match, spends two completions, forces once then clears', () => {
    const draw = vi.fn().mockReturnValueOnce(5).mockReturnValue(2)
    const o = new Outcomes(draw)
    o.arm(5, s)
    expect(o.begin()).toEqual({ face: 5, forced: false })
    expect(o.begin()).toBeNull()
    o.finish(true)
    o.finish(true)
    expect(o.pending?.left).toBe(1)
    expect(o.begin()?.face).toBe(2)
    o.finish(true)
    expect(o.begin()).toEqual({ face: 5, forced: true })
    expect(o.phase).toBe('forced-in-progress')
    o.finish(true)
    expect(o.pending).toBeNull()
    expect(o.begin()).toEqual({ face: 2, forced: false })
    expect(draw).toHaveBeenCalledTimes(3)
  })
  test('new arms replace the counter, zero forces immediately and clear returns to random', () => {
    const o = new Outcomes(() => 3)
    o.arm(4, s)
    o.begin()
    o.finish(true)
    o.arm(6, s)
    expect(o.pending).toMatchObject({ face: 6, left: 2 })
    o.arm(1, { ...s, delay: 0 })
    expect(o.begin()).toEqual({ face: 1, forced: true })
    o.finish(false)
    expect(o.begin()?.face).toBe(1)
    o.finish(false)
    o.clear()
    expect(o.begin()?.face).toBe(3)
  })
  test('expiry and optional persistence do not commit interrupted rolls', () => {
    memory()
    vi.useFakeTimers()
    const settings = { ...s, persist: true, expiry: 5 }
    const o = new Outcomes(() => 4, true)
    o.configure(settings)
    o.arm(5, settings)
    o.begin()
    o.finish(false)
    const copy = new Outcomes(() => 4, true)
    copy.configure(settings, true)
    expect(copy.pending).toMatchObject({ face: 5, left: 2 })
    vi.advanceTimersByTime(5001)
    copy.begin()
    expect(copy.pending).toBeNull()
    o.arm(6, settings)
    const normal = new Outcomes(() => 4, true)
    normal.configure(s, true)
    expect(normal.pending).toBeNull()
  })
})

describe('physical animation', () => {
  test('all six faces land flush and opposite faces sum to seven', () => {
    for (const [index, axis] of faces.entries()) {
      expect(axis.dot(faces[5 - index])).toBe(-1)
      for (const random of [0.01, 0.3, 0.79, 0.99]) {
        const path = trajectory(s, home(s), index + 1, undefined, () => random)
        expect(path.sample(0).rotation.angleTo(home(s).rotation)).toBeCloseTo(0, 5)
        for (let i = 0; i <= 120; i++) {
          const { rotation, position } = path.sample(i / 120)
          expect(position.y + 0.00001).toBeGreaterThanOrEqual(s.size * support(rotation, s.radius))
          expect(position.y + s.size * support(rotation, s.radius)).toBeLessThan(3.66)
          expect(Math.hypot(position.x, position.z)).toBeLessThan(1.75)
        }
        const p = path.sample(1)
        expect(axis.clone().applyQuaternion(p.rotation).dot(up)).toBeCloseTo(1, 7)
        expect(p.position.y).toBeCloseTo(s.size / 2, 7)
      }
    }
  })
  test('matching random and forced outcomes produce identical seeded paths with no terminal snap', () => {
    const o = new Outcomes(() => 4)
    const a = trajectory(s, home(s), o.begin()!.face, undefined, () => 0.58)
    o.finish(true)
    o.arm(4, { ...s, delay: 0 })
    const b = trajectory(s, home(s), o.begin()!.face, undefined, () => 0.58)
    expect(a.duration).toBe(b.duration)
    expect(a.sounds).toEqual(b.sounds)
    expect(a.sounds.some((i) => i.wall)).toBe(true)
    let last = home(s).rotation
    for (let i = 0; i <= 600; i++) {
      const p = a.sample(i / 600)
      expect(p).toEqual(b.sample(i / 600))
      expect(p.rotation.angleTo(last)).toBeLessThan(0.25)
      last = p.rotation.clone()
    }
  })
})
describe('session transitions', () => {
  let now = 0
  let tick: FrameRequestCallback
  beforeEach(() => {
    now = 0
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      tick = cb
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.stubGlobal('performance', { now: () => now })
    vi.stubGlobal('document', { hidden: false })
    memory()
  })
  function finish() {
    for (let i = 0; i < 6; i++) {
      now += 500
      tick(now)
    }
  }
  test('roll interruption, replacement prevention, and quick reset', () => {
    const g = new Session(s)
    g.arm(1)
    g.roll()
    g.roll()
    g.suspend()
    expect(g.outcomes.pending?.left).toBe(2)
    g.roll()
    finish()
    expect(g.outcomes.pending?.left).toBe(1)
    g.reset()
    expect(g.outcomes.pending).toBeNull()
    expect(g.result).toBe(5)
  })
  test('open, pick up, unfold twice, flip and reverse without changing the counter', () => {
    const g = new Session(s)
    g.arm(2)
    g.open()
    g.roll()
    expect(g.rolling).toBe(false)
    finish()
    expect(g.status).toBe('tray')
    for (const [hit, status] of [
      [true, 'held'],
      [true, 'half'],
      [true, 'shown'],
      [true, 'back'],
      [false, 'shown'],
      [false, 'half'],
      [false, 'held'],
      [false, 'tray'],
      [false, 'closed'],
    ] as const) {
      g.card(hit)
      finish()
      expect(g.status).toBe(status)
    }
    expect(g.outcomes.pending?.left).toBe(2)
    g.open()
    g.reset()
    expect(g.frame.open).toBe(0)
    expect(g.outcomes.pending).toBeNull()
  })
  test.each(['Automatic', 'Folded only', 'Swipe'])('respects %s mode', (mode) => {
    const g = new Session({ ...s, mode })
    g.open()
    finish()
    g.card(true)
    finish()
    if (mode === 'Automatic') {
      expect(g.status).toBe('shown')
      return
    }
    g.card(true)
    expect(g.status).toBe('held')
    g.card(true, { x: 90, y: 0 })
    if (mode === 'Swipe') {
      finish()
      expect(g.status).toBe('half')
    } else expect(g.moving).toBe(false)
  })
  test('isolated tests never touch a persisted live force', () => {
    const cfg = { ...s, persist: true }
    const g = new Session(cfg)
    g.arm(2)
    const lab = new Session(cfg, true)
    lab.roll(undefined, 3)
    finish()
    lab.reset()
    expect(new Session(cfg).outcomes.pending).toMatchObject({ face: 2, left: 2 })
  })
  test('PIN gate and persisted settings', () => {
    const g = new Session(s)
    expect(g.enter('7319')).toBe(false)
    g.access()
    expect(g.enter('1234')).toBe(false)
    expect(g.enter('7319')).toBe(true)
    g.roll()
    expect(g.rolling).toBe(false)
    g.update({ ...s, card: 'Hq', back: 'Blue' })
    expect(loadSettings()).toMatchObject({ card: 'Hq', back: 'Blue' })
    save('settings', { ...s, delay: 'x' })
    expect(loadSettings()).toEqual(defaults)
  })
})
test('invalid configurations fail closed', () => {
  expect(validate(defaults)).toEqual(defaults)
  for (const cfg of [
    null,
    {},
    [],
    { ...s, card: 'xx' },
    { ...s, back: 'Black' },
    { ...s, extra: 1 },
    { ...s, delay: 21 },
    { ...s, pin: '123' },
    { ...s, mapping: '1234566' },
    { ...s, buzz: NaN },
    { ...s, minRoll: 3000 },
    { ...s, glass: '80' },
  ]) {
    expect(() => validate(cfg)).toThrow()
  }
})
test('missing sensor APIs are safe', async () => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', {})
  expect(await motionPermission()).toBe('Unavailable')
  expect(vibrate(25)).toBe(false)
  vi.stubGlobal('window', {
    DeviceMotionEvent: {
      requestPermission: async () => {
        throw Error()
      },
    },
  })
  expect(await motionPermission()).toBe('Denied')
})
test('shake needs three peaks, stays latched, respects cooldown and blocked actions', () => {
  const d = new ShakeDetector()
  const sample = (t: number, n: number, blocked = false) =>
    d.sample([n, 0, 0], false, t, s, blocked).fire
  expect([0, 100, 200, 300].map((t) => sample(t, 16))).not.toContain(true)
  expect(sample(400, -22)).toBe(false)
  expect(sample(500, 23)).toBe(true)
  for (let i = 6; i <= 24; i++) expect(sample(i * 100, 20 * (-1) ** i)).toBe(false)
  expect(sample(3200, 0)).toBe(false)
  expect(sample(3400, 17, true)).toBe(false)
  expect(sample(3510, -19)).toBe(false)
  expect(sample(4200, 0)).toBe(false)
  expect(sample(4300, 18)).toBe(false)
  expect(sample(4400, -19)).toBe(false)
  expect(sample(4500, 20)).toBe(true)
})
