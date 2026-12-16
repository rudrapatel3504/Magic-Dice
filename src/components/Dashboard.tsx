import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  ChevronRight,
  ChevronLeft,
  Layers,
  AudioLines,
  Dices,
  SlidersHorizontal,
  LockKeyhole,
  GalleryVerticalEnd,
  ScanLine,
  FlaskConical,
  MonitorSmartphone,
  X,
  Check,
  Trash2,
  CopyPlus,
} from 'lucide-react'
import { Session } from '../engine/session'
import {
  defaults,
  ranges,
  choices,
  cardName,
  loadProfiles,
  save,
  suits,
  ranks,
  validate,
  type Key,
  type Settings,
} from '../store/settings'
import { Stage } from './Stage'
import { motionPermission, vibrate } from '../input/devices'
import { cardURL } from '../scene/paper'

const sections = [
  ['Dice force', Dices],
  ['Appearance', SlidersHorizontal],
  ['Rolling', AudioLines],
  ['Playing card', GalleryVerticalEnd],
  ['Chamber', ScanLine],
  ['Access', LockKeyhole],
  ['Device & display', MonitorSmartphone],
  ['Profiles & transfer', Layers],
  ['Performance tools', FlaskConical],
] as const
const fields: Partial<Record<Key, string>>[] = [
  {
    force: 'Enable forcing',
    delay: 'Random rolls before force',
    hold: 'Long press',
    tolerance: 'Movement tolerance',
    haptics: 'Secret haptics',
    buzz: 'Vibration length',
    cancel: 'Two-finger cancellation',
    cancelTime: 'Cancellation hold',
    expiry: 'Expiration · 0 to disable',
    persist: 'Keep force on refresh',
  },
  {
    die: 'Die color',
    pip: 'Pip color',
    size: 'Die size',
    radius: 'Corner radius',
    material: 'Finish',
    scale: 'Chamber size',
    glass: 'Glass transparency',
    base: 'Base color',
    theme: 'Background',
    angle: 'Viewing angle',
    light: 'Lighting',
    shadow: 'Shadows',
  },
  {
    button: 'Roll button',
    tap: 'Tap to roll',
    swipe: 'Swipe to roll',
    shake: 'Shake to roll',
    sensitivity: 'Shake threshold',
    window: 'Shake window',
    cooldown: 'Cooldown',
    minRoll: 'Minimum duration',
    maxRoll: 'Maximum duration',
    bounce: 'Bounce intensity',
    sound: 'Sound',
    volume: 'Volume',
    impacts: 'Collision sounds',
    rollBuzz: 'Vibrate after random rolls',
  },
  {
    back: 'Card back',
    art: 'Artwork',
    paper: 'Folded size',
    fold: 'Fold style',
    speed: 'Reveal speed',
    mode: 'Unfolding',
    flip: 'Allow flipping',
    jokers: 'Include jokers',
  },
  {
    reveal: 'Enable reveal',
    direction: 'Direction',
    degrees: 'Turn required',
    minTurn: 'Minimum duration',
    maxTurn: 'Maximum duration',
    spacing: 'Finger separation',
    spread: 'Separation tolerance',
    openSpeed: 'Opening speed',
    closeSpeed: 'Closing speed',
    mechanical: 'Mechanical sounds',
    quick: 'Three-finger reset',
    resetTime: 'Reset hold',
  },
  {
    tapCount: 'Tap count',
    tapTime: 'Tap window',
    accessTime: 'Bottom hold',
    accessBuzz: 'Vibrate on access',
  },
  { awake: 'Keep screen awake', reduced: 'Reduced motion', quality: 'Graphics quality' },
]
type Change = (partial: Partial<Settings>) => void
function Field({ id, s, change, label }: { id: Key; s: Settings; change: Change; label: string }) {
  const value = s[id],
    r = ranges[id],
    options = choices[id]
  const set = (v: string | number | boolean) => change({ [id]: v })
  return (
    <label className={'field ' + (r ? 'range' : '')}>
      <span>{label}</span>
      {typeof value === 'boolean' ? (
        <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
      ) : r ? (
        <>
          <output>
            {value}
            {r[3] ? ' ' + r[3] : ''}
          </output>
          <input
            type="range"
            min={r[0]}
            max={r[1]}
            step={r[2]}
            value={value}
            onChange={(e) => set(e.target.valueAsNumber)}
          />
        </>
      ) : options ? (
        <select value={value} onChange={(e) => set(e.target.value)}>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input type="color" value={value} onChange={(e) => set(e.target.value)} />
      )}
    </label>
  )
}
function CardSelector({ s, change }: { s: Settings; change: Change }) {
  return (
    <div className="selector">
      <div className="choice">
        <img src={cardURL(s.card)} alt={cardName(s.card)} />
        <div>
          <small>Selected card</small>
          <h3>{cardName(s.card)}</h3>
        </div>
      </div>
      {Object.entries(suits).map(([suit, icon]) => (
        <div key={suit} className={'suit ' + suit}>
          {ranks.map((r) => (
            <button
              key={r}
              aria-label={cardName(suit + r)}
              aria-pressed={s.card === suit + r}
              onClick={() => change({ card: suit + r })}
            >
              {r.toUpperCase()}
              <span>{icon}</span>
            </button>
          ))}
        </div>
      ))}
      {s.jokers && (
        <div className="actions">
          {['J1', 'J2'].map((id) => (
            <button key={id} aria-pressed={s.card === id} onClick={() => change({ card: id })}>
              {cardName(id)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function Mapping({ s, change }: { s: Settings; change: Change }) {
  const [first, set] = useState<number>()
  return (
    <section className="block">
      <h3>Touch zones</h3>
      <p>Tap two numbers to swap positions.</p>
      <div className="mapping">
        {[...s.mapping].map((n, i) => (
          <button
            key={n}
            aria-pressed={first === i}
            onClick={() => {
              if (first === undefined) {
                set(i)
                return
              }
              const map = [...s.mapping]
              map[i] = map[first]
              map[first] = n
              change({ mapping: map.join('') })
              set(undefined)
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <button
        className="link"
        onClick={() => {
          change({ mapping: '123456' })
          set(undefined)
        }}
      >
        Restore layout
      </button>
    </section>
  )
}

function Profiles({ game, notify }: { game: Session; notify: (s: string) => void }) {
  const [list, set] = useState(loadProfiles)
  const [name, rename] = useState('')
  function write(p: typeof list) {
    if (save('profiles', p)) set(p)
    else notify('Storage unavailable')
  }
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(game.settings, null, 2)], { type: 'application/json' }),
    )
    a.download = 'dice-roller.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  async function upload(file: File | undefined) {
    if (!file) return
    try {
      if (file.size > 30000) throw Error()
      const s = validate(JSON.parse(await file.text()))
      if (window.confirm('Replace current settings, including the PIN and access gesture?')) {
        game.update(s)
        notify('Settings imported')
      }
    } catch {
      notify('Invalid configuration. No changes made.')
    }
  }
  return (
    <>
      <section className="block">
        <h3>Saved profiles</h3>
        <p>Profiles leave your current PIN and live force in place unless forcing is disabled.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            if (list.some((p) => p.name === name.trim())) {
              notify('Choose a different name')
              return
            }
            write([...list, { name: name.trim(), config: { ...game.settings, pin: defaults.pin } }])
            rename('')
          }}
        >
          <input
            placeholder="Profile name"
            value={name}
            maxLength={40}
            onChange={(e) => rename(e.target.value)}
          />
          <button>
            <CopyPlus size={18} /> Save
          </button>
        </form>
        {list.map((p, i) => (
          <div className="profile" key={p.name}>
            <div>
              {p.name}
              <small>
                {cardName(p.config.card)} · {p.config.delay} rolls
              </small>
            </div>
            <button
              onClick={() => {
                game.update({ ...p.config, pin: game.settings.pin })
                notify('Profile loaded')
              }}
            >
              Load
            </button>
            <button
              aria-label={'Delete ' + p.name}
              onClick={() => {
                if (confirm('Delete profile?')) write(list.filter((_, j) => j !== i))
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </section>
      <section className="block">
        <h3>Configuration</h3>
        <p>The JSON file includes your PIN. Keep it private.</p>
        <div className="actions">
          <button onClick={download}>Export JSON</button>
          <label className="upload">
            Import JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </section>
    </>
  )
}
type Lab =
  | 'Rehearsal'
  | 'Touch zones'
  | 'Shake test'
  | 'Card unfolding'
  | 'Chamber opening'
  | 'Dice animation'
  | 'Forced outcome'
function Practice({
  settings,
  mode,
  face,
  close,
}: {
  settings: Settings
  mode: Lab
  face: number
  close: () => void
}) {
  const [game] = useState(() => new Session({ ...settings }, true))
  const [zones, setZones] = useState(mode === 'Rehearsal' || mode === 'Touch zones')
  useSyncExternalStore(game.subscribe, game.snapshot)
  const [run, setRun] = useState(0)
  useEffect(() => {
    game.audio.unlock()
    if (mode === 'Card unfolding') {
      game.frame.open = 1
      game.status = 'tray'
      game.paint()
      game.emit()
    }
    if (mode === 'Chamber opening') game.open()
    if (mode === 'Forced outcome') game.roll(undefined, face)
    if (mode === 'Dice animation') game.roll()
    return () => game.destroy()
  }, [game, mode, face])
  useEffect(() => {
    if (mode !== 'Card unfolding') return
    let timer: number
    function play() {
      if (game.busy()) {
        timer = window.setTimeout(play, 100)
        return
      }
      if (game.status === 'tray' || game.status === 'held' || game.status === 'half') {
        if (game.status !== 'tray' && settings.mode === 'Folded only') return
        game.card(
          true,
          game.status !== 'tray' && settings.mode === 'Swipe' ? { x: 80, y: 0 } : undefined,
        )
        timer = window.setTimeout(play, 950)
      }
    }
    timer = window.setTimeout(play, 550)
    return () => clearTimeout(timer)
  }, [mode, run, settings, game])
  const p = game.outcomes.pending
  return (
    <div className="practice">
      <div className="bar">
        <div>
          <strong>{mode}</strong>
          <small>
            {game.info} · {p ? 'Target ' + p.face + ' · ' + p.left + ' left' : 'No force'}
          </small>
        </div>
        <button onClick={() => setZones(!zones)} aria-pressed={zones}>
          Zones
        </button>
        <button aria-label="End test" onClick={close}>
          <X />
        </button>
      </div>
      <Stage game={game} zones={zones} shakeTest={mode === 'Shake test'} />
      <div className="bar">
        <span>{game.status}</span>
        <button
          onClick={() => {
            game.reset(false)
            if (mode === 'Card unfolding') {
              game.status = 'tray'
              game.frame.open = 1
              game.paint()
              setRun(run + 1)
            }
            if (mode === 'Chamber opening') game.open()
            if (mode === 'Forced outcome' || mode === 'Dice animation')
              game.roll(undefined, mode === 'Forced outcome' ? face : undefined)
          }}
        >
          Restart
        </button>
      </div>
    </div>
  )
}

export function Dashboard({ game }: { game: Session }) {
  const [index, go] = useState(-1),
    [message, notify] = useState(''),
    [pin, edit] = useState('')
  const [lab, test] = useState<Lab>(),
    [preview, show] = useState(false),
    [face, target] = useState(5)
  const panel = useRef<HTMLDivElement>(null)
  const s = game.settings
  useEffect(() => {
    if (message) {
      const timeout = setTimeout(() => notify(''), 3500)
      return () => clearTimeout(timeout)
    }
  }, [message])
  useEffect(() => {
    panel.current?.scrollTo(0, 0)
    edit('')
    notify('')
  }, [index])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (lab) test(undefined)
      else if (preview) show(false)
      else if (index >= 0) go(-1)
      else game.exit()
    }
    window.addEventListener('keydown', key)
    const id = window.setInterval(() => {
      if (game.outcomes.pending?.expires) {
        game.outcomes.expire()
        game.emit()
      }
    }, 500)
    return () => {
      window.removeEventListener('keydown', key)
      clearInterval(id)
    }
  }, [index, lab, preview, game])
  function change(p: Partial<Settings>) {
    const next = { ...s, ...p }
    if (next.minRoll > next.maxRoll) {
      if (p.minRoll) next.maxRoll = next.minRoll
      else next.minRoll = next.maxRoll
    }
    if (next.minTurn > next.maxTurn) {
      if (p.minTurn) next.maxTurn = next.minTurn
      else next.minTurn = next.maxTurn
    }
    if (!next.jokers && next.card[0] === 'J') next.card = defaults.card
    game.update(next)
  }
  const p = game.outcomes.pending
  const tile = (heading: string, children: ReactNode) => (
    <section className="block">
      <h3>{heading}</h3>
      {children}
    </section>
  )
  const tests: Lab[] = [
    'Rehearsal',
    'Touch zones',
    'Shake test',
    'Card unfolding',
    'Chamber opening',
    'Dice animation',
  ]
  if (lab) return <Practice settings={s} mode={lab} face={face} close={() => test(undefined)} />
  return (
    <div className="panel dashboard" ref={panel}>
      <div className="wrap">
        <div className="nav">
          {index >= 0 && (
            <button aria-label="Back" onClick={() => go(-1)}>
              <ChevronLeft />
            </button>
          )}
          <h1>{sections[index]?.[0] || 'Settings'}</h1>
          <button className="done" onClick={() => game.exit()}>
            Done
          </button>
        </div>
        {index < 0 ? (
          <>
            <div className="summary">
              <img src={cardURL(s.card)} alt="" />
              <div>
                <small>Current setup</small>
                <h2>{cardName(s.card)}</h2>
                <span>
                  {s.back} back · {s.delay} random rolls
                </span>
              </div>
            </div>
            <section className="block menu">
              {sections.map(([name, Icon], i) => (
                <button key={i} onClick={() => go(i)}>
                  <Icon size={20} />
                  {name}
                  <ChevronRight size={17} />
                </button>
              ))}
            </section>
            <p>Changes save automatically on this device.</p>
          </>
        ) : (
          <>
            {index === 3 && <CardSelector s={s} change={change} />}
            {fields[index] && (
              <section className="block">
                {Object.entries(fields[index]).map(([id, label]) => (
                  <Field key={id} id={id as Key} label={label} s={s} change={change} />
                ))}
              </section>
            )}
            {index === 0 && <Mapping s={s} change={change} />}
            {index === 2 && (
              <div className="actions">
                <button onClick={async () => notify('Motion · ' + (await motionPermission()))}>
                  Motion permission
                </button>
                <button onClick={() => test('Shake test')}>Test shake</button>
              </div>
            )}
            {index === 5 && (
              <>
                {tile(
                  'Change PIN',
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (/^\d{4}$/.test(pin)) {
                        change({ pin })
                        edit('')
                        notify('PIN saved')
                      }
                    }}
                  >
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      autoComplete="new-password"
                      placeholder="New 4-digit PIN"
                      value={pin}
                      onChange={(e) => edit(e.target.value.replace(/\D/g, ''))}
                    />
                    <button disabled={pin.length !== 4}>
                      <Check size={18} />
                      Save
                    </button>
                  </form>,
                )}
                <div className="actions">
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          'Restore all defaults, including PIN 7319? Your profiles will be kept.',
                        )
                      ) {
                        game.reset(false)
                        game.update({ ...defaults })
                        notify('Defaults restored')
                      }
                    }}
                  >
                    Restore defaults
                  </button>
                </div>
              </>
            )}
            {index === 6 && (
              <div className="actions">
                <button
                  onClick={async () => {
                    try {
                      if (document.fullscreenElement) await document.exitFullscreen()
                      else await document.documentElement.requestFullscreen()
                    } catch {
                      notify('Full screen unavailable. Try installing the app.')
                    }
                  }}
                >
                  Toggle full screen
                </button>
              </div>
            )}
            {index === 7 && <Profiles game={game} notify={notify} />}
            {index === 8 && (
              <>
                {tile(
                  'Live session',
                  <>
                    <p>
                      {p
                        ? 'Target ' + p.face + ' · ' + p.left + ' random rolls remaining'
                        : 'No pending force'}{' '}
                      · {game.outcomes.phase}
                    </p>
                    <div className="actions">
                      <button
                        onClick={() => {
                          game.outcomes.clear()
                          game.emit()
                        }}
                      >
                        Clear force
                      </button>
                      <button
                        onClick={() => {
                          game.reset(false)
                          notify('Session reset')
                        }}
                      >
                        Reset performance
                      </button>
                    </div>
                  </>,
                )}
                {tile(
                  'Isolated tests',
                  <>
                    <div className="actions">
                      <button onClick={() => show(true)}>Card preview</button>
                      {tests.map((t) => (
                        <button key={t} onClick={() => test(t)}>
                          {t}
                        </button>
                      ))}
                      <button
                        onClick={() =>
                          notify(vibrate(s.buzz) ? 'Vibration requested' : 'Vibration unavailable')
                        }
                      >
                        Test haptics
                      </button>
                    </div>
                    <label className="field">
                      <span>Target</span>
                      <select value={face} onChange={(e) => target(+e.target.value)}>
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <div className="actions">
                      <button onClick={() => test('Forced outcome')}>Test forced outcome</button>
                    </div>
                  </>,
                )}
              </>
            )}
          </>
        )}
        {message && (
          <div role="status" className="message">
            {message}
          </div>
        )}
        {preview && (
          <button
            className={'preview ' + s.art}
            aria-label="Close preview"
            onClick={() => show(false)}
          >
            <img src={cardURL(s.card)} alt={cardName(s.card)} />
            <img src={cardURL(s.back)} alt={s.back} />
          </button>
        )}
      </div>
    </div>
  )
}
