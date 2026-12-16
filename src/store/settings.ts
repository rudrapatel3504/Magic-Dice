export const suits = { S: '♠', H: '♥', C: '♣', D: '♦' }
export const ranks = ['a', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'j', 'q', 'k']
export const cards = [...Object.keys(suits).flatMap((s) => ranks.map((r) => s + r)), 'J1', 'J2']
export function cardName(id: string) {
  const suit = ({ S: 'spades', H: 'hearts', C: 'clubs', D: 'diamonds' } as Record<string, string>)[
    id[0]
  ]
  const rank =
    ({ a: 'Ace', j: 'Jack', q: 'Queen', k: 'King' } as Record<string, string>)[id.slice(1)] ||
    id.slice(1)
  return suit ? rank + ' of ' + suit : id === 'J1' ? 'Red joker' : 'Black joker'
}
export const defaults = {
  force: true,
  delay: 2,
  hold: 700,
  tolerance: 15,
  buzz: 25,
  haptics: true,
  cancel: true,
  cancelTime: 1500,
  mapping: '123456',
  expiry: 0,
  persist: false,
  die: '#fffdf6',
  pip: '#10131b',
  size: 1.7,
  radius: 0.135,
  material: 'Polished',
  scale: 1,
  glass: 85,
  base: '#e9f1fc',
  theme: 'Glacier',
  angle: 24,
  light: 100,
  shadow: 'High',
  button: true,
  tap: true,
  shake: true,
  swipe: false,
  sensitivity: 14,
  window: 550,
  cooldown: 1000,
  minRoll: 1500,
  maxRoll: 2500,
  bounce: 100,
  volume: 55,
  impacts: true,
  rollBuzz: false,
  sound: true,
  card: 'Sa',
  back: 'Red',
  art: 'Classic',
  paper: 1,
  fold: 'Quarter',
  speed: 1,
  mode: 'Manual',
  flip: true,
  jokers: false,
  reveal: true,
  direction: 'Anticlockwise',
  degrees: 90,
  minTurn: 300,
  maxTurn: 4000,
  spacing: 40,
  spread: 40,
  openSpeed: 1,
  closeSpeed: 1,
  mechanical: true,
  quick: true,
  resetTime: 2000,
  pin: '7319',
  tapCount: 5,
  tapTime: 3000,
  accessTime: 2000,
  accessBuzz: true,
  awake: true,
  reduced: false,
  quality: 'Automatic',
}
export type Settings = typeof defaults
export type Key = keyof Settings
export const ranges: Partial<Record<Key, [number, number, number, string?]>> = {
  delay: [0, 20, 1],
  hold: [300, 3000, 50, 'ms'],
  tolerance: [4, 60, 1, 'px'],
  buzz: [5, 100, 5, 'ms'],
  cancelTime: [500, 5000, 100, 'ms'],
  expiry: [0, 1800, 5, 's'],
  size: [1.1, 2.1, 0.05],
  radius: [0.04, 0.16, 0.005],
  scale: [0.75, 1.12, 0.01, '×'],
  glass: [40, 100, 1, '%'],
  angle: [17, 56, 1, '°'],
  light: [60, 130, 5, '%'],
  sensitivity: [4, 35, 1, 'm/s²'],
  window: [200, 1500, 50, 'ms'],
  cooldown: [300, 5000, 100, 'ms'],
  minRoll: [800, 5000, 100, 'ms'],
  maxRoll: [800, 5000, 100, 'ms'],
  bounce: [30, 140, 5, '%'],
  volume: [0, 100, 1, '%'],
  paper: [0.7, 1.25, 0.05, '×'],
  speed: [0.5, 2.5, 0.1, '×'],
  degrees: [30, 270, 5, '°'],
  minTurn: [100, 2000, 50, 'ms'],
  maxTurn: [500, 10000, 100, 'ms'],
  spacing: [20, 130, 5, 'px'],
  spread: [10, 80, 5, '%'],
  openSpeed: [0.5, 2.5, 0.1, '×'],
  closeSpeed: [0.5, 2.5, 0.1, '×'],
  resetTime: [500, 5000, 100, 'ms'],
  tapCount: [3, 10, 1],
  tapTime: [1000, 8000, 250, 'ms'],
  accessTime: [500, 5000, 100, 'ms'],
}
export const choices: Partial<Record<Key, string[]>> = {
  material: ['Polished', 'Matte', 'Pearl'],
  theme: ['Glacier', 'Porcelain', 'Midnight'],
  shadow: ['Low', 'Medium', 'High'],
  quality: ['Automatic', 'Low', 'Medium', 'High'],
  back: ['Red', 'Blue'],
  art: ['Classic', 'Antique'],
  fold: ['Quarter', 'Reverse quarter'],
  mode: ['Manual', 'Automatic', 'Swipe', 'Folded only'],
  direction: ['Anticlockwise', 'Clockwise'],
}
export function validate(data: unknown): Settings {
  function invalid(): never {
    throw Error('Invalid configuration')
  }
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(defaults).length !== Object.keys(data).length
  )
    return invalid()
  const s = data as Settings
  for (const key of Object.keys(defaults) as Key[]) {
    const v = s[key],
      r = ranges[key],
      ch = choices[key]
    if (!Object.hasOwn(s, key) || typeof v !== typeof defaults[key]) invalid()
    if (
      typeof v === 'number' &&
      (!r ||
        !Number.isFinite(v) ||
        v < r[0] ||
        v > r[1] ||
        Math.abs(v / r[2] - Math.round(v / r[2])) > 0.00001)
    )
      invalid()
    if (typeof v === 'string' && ch && !ch.includes(v)) invalid()
  }
  if (
    ![s.die, s.pip, s.base].every((v) => /^#[a-f0-9]{6}$/i.test(v)) ||
    !/^\d{4}$/.test(s.pin) ||
    s.mapping.split('').sort().join('') !== '123456' ||
    !cards.includes(s.card) ||
    (!s.jokers && s.card.startsWith('J')) ||
    s.minRoll > s.maxRoll ||
    s.minTurn > s.maxTurn
  )
    invalid()
  return { ...s }
}
export function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem('roller.' + key) || 'null')
  } catch {
    return null
  }
}
export function save(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem('roller.' + key)
    else localStorage.setItem('roller.' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function loadSettings() {
  try {
    return validate(read('settings'))
  } catch {
    return { ...defaults }
  }
}
export function loadProfiles() {
  const p = read('profiles')
  if (!Array.isArray(p)) return []
  try {
    return p.map(({ name, config }) => ({
      name: String(name).slice(0, 40),
      config: validate(config),
    }))
  } catch {
    return []
  }
}
export function quality(s: Settings) {
  if (s.quality !== 'Automatic') return ['Low', 'Medium', 'High'].indexOf(s.quality)
  const cores = navigator.hardwareConcurrency || 4
  return cores < 4 ? 0 : cores < 8 ? 1 : 2
}
