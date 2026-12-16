import * as T from 'three'
import { ease, group, pi, shade, type Parent } from './materials'
import { type Settings } from '../store/settings'
export const cardURL = (name: string) => import.meta.env.BASE_URL + 'assets/cards/' + name + '.svg'

function texture(id: string, s: Settings, q: number, invalidate: () => void) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = [400, 600, 850][q]),
    h = (canvas.height = w * 1.4)
  const ctx = canvas.getContext('2d')!
  const image = new Image()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = [1, 2, 4][q]
  image.onload = () => {
    ctx.fillStyle = '#fffdf6'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(image, 0, 0, w, h)
    if (s.art === 'Antique') {
      ctx.fillStyle = '#c5832138'
      ctx.fillRect(0, 0, w, h)
    }
    const pixels = ctx.getImageData(0, 0, w, h)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grain = 10 * Math.random() - 7
      for (let j = 0; j < 3; j++) pixels.data[i + j] += grain
    }
    ctx.putImageData(pixels, 0, 0)
    for (const vertical of [true, false]) {
      const grad = vertical
        ? ctx.createLinearGradient(w * 0.475, 0, w * 0.525, 0)
        : ctx.createLinearGradient(0, h * 0.48, 0, h * 0.52)
      for (const [t, c] of [
        [0, '#30200000'],
        [0.42, '#34200619'],
        [0.5, '#38230d42'],
        [0.57, '#ffffff58'],
        [1, '#ffffff00'],
      ] as const)
        grad.addColorStop(t, c)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }
    map.needsUpdate = true
    invalidate()
  }
  image.src = cardURL(id)
  return map
}
export function makePaper(parent: Parent, s: Settings, q: number, invalidate: () => void) {
  const object = group(parent),
    turn = group(object),
    center = group(turn),
    row = group(center)
  const front = new T.MeshLambertMaterial({ map: texture(s.card, s, q, invalidate) })
  const back = new T.MeshLambertMaterial({ map: texture(s.back, s, q, invalidate) })
  const edge = new T.MeshLambertMaterial({ color: '#dfd9cc' })
  const shadow = shade(parent, 2.38, 2.91, -0.201, 0.54, '#263049', 0.28, 128, 1)
  const hinges: T.Group[] = []
  const sign = s.fold === 'Quarter' ? 1 : -1
  const w = 1.25,
    h = 1.75
  for (const y of [-1, 1]) {
    const half = y < 0 ? center : row
    const hinge = group(half)
    hinges.push(hinge)
    for (const x of [-1, 1]) {
      const holder = x === sign ? hinge : half
      const outline = new T.Shape()
      outline.moveTo(0, 0)
      outline.lineTo(w, 0)
      outline.lineTo(w, h - 0.1)
      outline.quadraticCurveTo(w, h, w - 0.1, h)
      outline.lineTo(0, h)
      outline.closePath()
      const geo = new T.ExtrudeGeometry(outline, {
        depth: 0.011,
        bevelEnabled: false,
        curveSegments: 6,
      })
      geo.translate(0, 0, -0.0055)
      // Turn the quadrant in-plane or over its hinge. This keeps winding consistent.
      if (x < 0) geo.rotateY(pi)
      if (y < 0) geo.rotateX(pi)
      const { position, uv, normal } = geo.attributes
      for (let i = 0; i < position.count; i++) {
        uv.setXY(
          i,
          0.5 + (position.getX(i) / (2 * w)) * Math.sign(normal.getZ(i)),
          0.5 + position.getY(i) / (2 * h),
        )
      }
      const faces = geo.groups[0].count
      geo.clearGroups()
      for (let i = 0; i < faces; i += 3) geo.addGroup(i, 3, normal.getZ(i) > 0 ? 0 : 1)
      geo.addGroup(faces, position.count - faces, 2)
      // Coalesce adjacent triangles into a single draw per side.
      const buckets: number[][] = [[], [], []]
      for (const g of geo.groups)
        for (let i = g.start; i < g.start + g.count; i++) buckets[g.materialIndex!].push(i)
      geo.setIndex(buckets.flat())
      geo.clearGroups()
      let start = 0
      buckets.forEach((b, i) => {
        geo.addGroup(start, b.length, i)
        start += b.length
      })
      const panel = new T.Mesh(geo, [front, back, edge])
      holder.add(panel)
    }
  }
  const light = new T.DirectionalLight('#fffdf8', 1.93)
  light.position.set(-3, 7, 5)
  parent.add(light, new T.AmbientLight('#f4f8ff', 1.72))
  function update(open: number, step: number, flip: number, angle: number, scale: number) {
    const pickup = ease(step),
      first = ease(step - 1),
      second = ease(step - 2)
    object.visible = open > 0.24
    shadow.visible = object.visible
    shadow.material.opacity = 0.58 - 0.27 * pickup
    shadow.position.y = -0.201 - 0.55 * pickup
    shadow.scale.setScalar(s.paper * (1 + 1.05 * pickup))
    object.position.y = -0.178 + pickup * 2.97
    object.rotation.order = 'YXZ'
    object.rotation.set(
      -pi / 2 + pickup * angle,
      0,
      0.135 * (1 - pickup) + 0.045 * Math.sin(step * pi),
      'YXZ',
    )
    turn.rotation.y = pi * flip
    object.scale.setScalar(s.paper + (scale - s.paper) * pickup)
    center.position.set(((sign * w) / 2) * (1 - second), (h / 2) * (1 - first), 0)
    row.rotation.x = pi * (1 - first)
    row.position.z = 0.052 * (1 - first)
    for (const hinge of hinges) {
      hinge.rotation.y = -sign * pi * (1 - second)
      hinge.position.z = 0.017 * (1 - second)
    }
  }
  return { update, object }
}
