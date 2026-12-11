// Checks the pixel-art rules of the original garden scene: native grid size,
// shared palette and binary transparency. The bird sprites do not follow these
// rules yet and are not checked.
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { decodePng, parseHexPalette } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const GRID = { width: 558, height: 314 }
const MAX_COLORS = 48
const ATLAS_COLUMNS = 4
const folder = 'src/assets/images/garden/'

// Full-scene images match the grid, or a 4 × 4 atlas of it; clouds are cut from it.
const fullScene = {
  'still.png': { opaque: true, columns: 1 },
  'sky.png': { opaque: true, columns: 1 },
  'background.png': { columns: ATLAS_COLUMNS },
  'foreground.png': { columns: ATLAS_COLUMNS },
}
const files = (await readdir(`${root}${folder}`)).filter((file) => file.endsWith('.png')).sort()
const missing = Object.keys(fullScene).filter((file) => !files.includes(file))
const assets = files.map((file) => ({ file: `${folder}${file}`, ...fullScene[file], full: file in fullScene }))

const palette = parseHexPalette(await readFile(`${root}tools/garden-source/palette.hex`, 'utf8'))
const allowed = new Set(palette.map(([r, g, b]) => (r << 16) | (g << 8) | b))
let failures = 0

function report(file, problems, summary) {
  if (problems.length) {
    failures++
    console.log(`✗ ${file}\n${problems.map((problem) => `    ${problem}`).join('\n')}`)
  } else console.log(`✓ ${file} (${summary})`)
}

report('tools/garden-source/palette.hex', [
  ...(palette.length > MAX_COLORS ? [`${palette.length} colors, at most ${MAX_COLORS} allowed`] : []),
  ...(allowed.size !== palette.length ? ['duplicate colors'] : []),
], `${palette.length} colors`)

for (const asset of assets) {
  const problems = []
  let image
  try {
    image = decodePng(await readFile(`${root}${asset.file}`))
  } catch (error) {
    report(asset.file, [error.message])
    continue
  }
  const width = GRID.width * (asset.columns ?? 1), height = GRID.height * (asset.columns ?? 1)
  if (asset.full && (image.width !== width || image.height !== height)) {
    problems.push(`${image.width} × ${image.height}, expected ${width} × ${height}`)
  }
  // A cloud cut by the right edge is completed by symmetry, so up to twice the scene width.
  if (!asset.full && (image.width > GRID.width * 2 || image.height > GRID.height)) {
    problems.push(`${image.width} × ${image.height} is larger than the scene allows`)
  }
  let partial = 0, transparent = 0
  const foreign = new Set()
  const used = new Set()
  for (let i = 0; i < image.pixels.length; i += 4) {
    const alpha = image.pixels[i + 3]
    if (alpha === 0) { transparent++; continue }
    if (alpha !== 255) partial++
    const color = image.pixels.readUIntBE(i, 3)
    used.add(color)
    if (!allowed.has(color)) foreign.add(color)
  }
  if (partial) problems.push(`${partial} semi-transparent pixels; transparency must be all or nothing`)
  if (asset.opaque && transparent) problems.push(`${transparent} transparent pixels in an opaque image`)
  if (foreign.size) {
    const sample = [...foreign].slice(0, 5).map((color) => `#${color.toString(16).padStart(6, '0')}`).join(', ')
    problems.push(`${foreign.size} colors outside the palette (${sample}…)`)
  }
  report(asset.file, problems, `${image.width} × ${image.height}, ${used.size} colors`)
}

for (const file of missing) report(`${folder}${file}`, ['missing'])

if (failures) {
  console.log(`\n${failures} file(s) break the garden pixel-art rules.`)
  process.exitCode = 1
}
