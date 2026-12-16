import { Resvg } from '@resvg/resvg-js'
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync('public/icons/die.svg', 'utf8')
for (const size of [192, 512, 'maskable']) {
  const svg = src
    .replace(
      '64 64">',
      '64 64"><rect width="64" height="64" fill="#edf6ff"/><g transform="translate(32 32) scale(' +
        (size === 'maskable' ? 0.74 : 0.82) +
        ') translate(-32 -32)">',
    )
    .replace('</svg>', '</g></svg>')
  writeFileSync(
    'public/icons/' + size + '.png',
    new Resvg(svg, { fitTo: { mode: 'width', value: Number(size) || 512 } }).render().asPng(),
  )
}
