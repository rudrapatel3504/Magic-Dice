import { writeFileSync } from 'node:fs'
const ring = (count, shape) =>
  Array.from(
    { length: count },
    (_, i) => '<g transform="rotate(' + (360 * i) / count + ')">' + shape + '</g>',
  ).join('')
for (const [name, ink] of [
  ['Red', '#bf1631'],
  ['Blue', '#174294'],
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="1050" viewBox="-250 -350 500 700">
<defs>
 <pattern id="weave" width="18" height="18" patternUnits="userSpaceOnUse">
 <path d="M9 0Q10 8 18 9Q10 10 9 18Q8 10 0 9Q8 8 9 0Z" fill="none" stroke="white" stroke-width="1.3"/>
 </pattern>
 <g id="rose" fill="${ink}" stroke="white">
 <circle r="45" stroke-width="3"/><circle r="41"/>
 ${ring(12, '<ellipse cy="-21" rx="7" ry="17" fill="none" stroke-width="2"/>')}
 <circle r="13"/><circle r="7" fill="white"/>
 </g>
 <g id="vine" fill="none" stroke="white" stroke-width="4">
 <path d="M-188 -184C-203 -78 -82 -132 -52 -236C-37 -295 -129 -322 -131 -269S-64 -249 -86 -270S-113 -249 -97 -254M-206 -190Q-153 -219 -162 -261M-135 -213Q-120 -185 -144 -145"/>
 <path stroke-width="2" d="M-180 -169Q-85 -146 -57 -262M-163 -142Q-172 -198 -205 -209M-167 -121Q-108 -217 -71 -226"/>
 <use href="#rose" transform="translate(-163 -263) scale(.88)"/>
 <use href="#rose" transform="translate(-170 -102) scale(.73)"/>
 <use href="#rose" transform="translate(-174 -33) scale(.56)"/>
 </g>
 <g id="half">
 <use href="#vine"/><use href="#vine" transform="scale(-1 1)"/>
 <g transform="translate(0 -148)" fill="${ink}" stroke="white">
 <circle r="146" stroke-width="3"/><circle r="140" stroke-width="1.7"/>
 ${ring(48, '<path fill="none" stroke-width="1.4" d="M0 -106Q-24 -132 0 -138Q24 -132 0 -106Z"/>')}
 <circle r="112" stroke-width="4"/><circle r="105"/>
 ${ring(16, '<path fill="none" stroke-width="2" d="M0 -26C-40 -70 -5 -104 0 -101C5 -104 40 -70 0 -26ZM0 -96Q-14 -78 0 -57Q14 -78 0 -96" />')}
 <circle r="61" stroke-width="3"/><circle r="55"/>
 <path fill="white" d="M0 -47Q5 -11 44 0Q7 8 0 47Q-7 8 -44 0Q-5 -11 0 -47Z"/>
 <path d="M0 -20L17 0 0 20 -17 0Z"/>
 </g>
 </g>
</defs>
<rect width="500" height="700" x="-250" y="-350" rx="19" fill="#fffdf5"/>
<rect width="452" height="652" x="-226" y="-326" rx="9" fill="${ink}"/>
<rect width="440" height="640" x="-220" y="-320" rx="6" stroke="white" stroke-width="3" fill="url(#weave)"/>
<rect width="427" height="627" x="-213.5" y="-313.5" rx="4" stroke="white" stroke-width="2" fill="none"/>
<use href="#half"/><use href="#half" transform="rotate(180)"/>
<use href="#rose" transform="translate(-99 0) scale(1.24)"/><use href="#rose" transform="translate(99 0) scale(1.24)"/>
</svg>`
  writeFileSync('public/assets/cards/' + name + '.svg', svg)
}
