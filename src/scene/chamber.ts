import * as T from 'three'
import { group, lathe, mesh, pi, shade, surface, type Parent } from './materials'
import { makeDie } from './die'
import type { Settings } from '../store/settings'

export const height = 3.73
export function chamber(root: Parent, s: Settings, q: number) {
  const n = [88, 144, 192][q],
    res = [64, 192, 384][Math.min(q, ['Low', 'Medium', 'High'].indexOf(s.shadow))]
  const top = group(root),
    lid = group(root),
    foot = group(root)
  const light = (s.light / 100).toFixed(2)
  const metal = (color: string, brightness = 1) =>
    surface(
      `
 float x=N.x;
 float sheen=.82-.08*x+.18*bell(x+.49,.25)-.19*bell(x+.86,.12)+.14*bell(x-.64,.15)-.18*bell(x-.93,.08)+.07*bell(x+.13,.14);
 float bright=mix(sheen,1.04,smoothstep(.0,.65,N.y));
 bright*=1.+.38*min(N.y+.18,0.);
 vec3 col=tint*bright*vec3(.96,.99,1.025);
 col+=vec3(.24)*bell(N.y-.42,.17)+.026*bell(x-.69,.05)+.024*g;
 gl_FragColor=vec4(col*${((brightness * s.light) / 100).toFixed(2)},1.);
 `,
      color,
      1,
      q,
    )
  const white = metal(s.base)
  const blue = metal('#2171ff', 1.18)
  const steel = metal('#9cb2cf')
  const dark = s.theme === 'Midnight'
  shade(foot, 10, 9.1, -0.651, 0.23, '#183c77', 0.37, res).position.x = 0.38
  shade(foot, 8.25, 7.65, -0.65, 0.41, '#143365', 0.64, res).position.x = 0.09
  shade(foot, 6.88, 6.85, -0.648, 0.58, '#152955', 0.84, res)
  shade(foot, 12, 7.55, -0.652, 0.22, '#32609e', 0.24, res).position.set(1.8, -0.652, -0.56)
  lathe(
    foot,
    [
      [0, -0.645],
      [2.93, -0.645],
      [3.06, -0.6],
      [3.13, -0.53],
      [3.14, -0.48],
      [3.12, -0.45],
      [0, -0.45],
    ],
    steel,
    0,
    n,
  )
  lathe(
    foot,
    [
      [3, -0.56],
      [3.13, -0.51],
      [3.19, -0.45],
      [3.19, -0.405],
      [3.175, -0.394],
      [3.02, -0.39],
    ],
    white,
    0,
    n,
  )
  lathe(
    foot,
    [
      [3, -0.414],
      [3.17, -0.414],
      [3.187, -0.392],
      [3.187, -0.323],
      [3.18, -0.315],
      [3, -0.315],
    ],
    blue,
    0,
    n,
  )
  lathe(
    foot,
    [
      [0, -0.326],
      [3.175, -0.326],
      [3.207, -0.299],
      [3.215, -0.26],
      [3.215, -0.085],
      [3.205, -0.045],
      [3.18, -0.018],
      [3.15, -0.009],
      [3.046, -0.009],
      [3.01, -0.04],
      [2.98, -0.21],
      [0, -0.21],
    ],
    white,
    0,
    n,
  )
  const floor = (parent: T.Group, y: number, r: number, lower = false) => {
    const m = mesh(
      parent,
      new T.CircleGeometry(r, n),
      surface(
        `
   float d=length(p.xy)/${r.toFixed(3)};
   float edge=smoothstep(.68,1.,d);
   vec3 col=mix(tint,vec3(1.),.32)*(.993-p.x*.026-.061*p.y/3.);
   col-=edge*vec3(.106,.086,.058)+.11*pow(d,25.);
   col+=.044*bell(d-.933,.021)+g*.022;
   gl_FragColor=vec4(col*${light},1.);
  `,
        lower ? '#b5c9e6' : s.base,
        1,
        q,
      ),
      y,
    )
    m.rotation.x = -pi / 2
  }
  floor(foot, -0.205, 3, true)
  lathe(
    top,
    [
      [0, -0.09],
      [3, -0.09],
      [3.04, -0.05],
      [3.04, -0.012],
      [3.03, -0.002],
      [2.92, -0.002],
      [0, -0.012],
    ],
    white,
    0,
    n,
  )
  floor(top, 0, 3.018)
  const die = makeDie(top, s, q)
  const contact = shade(top, 3.32, 3.1, 0.002, 0.64, '#263557', 0.25, res, 1)
  const cast = shade(top, 5.2, 3.76, 0.003, 0.38, '#3a5274', 0.15, res, 1)
  const shadow = group(top)
  // Rounded contact patch under a resting face.
  const close = mesh(
    shadow,
    new T.PlaneGeometry(1.45, 1.45),
    surface(
      `
  vec2 d=abs(p.xy)-vec2(.345);
  float a=length(max(d,0.))+min(max(d.x,d.y),0.);
  gl_FragColor=vec4(.10,.14,.22,.62*(1.-smoothstep(.07,.25,a))*alpha);
 `,
      '#ffffff',
      0.99,
    ),
    0.005,
    2,
  )
  close.rotation.x = -pi / 2
  const density = 0.15 + (100 - s.glass) * 0.054
  const crystal = surface(
    `
  float x=N.x;
  float f=abs(N.z);
  float rim=pow(1.-f,3.);
  float panel=band(x,-.867,-.707,.014)*(.67+.33*bell(x+.71,.095))
             +band(x,.763,.842,.009)*.76
             +band(x,-.64,-.609,.006)*.48
             +band(x,.9,.927,.004)*.57;
  float shine=bell(x+.94,.018)+.87*bell(x-.965,.009)+.76*bell(x+.905,.005);
  float depth=bell(x-.988,.009)+bell(x+.99,.008);
  float y=p.y/3.73;
  float a=.038+.057*abs(x)+rim*.39+.13*bell(y,.085);
  vec3 col=mix(vec3(.6,.818,1.),vec3(.145,.38,.64),rim);
  float reflection=panel*(.17+.4*pow(y,2.))+.64*shine+.2*bell(x+.35,.19)*pow(y,3.);
  ${q > 0 ? 'reflection+=.11*band(y+.36*x,.7,1.02,.08)*band(x,-.8,-.27,.014)+.095*band(x,.49,.69,.02)*y;' : ''}
  col=mix(col,vec3(1.),smoothstep(.0,.24,reflection));
  col=mix(col,vec3(.12,.29,.51),depth*.82);
  a+=reflection+depth*.44;
  if(!gl_FrontFacing){a*=.39;col=mix(col,vec3(.53,.72,.93),.42);}
  gl_FragColor=vec4(col,clamp(a*alpha,0.,1.));
 `,
    '#fff',
    density === 1 ? 0.999 : density,
    q,
  )
  // A separate profile models the polished edges and their internal reflection bands.
  const edge = surface(
    `
  float h=clamp((p.y+.02)/.17,0.,1.);
  float x=p.x/3.15;
  float side=abs(N.z);
  float spec=bell(x+.64,.115)+bell(x-.74,.17)+bell(x+.935,.025);
  float k=.5+.3*sin(h*13.+side*4.+x*3.)+.25*cos(16.*x+side*4.);
  float mid=.47+.28*k+.33*N.y+.29*spec;
  vec3 col=mix(vec3(.055,.23,.43),vec3(.89,.974,1.),clamp(mid,0.,1.));
  float glint=max(bell(h-.83,.1),bell(h-.23,.075));
  col+=.46*glint+.18*spec;
  gl_FragColor=vec4(col,clamp(alpha*(.70+.19*spec+.15*glint),0.,1.));
 `,
    '#fff',
    0.92,
    q,
  )
  const lip = (parent: T.Group, y: number, order: number) => {
    const b = lathe(
      parent,
      [
        [3.008, 0.008],
        [3.087, 0.008],
        [3.112, 0.021],
        [3.124, 0.048],
        [3.124, 0.093],
        [3.113, 0.12],
        [3.089, 0.131],
        [3.008, 0.131],
        [2.98, 0.12],
        [2.97, 0.098],
        [2.97, 0.033],
        [2.989, 0.011],
        [3.008, 0.008],
      ],
      edge,
      order,
      n,
    )
    b.position.y = y
  }
  lip(top, 0, 4)
  lathe(
    top,
    [
      [3.08, 0.088],
      [3.08, height - 0.05],
    ],
    crystal,
    5,
    n,
  )
  const ring = (
    parent: T.Group,
    r: number,
    y: number,
    w: number,
    color: string,
    opacity: number,
    order: number,
  ) => {
    const m = mesh(
      parent,
      new T.TorusGeometry(r, w, 8, n),
      new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
      y,
      order,
    )
    m.rotation.x = pi / 2
  }
  ring(top, 3.078, 0.15, 0.014, '#f5ffff', 0.94, 6)
  ring(top, 3.045, 0.015, 0.018, '#597ea4', 0.74, 6)
  lid.position.y = height
  ring(top, 3.068, height - 0.093, 0.025, '#74a2cc', 0.62, 6)
  ring(top, 3.072, height - 0.069, 0.015, '#fff', 0.93, 6)
  lip(lid, -0.059, 8)
  const cap = mesh(
    lid,
    new T.CircleGeometry(3.05, n),
    surface(
      `
 float x=p.x+p.y*.43;
 float d=length(p.xy);
 float spec=.34*band(x,-2.17,-1.19,.08)+.17*band(x,-1.03,-.78,.028)+.23*band(x,1.55,2.49,.09);
 float alpha1=.095+.22*smoothstep(2.4,3.,d)+spec;
 gl_FragColor=vec4(mix(vec3(.62,.82,1.),vec3(1.),min(1.,spec*4.)),alpha*alpha1);
 `,
      '#fff',
      density === 1 ? 0.999 : density,
    ),
    0.043,
    7,
  )
  cap.rotation.x = -pi / 2
  ring(lid, 3.056, 0.068, 0.019, '#ffffff', 0.99, 9)
  ring(lid, 2.977, 0.043, 0.013, dark ? '#bddaff' : '#6891b4', 0.56, 9)
  ring(lid, 2.949, 0.037, 0.012, '#ffffff', 0.94, 9)
  ring(lid, 3.108, -0.043, 0.01, '#4275ac', 0.8, 9)
  for (const angle of [0, pi]) {
    const mark = mesh(
      lid,
      new T.TorusGeometry(3.121, 0.022, 6, 14, 0.155),
      new T.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
      0.012,
      10,
    )
    mark.rotation.set(pi / 2, 0, angle + 1.27)
  }
  return { top, lid, die, foot, shadow, close, contact, cast }
}
