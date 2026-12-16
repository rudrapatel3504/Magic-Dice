import * as T from 'three'
import { chamber, height } from './chamber'
import { dispose, pi, ease, clamp } from './materials'
import { makePaper } from './paper'
import { quality, type Settings } from '../store/settings'
import type { Frame } from '../engine/session'
import type { Point } from '../input/gestures'

export class View {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 80)
  private renderer: T.WebGLRenderer
  private parts: ReturnType<typeof chamber>
  private paper: ReturnType<typeof makePaper>
  private width = 1
  private disposed = false
  private w = 1
  private h = 1
  private offset = 0
  private dirty = 0
  constructor(
    private canvas: HTMLCanvasElement,
    private s: Settings,
    private state: () => Frame,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    })
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, [1.15, 1.7, 2.3][quality(s)]),
    )
    this.parts = chamber(this.scene, s, quality(s))
    this.paper = makePaper(this.scene, s, quality(s), this.invalidate)
    this.resize()
  }
  invalidate = () => {
    if (!this.disposed && !this.dirty)
      this.dirty = requestAnimationFrame(() => {
        this.dirty = 0
        this.draw()
      })
  }
  resize() {
    const w = (this.w = this.canvas.clientWidth),
      h = (this.h = this.canvas.clientHeight)
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.offset = this.canvas.offsetTop
    const landscape = h <= 520 && w > h
    const free = landscape
      ? Math.min(h * 0.78, w * 0.5)
      : Math.min(h * 0.647, Math.max(h * 0.48, h * 0.81 - 143))
    this.width = Math.min(w * 0.88, free, 720) * this.s.scale
    this.draw()
  }
  inside = (p: Point) => {
    const radius = this.width / 2,
      a = (this.s.angle * pi) / 180
    if (this.state().open === 1) {
      if (this.state().step > 0 && this.cardHit(p)) return true
      return (
        ((p.x - this.w / 2) / radius) ** 2 + ((p.y - this.h / 2) / (radius * 0.84)) ** 2 <= 1.02
      )
    }
    const dy = Math.max(
      0,
      Math.abs(p.y - this.offset - this.h / 2) - (2.14 * Math.cos(a) * this.width) / 6.4,
    )
    return ((p.x - this.w / 2) / radius) ** 2 + (dy / (radius * Math.sin(a))) ** 2 <= 1.02
  }
  cardHit = (p: Point) => {
    const box = new T.Box3().setFromObject(this.paper.object, true)
    const a = box.min.clone(),
      b = box.max.clone()
    a.z = box.max.z
    b.z = box.min.z
    a.project(this.camera)
    b.project(this.camera)
    const x = this.w / 2,
      y = this.h / 2 + this.offset
    return (
      Math.abs(p.x - x * (1 + (a.x + b.x) / 2)) <=
        Math.max(25, (x * Math.abs(a.x - b.x)) / 2 + 12) &&
      Math.abs(p.y - y + (this.h * (a.y + b.y)) / 4) <=
        Math.max(28, (this.h * Math.abs(a.y - b.y)) / 4 + 14)
    )
  }
  draw = () => {
    if (this.disposed || !this.w || !this.h) return
    const { pose, open, step, twist, flip } = this.state(),
      s = this.s
    const pickup = ease(step),
      shift = ease((open - 0.32) / 0.68)
    const a = ((s.angle + (55 - s.angle) * shift) * pi) / 180
    const center = 1.54 - 1.7 * shift + 2.952 * pickup
    const scale = this.width / 6.4
    const move = this.offset / scale
    const y = center - (move * shift) / Math.cos(a)
    this.camera.position.set(0, y + Math.sin(a) * 20, Math.cos(a) * 20)
    this.camera.lookAt(0, y, 0)
    this.camera.left = -this.w / (2 * scale)
    this.camera.right = -this.camera.left
    this.camera.top = this.h / (2 * scale)
    this.camera.bottom = -this.camera.top
    this.camera.updateProjectionMatrix()
    const { die, shadow, close, contact, cast, lid, top, foot } = this.parts
    die.position.copy(pose.position)
    die.quaternion.copy(pose.rotation)
    const { x, z } = pose.position
    const ratio = s.size / 1.7
    shadow.scale.setScalar(s.size)
    shadow.rotation.y = pose.yaw
    shadow.position.set(x, 0, z)
    close.material.uniforms.alpha.value = 1 - ease((pose.position.y - s.size / 2) / 0.085)
    contact.position.set(x + 0.04, 0.002, z)
    contact.material.opacity = 0.64 - 0.42 * clamp(pose.lift)
    contact.scale.setScalar(ratio)
    cast.position.set(x + 0.45, 0.003, z - 0.32)
    cast.scale.setScalar(ratio)
    const distance = this.w / scale / 2 + 4.5
    lid.rotation.y = (-twist * pi) / 180
    lid.position.set(
      -distance * ease((open - 0.14) / 0.41),
      height + ease((open - 0.07) / 0.36) * 1.8,
      0,
    )
    top.position.set(distance * ease((open - 0.48) / 0.52), ease((open - 0.32) / 0.32) * 1.12, 0)
    top.visible = open < 1
    lid.visible = open < 0.55
    foot.position.y = -pickup * 0.55
    this.paper.update(
      open,
      step,
      flip,
      pi / 2 - a,
      Math.min((this.w * 0.78) / 2.5, (this.h * 0.68) / 3.5) / scale,
    )
    this.renderer.render(this.scene, this.camera)
  }
  destroy() {
    this.disposed = true
    cancelAnimationFrame(this.dirty)
    dispose(this.scene)
    this.renderer.dispose()
  }
}
