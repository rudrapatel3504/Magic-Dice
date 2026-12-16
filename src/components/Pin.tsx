import { useEffect, useState } from 'react'
import { Delete, LockKeyhole } from 'lucide-react'
import type { Session } from '../engine/session'
export function Pin({ game }: { game: Session }) {
  const [value, set] = useState(''),
    [wrong, error] = useState(false)
  function input(key: string) {
    if (key === 'Escape') game.exit()
    if (key === 'Backspace') set(value.slice(0, -1))
    if (!/^\d$/.test(key)) return
    error(false)
    if (value.length < 3) set(value + key)
    else if (!game.enter(value + key)) {
      error(true)
      set('')
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat) input(e.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div className="pin panel">
      <section>
        <LockKeyhole size={25} />
        <h1>Enter PIN</h1>
        <div aria-live="polite" className={'dots ' + (wrong ? 'wrong' : '')}>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={i < value.length ? 'filled' : ''} />
          ))}
        </div>
        <div className="pad">
          {'123456789'.split('').map((n) => (
            <button key={n} onClick={() => input(n)}>
              {n}
            </button>
          ))}
          <button onClick={() => game.exit()}>Cancel</button>
          <button onClick={() => input('0')}>0</button>
          <button aria-label="Delete digit" onClick={() => input('Backspace')}>
            <Delete />
          </button>
        </div>
      </section>
    </div>
  )
}
