import { Quaternion, Vector3 } from 'three'
import { orientation, up } from './faces'
import { clamp, ease, pi } from '../scene/materials'
import type { Settings } from '../store/settings'

export interface Pose {
  position: Vector3
  rotation: Quaternion
  yaw: number
  lift: number
}
export function home(s: Settings): Pose {
  return {
    position: new Vector3(0, s.size / 2, 0),
    rotation: orientation(5, -0.54),
    yaw: -0.54,
    lift: 0,
  }
}
export interface Flick {
  x: number
  z: number
  speed: number
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const xAxis = new Vector3(1, 0, 0),
  zAxis = new Vector3(0, 0, 1)
// Distance from the die centre to the floor for an arbitrary rotation of a rounded cube.
export function support(rotation: Quaternion, r: number) {
  const local = up.clone().applyQuaternion(rotation.clone().invert())
  return r + (0.5 - r) * (Math.abs(local.x) + Math.abs(local.y) + Math.abs(local.z))
}
export function trajectory(
  s: Settings,
  from: Pose,
  face: number,
  flick?: Flick,
  rand = Math.random,
) {
  const duration = lerp(s.minRoll, s.maxRoll, rand()) * (s.reduced ? 0.52 : 1)
  const yaw = lerp(0.2, 1.32, rand()) + (Math.floor(rand() * 4) * pi) / 2
  const end = orientation(face, yaw)
  const dir = flick ? Math.atan2(flick.z, flick.x) : rand() * pi * 2
  const axis = new Vector3(Math.sin(dir), rand() - 0.5, -Math.cos(dir)).normalize()
  const spin = lerp(3.4, 5.6, rand()) * (s.reduced ? 0.32 : 1) * pi * 2
  const twist = (rand() - 0.5) * pi * 6
  const bend = (rand() - 0.5) * 0.026
  const bounces = [0, 0.347, 0.599, 0.775, 0.9, 0.968, 1]
  const sounds = bounces.slice(1).map((at, i) => ({ at, power: 0.83 ** (i + 1), wall: false }))
  const power = (s.reduced ? 0.24 : 1) * s.bounce * 0.01 * (0.76 + rand() * 0.34)
  const speed =
    lerp(18, 23, rand()) *
    (flick ? clamp(flick.speed * 0.35 + 0.8) * 1.18 : 1) *
    (s.reduced ? 0.35 : 1)
  const steps = 240,
    limit = 2.953 - s.size * (s.radius + Math.sqrt(3) * (0.5 - s.radius))
  const track: Vector3[] = [from.position.clone()]
  const velocity = new Vector3(Math.cos(dir), 0, Math.sin(dir)).multiplyScalar(speed)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    velocity.applyAxisAngle(up, bend)
    const p = track[i - 1].clone().addScaledVector(velocity, (1 - t) ** 1.6 / steps)
    p.y = 0
    if (p.length() > limit) {
      const normal = p.clone().normalize()
      p.setLength(limit)
      if (normal.dot(velocity) > 0) {
        velocity.reflect(normal).multiplyScalar(0.78)
        sounds.push({ at: t, power: 0.89 * (1 - t), wall: true })
      }
    }
    track.push(p)
  }
  // The shallow dish draws the last short bounces away from the back rim.
  for (let i = 0; i <= steps; i++) {
    const weight = ease((i / steps - 0.47) / 0.5)
    const p = track[i]
    p.z = lerp(p.z, 0.24 + p.z * 0.21, weight)
    p.x *= 1 - 0.41 * weight
  }
  sounds.sort((a, b) => a.at - b.at)
  const pose = home(s)
  return {
    duration,
    sounds,
    sample(time: number): Pose {
      const t = clamp(time),
        i = Math.min(steps - 1, Math.floor(t * steps))
      pose.position.lerpVectors(track[i], track[i + 1], t * steps - i)
      const u = 1 - (1 - t) ** 2.1
      const rot = pose.rotation.setFromAxisAngle(axis, spin * u).multiply(from.rotation)
      rot.multiply(new Quaternion().setFromAxisAngle(zAxis, twist * u))
      // A fixed reference keeps the shortest arc continuous as the residual spin decays.
      const pivot = 0.62
      if (t > pivot) {
        const stop = 1 - (1 - pivot) ** 2.1
        const ref = new Quaternion()
          .setFromAxisAngle(axis, spin * stop)
          .multiply(from.rotation)
          .multiply(new Quaternion().setFromAxisAngle(zAxis, twist * stop))
        const w = ease((t - pivot) / 0.265)
        const delta = (u - stop) * (1 - w)
        const residual = new Quaternion().setFromAxisAngle(axis, spin * delta)
        const other = new Quaternion().setFromAxisAngle(zAxis, twist * delta)
        rot.copy(residual).multiply(ref.slerp(end, w)).multiply(other)
        if (t > 0.885)
          rot.multiply(
            new Quaternion().setFromAxisAngle(
              xAxis,
              (0.098 * Math.sin((t - 0.885) * 93) * (1 - t)) / 0.115,
            ),
          )
      }
      let k = 0
      while (k < bounces.length - 2 && t > bounces[k + 1]) k++
      const fraction = (t - bounces[k]) / (bounces[k + 1] - bounces[k])
      const radius = support(rot, s.radius) * s.size
      pose.lift =
        4 * fraction * (1 - fraction) * Math.min(0.97 * power * 0.52 ** k, 3.52 - radius * 2)
      pose.position.y = radius + pose.lift
      pose.yaw = yaw
      return pose
    },
  }
}
