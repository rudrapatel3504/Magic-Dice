import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').slice(5))
  .sort()
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync('dist/' + f))
const body = readFileSync('scripts/worker.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  'const version="' +
    hash.update(body).digest('hex').slice(0, 16) +
    '", files=' +
    JSON.stringify(files) +
    ';\n' +
    body,
)
