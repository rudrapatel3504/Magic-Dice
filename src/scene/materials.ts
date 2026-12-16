import * as T from 'three'
export type Parent = T.Group | T.Scene
export const pi = Math.PI
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const ease = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
export function group(parent: Parent) {
  const g = new T.Group()
  parent.add(g)
  return g
}
export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: Parent,
  geometry: G,
  material: M,
  y = 0,
  order = 0,
) {
  const object = new T.Mesh(geometry, material)
  object.position.y = y
  object.renderOrder = order
  parent.add(object)
  return object
}
export function lathe(
  parent: Parent,
  points: number[][],
  mat: T.Material,
  order = 0,
  segments = 144,
) {
  return mesh(
    parent,
    new T.LatheGeometry(
      points.map(([x, y]) => new T.Vector2(x, y)),
      segments,
    ),
    mat,
    0,
    order,
  )
}
// Surface shaders use display-space art direction, with normals transformed into view space.
export function surface(body: string, color = '#ffffff', alpha = 1, quality = 2) {
  return new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color(color).convertLinearToSRGB() },
      alpha: { value: alpha },
    },
    transparent: alpha !== 1,
    depthWrite: alpha === 1,
    side: T.DoubleSide,
    vertexShader: `
 varying vec3 n; varying vec3 p; varying vec3 v;
 void main(){
   n=normalize(normalMatrix*normal); p=position;v=(modelViewMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*vec4(v,1.);
 }`,
    fragmentShader: `
 varying vec3 n;varying vec3 p;varying vec3 v;
 uniform vec3 tint;uniform float alpha;
 float bell(float x,float w){return exp(-x*x/(w*w));}
 float band(float x,float a,float b,float blur){return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x));}
 float grain(vec2 xy){return fract(52.982*fract(dot(xy,vec2(.06711,.005838))))-.5;}
 void main(){
  vec3 N=normalize(n);vec3 R=reflect(vec3(0,0,-1),N);
  float g=${quality ? 'grain(gl_FragCoord.xy)' : '0.'};
  ${body}
 }`,
  })
}
export function plane(parent: Parent, w: number, h: number, mat: T.Material, y = 0, order = 0) {
  const m = mesh(parent, new T.PlaneGeometry(w, h), mat, y, order)
  m.rotation.x = -pi / 2
  return m
}
export function shade(
  parent: Parent,
  w: number,
  h: number,
  y: number,
  opacity: number,
  color: string,
  sharpness: number,
  res: number,
  order = 0,
) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = res
  const c = canvas.getContext('2d')!
  const grad = c.createRadialGradient(res / 2, res / 2, 0, res / 2, res / 2, res / 2)
  for (let i = 0; i <= 40; i++) {
    const f = i / 40
    grad.addColorStop(
      f,
      'rgba(255,255,255,' + (1 - ease((f - sharpness) / (1 - sharpness))) ** 2 + ')',
    )
  }
  c.fillStyle = grad
  c.fillRect(0, 0, res, res)
  const map = new T.CanvasTexture(canvas)
  return plane(
    parent,
    w,
    h,
    new T.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false }),
    y,
    order,
  )
}
export function dispose(parent: Parent) {
  const resources = new Set<T.Texture | T.Material | T.BufferGeometry>()
  parent.traverse((o) => {
    if (o instanceof T.Mesh) {
      resources.add(o.geometry)
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mat.map) resources.add(mat.map)
        resources.add(mat)
      }
    }
  })
  resources.forEach((r) => r.dispose())
  parent.clear()
}
