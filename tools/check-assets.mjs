// Checks the pixel-art rules of the original garden scene and its birds:
// native grid size, shared palette and binary transparency.
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { decodePng, parseHexPalette } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const GRID = { width: 558, height: 314 }
const MAX_COLORS = 48
// The scene palette adds the birds' own colours to the garden's.
const MAX_BIRD_COLORS = 16
// Bird sheets hold 4 × 3 poses; a pose fits within 32 × 24 art pixels at 2 sprite pixels each.
const BIRD_GRID = { columns: 4, rows: 3, maxWidth: 64, maxHeight: 48 }
const birdFolder = 'src/assets/images/birds/'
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
const birdFiles = (await readdir(`${root}${birdFolder}`)).filter((file) => file.endsWith('.png')).sort()
const assets = [
  ...files.map((file) => ({ file: `${folder}${file}`, ...fullScene[file], full: file in fullScene })),
  ...birdFiles.map((file) => ({ file: `${birdFolder}${file}`, bird: true })),
]

const palette = parseHexPalette(await readFile(`${root}tools/garden-source/palette.hex`, 'utf8'))
const birdPalette = parseHexPalette(await readFile(`${root}tools/bird-source/palette.hex`, 'utf8'))
const key = ([r, g, b]) => (r << 16) | (g << 8) | b
const gardenColors = new Set(palette.map(key))
const allowed = new Set([...palette, ...birdPalette].map(key))
let failures = 0

function report(file, problems, summary) {
  if (problems.length) {
    failures++
    console.log(`✗ ${file}\n${problems.map((problem) => `    ${problem}`).join('\n')}`)
  } else console.log(`✓ ${file} (${summary})`)
}

report('tools/garden-source/palette.hex', [
  ...(palette.length > MAX_COLORS ? [`${palette.length} colors, at most ${MAX_COLORS} allowed`] : []),
  ...(gardenColors.size !== palette.length ? ['duplicate colors'] : []),
], `${palette.length} colors`)
report('tools/bird-source/palette.hex', [
  ...(birdPalette.length > MAX_BIRD_COLORS ? [`${birdPalette.length} colors, at most ${MAX_BIRD_COLORS} allowed`] : []),
  ...(allowed.size !== palette.length + birdPalette.length ? ['colors duplicated here or in the garden palette'] : []),
], `${birdPalette.length} colors`)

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
  if (asset.bird) {
    const { columns, rows, maxWidth, maxHeight } = BIRD_GRID
    if (image.width % columns || image.height % rows) problems.push(`not a grid of ${columns} × ${rows} whole-pixel poses`)
    else if (image.width / columns > maxWidth || image.height / rows > maxHeight) {
      problems.push(`poses of ${image.width / columns} × ${image.height / rows}, at most ${maxWidth} × ${maxHeight}`)
    }
  }
  // A cloud cut by the right edge is completed by symmetry, so up to twice the scene width.
  if (!asset.full && !asset.bird && (image.width > GRID.width * 2 || image.height > GRID.height)) {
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
  if (!asset.bird) for (const color of used) if (!gardenColors.has(color)) foreign.add(color)
  if (foreign.size) {
    const sample = [...foreign].slice(0, 5).map((color) => `#${color.toString(16).padStart(6, '0')}`).join(', ')
    problems.push(`${foreign.size} colors outside the palette (${sample}…)`)
  }
  report(asset.file, problems, `${image.width} × ${image.height}, ${used.size} colors`)
}

// Colours drawn at run time (rain, bird shadows) come from the garden palette.
for (const file of ['src/data/garden-layout.ts', 'src/data/bird-sprites.ts']) {
  const literals = [...(await readFile(`${root}${file}`, 'utf8')).matchAll(/'#([0-9a-f]{6})'/gi)].map((match) => match[1].toLowerCase())
  const foreign = literals.filter((color) => !gardenColors.has(parseInt(color, 16)))
  report(file, foreign.length ? [`colors outside the garden palette: ${foreign.map((color) => `#${color}`).join(', ')}`] : [], `${literals.length} colors`)
}

for (const file of missing) report(`${folder}${file}`, ['missing'])
if (!birdFiles.length) report(birdFolder, ['no bird sheets'])

if (failures) {
  console.log(`\n${failures} file(s) break the scene's pixel-art rules.`)
  process.exitCode = 1
}
