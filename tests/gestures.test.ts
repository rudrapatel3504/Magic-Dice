import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { defaults } from '../src/store/settings'
import { Gestures, wrap } from '../src/input/gestures'
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
function fixture() {
  const actions = {
    settings: defaults,
    arm: vi.fn(),
    cancel: vi.fn(),
    access: vi.fn(),
    sound: vi.fn(),
    reset: vi.fn(),
    open: vi.fn(),
    twist: vi.fn(),
    roll: vi.fn(),
    card: vi.fn(),
    inside: () => true,
    cardHit: () => false,
    opened: () => false,
    busy: () => false,
  }
  const g = new Gestures(actions)
  const down = (id: number, x: number, y: number) => g.down(id, { x, y }, 400, 800)
  const up = (id: number, x: number, y: number) => g.up(id, { x, y })
  return { g, actions, down, up }
}
test('holds arm all six zones with no roll', () => {
  const { actions, down, up } = fixture()
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 320 : 80,
      y = 100 + 300 * Math.floor(i / 2)
    down(i, x, y)
    vi.advanceTimersByTime(700)
    up(i, x, y)
    expect(actions.arm).toHaveBeenLastCalledWith(i + 1)
  }
  expect(actions.roll).not.toHaveBeenCalled()
})
test('ordinary taps, excluded controls, moving and cancelled touches never arm', () => {
  const { g, actions, down, up } = fixture()
  down(1, 30, 30)
  up(1, 30, 30)
  down(1, 100, 230)
  g.move(1, { x: 140, y: 230 })
  vi.advanceTimersByTime(750)
  up(1, 140, 230)
  down(1, 30, 30)
  g.clear()
  g.down(1, { x: 100, y: 700 }, 400, 800, 'roll')
  vi.advanceTimersByTime(750)
  up(1, 100, 700)
  expect(actions.arm).not.toHaveBeenCalled()
  expect(actions.roll).toHaveBeenCalledTimes(1)
})
test('cancellation and reset take priority over unlock and long press', () => {
  const { actions, down, g } = fixture()
  down(1, 100, 100)
  down(2, 300, 700)
  vi.advanceTimersByTime(1500)
  expect(actions.cancel).toHaveBeenCalledOnce()
  g.clear()
  down(1, 100, 100)
  down(2, 300, 700)
  down(3, 200, 430)
  vi.advanceTimersByTime(2100)
  expect(actions.reset).toHaveBeenCalledOnce()
  expect(actions.cancel).toHaveBeenCalledOnce()
  expect(actions.arm).not.toHaveBeenCalled()
  expect(actions.open).not.toHaveBeenCalled()
})
test('pinch is rejected, partial twist springs back, anticlockwise turn opens', () => {
  const { g, actions, down, up } = fixture()
  expect(wrap(-358)).toBe(2)
  expect(wrap(358)).toBe(-2)
  down(1, 140, 400)
  down(2, 260, 400)
  g.move(2, { x: 190, y: 400 })
  vi.advanceTimersByTime(450)
  g.move(2, { x: 140, y: 280 })
  expect(actions.open).not.toHaveBeenCalled()
  g.clear()
  down(1, 140, 400)
  down(2, 260, 400)
  vi.advanceTimersByTime(390)
  g.move(2, { x: 220, y: 320 })
  up(2, 220, 320)
  expect(actions.twist).toHaveBeenLastCalledWith(0)
  expect(actions.open).not.toHaveBeenCalled()
  g.clear()
  down(1, 140, 400)
  down(2, 260, 400)
  vi.advanceTimersByTime(390)
  g.move(2, { x: 140, y: 280 })
  expect(actions.open).toHaveBeenCalledOnce()
  expect(actions.arm).not.toHaveBeenCalled()
})
test('only an in-window tap sequence and bottom hold request the PIN', () => {
  const { actions, down, up } = fixture()
  function top(n: number) {
    for (let i = 0; i < n; i++) {
      down(i, 200, 40)
      up(i, 200, 40)
    }
  }
  top(4)
  vi.advanceTimersByTime(3200)
  top(1)
  expect(actions.access).not.toHaveBeenCalled()
  vi.advanceTimersByTime(3100)
  top(5)
  down(1, 200, 780)
  vi.advanceTimersByTime(1900)
  up(1, 200, 780)
  expect(actions.access).not.toHaveBeenCalled()
  top(5)
  down(1, 200, 780)
  vi.advanceTimersByTime(2000)
  expect(actions.access).toHaveBeenCalledOnce()
  expect(actions.arm).not.toHaveBeenCalled()
  expect(actions.roll).not.toHaveBeenCalled()
})
