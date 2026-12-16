import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { faces, up } from '../engine/faces'
import { group, mesh, pi, surface, type Parent } from './materials'
import type { Settings } from '../store/settings'

export function makeDie(parent: Parent, s: Settings, q: number) {
  const die = group(parent),
    r = s.radius,
    edge = 0.5 - r
  const shell = new RoundedBoxGeometry(1, 1, 1, 4 + q * 2, r)
  const pos = shell.attributes.position
  // Replace the planar patches with perforated faces and true concave cups.
  const indices: number[] = []
  for (let i = 0; i < pos.count; i += 3) {
    const normal = new T.Vector3().fromBufferAttribute(shell.attributes.normal, i)
    if (
      ![i, i + 1, i + 2].every(
        (j) => Math.abs(normal.dot(new T.Vector3().fromBufferAttribute(pos, j)) - 0.5) < 1e-6,
      )
    )
      indices.push(i, i + 1, i + 2)
  }
  shell.setIndex(indices)
  const white: T.BufferGeometry[] = [shell.toNonIndexed()],
    dark: T.BufferGeometry[] = []
  const profile = (pts: number[][]) =>
    new T.LatheGeometry(
      pts.map(([x, y]) => new T.Vector2(x, y)),
      24 + q * 8,
    )
      .rotateX(pi / 2)
      .toNonIndexed()
  const rim = profile([
    [0.087, 0],
    [0.083, -0.0005],
    [0.078, -0.004],
    [0.074, -0.01],
    [0.073, -0.014],
  ])
  const cup = profile([
    [0.0732, -0.013],
    [0.069, -0.019],
    [0.055, -0.026],
    [0.035, -0.031],
    [0, -0.034],
  ])
  const z = new T.Vector3(0, 0, 1)
  for (const [i, axis] of faces.entries()) {
    const count = i + 1
    const shape = new T.Shape(
      [
        [-edge, -edge],
        [edge, -edge],
        [edge, edge],
        [-edge, edge],
      ].map(([x, y]) => new T.Vector2(x, y)),
    )
    const transform = new T.Quaternion().setFromUnitVectors(z, axis)
    if (axis === up) transform.multiply(new T.Quaternion().setFromAxisAngle(z, pi / 2))
    const points: number[][] = []
    const d = 0.232
    if (count % 2) points.push([0, 0])
    if (count > 1) points.push([-d, d], [d, -d])
    if (count > 3) points.push([-d, -d], [d, d])
    if (count === 6) points.push([-d, 0], [d, 0])
    for (const [x, y] of points) {
      const hole = new T.Path()
      hole.absarc(x, y, 0.087, 0, 2 * pi, true)
      shape.holes.push(hole)
      white.push(rim.clone().translate(x, y, 0.5).applyQuaternion(transform))
      dark.push(cup.clone().translate(x, y, 0.5).applyQuaternion(transform))
    }
    white.push(
      new T.ShapeGeometry(shape, 12 + q * 4)
        .translate(0, 0, 0.5)
        .applyQuaternion(transform)
        .toNonIndexed(),
    )
  }
  const material = (pip: boolean) =>
    surface(
      `
  vec3 key=normalize(vec3(-.73,.68,.39));
  float diff=dot(N,key);
  float soft=.843+.186*diff+.045*N.y;
  float bevel=pow(1.-max(N.z,0.),3.);
  float gloss=pow(max(dot(R,key),0.),34.)+.65*pow(max(dot(R,normalize(vec3(.92,.24,-.45))),0.),60.);
  float ao=1.-.12*smoothstep(.15,.7,-v.y);
  vec3 col=tint*soft*vec3(.981,.996,1.04);
  col+=vec3(1.,.96,.9)*max(diff,0.)*.033;
  col-=.035*smoothstep(.76,.94,N.y)*(.8+.25*v.x);
  col+=vec3(.13,.17,.185)*bevel + .055*max(0.,-N.y);
  col+=${s.material === 'Matte' ? '0.09' : '0.42'}*gloss;
  ${s.material === 'Pearl' ? 'col+=vec3(.1,.05,.18)*(1.-N.z);' : ''}
  ${pip ? 'col=tint*(.42+.56*diff)+.12*gloss+.095*max(-N.y,0.)+vec3(.00,.003,.012);' : ''}
  gl_FragColor=vec4(col*ao*${(s.light / 100).toFixed(2)}+g*.016,1.);
 `,
      pip ? s.pip : s.die,
      1,
      q,
    )
  mesh(die, mergeGeometries(white), material(false))
  mesh(die, mergeGeometries(dark), material(true))
  die.scale.setScalar(s.size)
  return die
}
