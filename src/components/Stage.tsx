import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Volume2, VolumeX, Dices, Smartphone } from 'lucide-react'
import { View } from '../scene/view'
import type { Session } from '../engine/session'
import { Gestures, bindGestures } from '../input/gestures'
import { ShakeDetector, motionPermission } from '../input/devices'

export function Stage({
  game,
  zones = false,
  shakeTest = false,
}: {
  game: Session
  zones?: boolean
  shakeTest?: boolean
}) {
  useSyncExternalStore(game.subscribe, game.snapshot)
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [motion, setMotion] = useState('DeviceMotionEvent' in window)
  const s = game.settings
  useEffect(() => {
    const surface = stage.current!
    let view: View
    try {
      view = new View(canvas.current!, s, () => game.frame)
    } catch (error) {
      console.error(error)
      setFailed(true)
      return
    }
    game.paint = view.draw
    const detector = new ShakeDetector()
    const gestures = new Gestures({
      settings: s,
      inside: view.inside,
      cardHit: view.cardHit,
      busy: game.busy,
      opened: game.opened,
      access: game.access,
      reset: game.reset,
      arm: game.arm,
      cancel: game.cancel,
      roll: (flick) => {
        enableMotion()
        game.roll(flick)
      },
      sound: game.sound,
      twist: game.twist,
      open: game.open,
      card: game.card,
      report: game.report,
    })
    let requested = false
    function enableMotion() {
      if (!requested && (s.shake || shakeTest)) {
        requested = true
        void motionPermission().then((result) => {
          setMotion(result === 'Enabled')
          if (shakeTest) game.report('Motion · ' + result)
        })
      }
    }
    function shake(e: DeviceMotionEvent) {
      const direct = e.acceleration?.x != null
      const data = direct ? e.acceleration : e.accelerationIncludingGravity
      if (!data || data.x == null || data.y == null || data.z == null) return
      const blocked = document.hidden || game.busy() || game.opened() || gestures.occupied
      const reading = detector.sample(
        [data.x, data.y, data.z],
        !direct,
        performance.now(),
        s,
        blocked,
      )
      if (shakeTest && !game.busy())
        game.report('Peak ' + reading.magnitude.toFixed(1) + ' / ' + s.sensitivity + ' m/s²')
      if (reading.fire) game.roll()
    }
    function key(e: KeyboardEvent) {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        !gestures.occupied &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault()
        game.audio.unlock()
        if (s.button) game.roll()
      }
    }
    const interrupt = () => {
      gestures.clear()
      game.suspend()
    }
    const visibility = () => {
      if (document.hidden) interrupt()
      else {
        game.outcomes.expire()
        view.resize()
      }
    }
    const lost = (e: Event) => {
      e.preventDefault()
      interrupt()
    }
    const element = canvas.current!
    const observer = new ResizeObserver(() => {
      gestures.clear()
      view.resize()
    })
    observer.observe(surface)
    const unbind = bindGestures(surface, gestures, () => {
      game.audio.unlock()
      if (shakeTest) enableMotion()
    })
    const ac = new AbortController(),
      opt = { signal: ac.signal }
    if (s.shake || shakeTest) window.addEventListener('devicemotion', shake, opt)
    window.addEventListener('keydown', key, opt)
    window.addEventListener('pagehide', interrupt, opt)
    window.addEventListener('blur', interrupt, opt)
    document.addEventListener('visibilitychange', visibility, opt)
    element.addEventListener('webglcontextlost', lost, opt)
    element.addEventListener('webglcontextrestored', view.invalidate, opt)
    return () => {
      ac.abort()
      observer.disconnect()
      unbind()
      game.paint = () => {}
      view.destroy()
    }
  }, [game, shakeTest])
  const hint =
    s.shake && motion
      ? s.tap
        ? 'Shake or tap the die to roll'
        : 'Shake to roll'
      : s.tap
        ? 'Tap the die to roll'
        : s.swipe
          ? 'Swipe the die to roll'
          : ''
  return (
    <main className={'app ' + s.theme}>
      <div className="stage" ref={stage}>
        <canvas
          ref={canvas}
          aria-label={
            game.opened() ? 'Open tray' : game.rolling ? 'Rolling' : 'Die showing ' + game.result
          }
        />
        {failed && (
          <p className="error">Enable hardware acceleration and WebGL 2 to roll the die.</p>
        )}
        {!game.practice && (
          <header>
            <div className="brand">
              <img src="./icons/die.svg" alt="" draggable="false" />
              Dice Roller
            </div>
            <button
              className="sound"
              data-control="sound"
              aria-label={s.sound ? 'Mute sound' : 'Enable sound'}
              onClick={(e) => {
                if (e.detail === 0) game.sound()
              }}
            >
              {s.sound ? <Volume2 /> : <VolumeX />}
            </button>
          </header>
        )}
        {!game.opened() && !failed && (
          <footer>
            {s.button && (
              <button
                className="roll"
                aria-disabled={game.rolling}
                data-control="roll"
                onClick={(e) => {
                  if (!e.detail) {
                    game.audio.unlock()
                    game.roll()
                  }
                }}
              >
                <Dices />
                Roll Dice
              </button>
            )}
            {hint && (
              <div className="hint">
                {s.shake && motion && (
                  <span className="phone">
                    <Smartphone size={15} />
                  </span>
                )}
                {hint}
              </div>
            )}
          </footer>
        )}
        {game.practice && zones && (
          <div className="zones">
            {[...s.mapping].map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
