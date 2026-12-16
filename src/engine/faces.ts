import { Vector3, Quaternion } from 'three'
export const up = new Vector3(0, 1, 0)
export const faces = [
  new Vector3(1, 0, 0),
  new Vector3(0, -1, 0),
  new Vector3(0, 0, 1),
  new Vector3(0, 0, -1),
  up,
  new Vector3(-1, 0, 0),
]
export const orientation = (face: number, yaw: number) =>
  new Quaternion()
    .setFromAxisAngle(up, yaw)
    .multiply(new Quaternion().setFromUnitVectors(faces[face - 1], up))
