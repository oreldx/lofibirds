// Rebuild with: node tools/build-bird-assets.mjs [--new-palette] [--out <folder>]
// --out writes the sheets elsewhere, for review, and skips src/data/bird-sprites.ts.
// Reduces the bird sprite sheets to half a garden art pixel per sprite pixel,
// at their real relative sizes, with binary transparency and the scene palette:
// the garden colours plus a few colours of the birds' own. No image dependency.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { decodePng, encodeIndexedPng, parseHexPalette } from './lib/png.mjs'
import { distance, fromOklab, toOklab } from './lib/oklab.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = `${root}tools/bird-source/`
const gardenPalettePath = `${root}tools/garden-source/palette.hex`
const birdPalettePath = `${root}tools/bird-source/palette.hex`
const outArg = process.argv.indexOf('--out')
const output = outArg > 0 ? `${process.argv[outArg + 1].replace(/\/?$/, '/')}` : `${root}src/assets/images/birds/`

// Sprite pixels per garden art pixel.
const SCALE = 2
const COLUMNS = 4
const ROWS = 3
const ALPHA_THRESHOLD = 128
// Share of a sprite pixel that must be covered by the bird for it to be opaque.
const COVERAGE = 0.45
// Small dark details (eye, beak, outline) would fade into the mean colour: a
// sprite pixel at least DARK_SHARE dark takes the colour of its dark part.
const DARK_LIGHTNESS = 0.22
const DARK_SHARE = 0.3
// The scene palette holds at most 64 colours: 48 for the garden, 16 for birds.
const MAX_BIRD_COLORS = 16
const COLORS_PER_BIRD = 4
// A bird pixel farther than this (OKLab) from every palette colour asks for one of its own.
const POOR_MATCH = 0.05
// A new colour must cover at least this share of the bird's pixels.
const MIN_SHARE = 0.01
const MIN_DISTANCE = 0.03
// Garden palette colour of the opaque contact shadow under each bird's feet.
const SHADOW_COLOR = '412a13'
// Bird length, beak to tail in the first pose, in garden art pixels. Mirrored
// birds face left in the scene.
// About 1.35 art pixels per centimetre of real bird: 14–15 cm passerines, 25 cm blackbird.
const BIRDS = [
  { id: 'rouge-gorge', file: 'rouge-gorge-spritesheet.png', length: 19 },
  { id: 'pinson-des-arbres', file: 'pinson-des-arbres-spritesheet.png', length: 20 },
  { id: 'mesange-charbonniere', file: 'mesange-charbonniere-spritesheet.png', length: 19 },
  { id: 'moineau-domestique', file: 'moineau-domestique-spritesheet.png', length: 20, mirrored: true },
  // The source's warm rim light reads as orange speckles on a black bird: its
  // plumage turns neutral, keeping the beak (more saturated) and the legs (lower).
  { id: 'merle-noir', file: 'merle-noir-spritesheet.png', length: 30, mirrored: true, neutral: { maxChroma: 0.09, above: 0.75 } },
]

/** Splits a sheet into its poses, as fractional source rectangles. */
function cells(image) {
  const width = image.width / COLUMNS, height = image.height / ROWS
  return Array.from({ length: COLUMNS * ROWS }, (_, n) => ({
    x: (n % COLUMNS) * width, y: Math.floor(n / COLUMNS) * height, width, height,
  }))
}

/** Opaque bounds of a source rectangle, relative to its origin. */
function bounds(image, cell) {
  let left = Infinity, top = Infinity, right = -1, bottom = -1
  for (let y = Math.ceil(cell.y); y < cell.y + cell.height; y++) {
    for (let x = Math.ceil(cell.x); x < cell.x + cell.width; x++) {
      if (image.pixels[(y * image.width + x) * 4 + 3] < ALPHA_THRESHOLD) continue
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
  }
  return { left: left - cell.x, top: top - cell.y, right: right + 1 - cell.x, bottom: bottom + 1 - cell.y }
}

/**
 * Area-samples one pose: each sprite pixel is opaque when the bird covers at
 * least COVERAGE of it, and takes the mean OKLab colour of the opaque source
 * pixels it covers, or of their dark part. Returns OKLab colours, or null for transparent pixels.
 */
function sample(image, cell, frame, scale) {
  const out = []
  for (let ty = 0; ty < frame.height; ty++) {
    for (let tx = 0; tx < frame.width; tx++) {
      const x0 = cell.x + frame.left + tx / scale, x1 = x0 + 1 / scale
      const y0 = cell.y + frame.top + ty / scale, y1 = y0 + 1 / scale
      let covered = 0, dark = 0
      const sum = [0, 0, 0], darkSum = [0, 0, 0]
      for (let y = Math.floor(y0); y < y1; y++) {
        const h = Math.min(y + 1, y1) - Math.max(y, y0)
        for (let x = Math.floor(x0); x < x1; x++) {
          if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue
          const at = (y * image.width + x) * 4
          if (image.pixels[at + 3] < ALPHA_THRESHOLD) continue
          const w = (Math.min(x + 1, x1) - Math.max(x, x0)) * h
          const lab = toOklab(image.pixels[at], image.pixels[at + 1], image.pixels[at + 2])
          covered += w
          for (let c = 0; c < 3; c++) sum[c] += lab[c] * w
          if (lab[0] < DARK_LIGHTNESS) {
            dark += w
            for (let c = 0; c < 3; c++) darkSum[c] += lab[c] * w
          }
        }
      }
      if (covered * scale * scale < COVERAGE) out.push(null)
      else if (dark >= DARK_SHARE * covered) out.push(darkSum.map((v) => v / dark))
      else out.push(sum.map((v) => v / covered))
    }
  }
  return out
}

/**
 * Removes the hue of weakly coloured pixels above a share of the frame height,
 * for plumage that must stay neutral.
 */
function neutralize(frame, width, height, { maxChroma, above }) {
  return frame.map((lab, i) => {
    if (!lab || Math.floor(i / width) >= above * height || Math.hypot(lab[1], lab[2]) >= maxChroma) return lab
    return [lab[0], 0, 0]
  })
}

/** Removes opaque pixels with no opaque neighbour above, below or beside them. */
function despeckle(frame, width) {
  const opaque = (x, y) => x >= 0 && x < width && y >= 0 && frame[y * width + x] !== undefined && frame[y * width + x] !== null
  return frame.map((lab, i) => {
    const x = i % width, y = Math.floor(i / width)
    return lab && (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) ? lab : null
  })
}

const nearest = (lab, labs) => {
  let best = 0
  for (let c = 1; c < labs.length; c++) if (distance(lab, labs[c]) < distance(lab, labs[best])) best = c
  return best
}

/**
 * Picks up to COLORS_PER_BIRD colours for the bird pixels the palette matches
 * poorly: k-means over those pixels, seeded with the worst match each time.
 */
function extraColors(pixels, labs) {
  const poor = pixels.filter((lab) => distance(lab, labs[nearest(lab, labs)]) > POOR_MATCH ** 2)
  if (!poor.length) return []
  const centers = []
  while (centers.length < COLORS_PER_BIRD) {
    const all = [...labs, ...centers]
    let worst, worstDistance = POOR_MATCH ** 2
    for (const lab of poor) {
      const d = distance(lab, all[nearest(lab, all)])
      if (d > worstDistance) { worst = lab; worstDistance = d }
    }
    if (!worst) break
    centers.push(worst)
    for (let round = 0; round < 20; round++) {
      const sums = centers.map(() => [0, 0, 0, 0])
      for (const lab of poor) {
        const all = [...labs, ...centers]
        const k = nearest(lab, all) - labs.length
        if (k < 0) continue
        for (let c = 0; c < 3; c++) sums[k][c] += lab[c]
        sums[k][3]++
      }
      sums.forEach((s, k) => { if (s[3]) centers[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
    }
  }
  // Drop colours that ended up nearly unused or too close to another.
  const counts = centers.map(() => 0)
  for (const lab of pixels) {
    const k = nearest(lab, [...labs, ...centers]) - labs.length
    if (k >= 0) counts[k]++
  }
  return centers.filter((c, k) => counts[k] >= MIN_SHARE * pixels.length && labs.every((l) => distance(l, c) >= MIN_DISTANCE ** 2))
}

const gardenPalette = parseHexPalette(await readFile(gardenPalettePath, 'utf8'))
const newPalette = process.argv.includes('--new-palette') || !existsSync(birdPalettePath)
let birdPalette = newPalette ? [] : parseHexPalette(await readFile(birdPalettePath, 'utf8'))

const reduced = []
for (const bird of BIRDS) {
  const image = decodePng(await readFile(`${source}${bird.file}`))
  const poses = cells(image)
  const first = bounds(image, poses[0])
  const scale = bird.length * SCALE / (first.right - first.left)
  // One crop for every pose, so the bird stays in place from pose to pose.
  const all = poses.map((cell) => bounds(image, cell))
  const left = Math.min(...all.map((b) => b.left)), top = Math.min(...all.map((b) => b.top))
  const frame = {
    left, top,
    width: Math.ceil((Math.max(...all.map((b) => b.right)) - left) * scale),
    height: Math.ceil((Math.max(...all.map((b) => b.bottom)) - top) * scale),
  }
  const frames = poses.map((cell) => {
    const pixels = despeckle(sample(image, cell, frame, scale), frame.width)
    return bird.neutral ? neutralize(pixels, frame.width, frame.height, bird.neutral) : pixels
  })
  if (newPalette) {
    const labs = [...gardenPalette, ...birdPalette].map((rgb) => toOklab(...rgb))
    const extras = extraColors(frames.flat().filter(Boolean), labs)
    birdPalette.push(...extras.map(fromOklab))
    console.log(`${bird.id}: ${extras.length} colours of its own`, extras.map((lab) => fromOklab(lab).map((c) => c.toString(16).padStart(2, '0')).join('')).join(' '))
  }
  reduced.push({ ...bird, frame, frames })
}
// Over budget, the two closest bird colours merge into their mean until the palette fits.
while (birdPalette.length > MAX_BIRD_COLORS) {
  const labs = birdPalette.map((rgb) => toOklab(...rgb))
  let pair = [0, 1]
  for (let i = 0; i < labs.length; i++) {
    for (let j = i + 1; j < labs.length; j++) if (distance(labs[i], labs[j]) < distance(labs[pair[0]], labs[pair[1]])) pair = [i, j]
  }
  const [i, j] = pair
  console.log(`merging #${birdPalette[i].map((c) => c.toString(16).padStart(2, '0')).join('')} and #${birdPalette[j].map((c) => c.toString(16).padStart(2, '0')).join('')}`)
  birdPalette[i] = fromOklab(labs[i].map((v, c) => (v + labs[j][c]) / 2))
  birdPalette.splice(j, 1)
}
if (newPalette) {
  await mkdir(`${root}tools/bird-source/`, { recursive: true })
  await writeFile(birdPalettePath, birdPalette.map((rgb) => rgb.map((c) => c.toString(16).padStart(2, '0')).join('')).join('\n') + '\n')
}

const palette = [...gardenPalette, ...birdPalette]
if (!gardenPalette.some((rgb) => rgb.map((c) => c.toString(16).padStart(2, '0')).join('') === SHADOW_COLOR)) {
  throw new Error(`Shadow colour #${SHADOW_COLOR} is not in the garden palette`)
}
const labs = palette.map((rgb) => toOklab(...rgb))
const colors = [[0, 0, 0, 0], ...palette.map((rgb) => [...rgb, 255])]
await mkdir(output, { recursive: true })
for (const bird of reduced) {
  const { width, height } = bird.frame
  const sheet = Buffer.alloc(width * COLUMNS * height * ROWS)
  bird.frames.forEach((frame, n) => {
    const ox = (n % COLUMNS) * width, oy = Math.floor(n / COLUMNS) * height
    frame.forEach((lab, i) => {
      if (lab) sheet[(oy + Math.floor(i / width)) * width * COLUMNS + ox + (i % width)] = nearest(lab, labs) + 1
    })
  })
  await writeFile(`${output}${bird.id}.png`, encodeIndexedPng(width * COLUMNS, height * ROWS, sheet, colors))
  // The feet are the opaque pixels of the first pose's bottom three rows.
  const feet = bird.frames[0].flatMap((lab, i) => lab && Math.floor(i / width) >= height - 3 ? [i % width] : [])
  bird.feet = { x: (Math.min(...feet) + Math.max(...feet) + 1) / 2 / width, width: (Math.max(...feet) - Math.min(...feet) + 1) / width }
  console.log(`${bird.id}: poses of ${width} × ${height} sprite pixels (${width / SCALE} × ${height / SCALE} art pixels)`)
}

const round = (value) => Number(value.toFixed(3))
const variable = (id) => id.replace(/-(\w)/g, (_, c) => c.toUpperCase())
if (outArg < 0) {
  await writeFile(`${root}src/data/bird-sprites.ts`, `// Generated by tools/build-bird-assets.mjs; do not edit.
${reduced.map((bird) => `import ${variable(bird.id)}Url from '../assets/images/birds/${bird.id}.png'`).join('\n')}

/** Sprite pixels per garden art pixel. */
export const birdSpriteScale = ${SCALE}

/** Garden palette colour of the contact shadow under the feet. */
export const birdShadowColor = '#${SHADOW_COLOR}'

/**
 * Sheets of ${COLUMNS * ROWS} poses on a ${COLUMNS} × ${ROWS} grid. Frame sizes are in sprite pixels; the
 * bottom edge of a frame is where the bird stands. \`feet\` gives the centre and
 * width of its feet in the first pose, as fractions of the unmirrored frame width.
 */
export const birdSprites = {
${reduced.map((bird) => `  '${bird.id}': { url: ${variable(bird.id)}Url, frameWidth: ${bird.frame.width}, frameHeight: ${bird.frame.height}, mirrored: ${!!bird.mirrored}, feet: { x: ${round(bird.feet.x)}, width: ${round(bird.feet.width)} } },`).join('\n')}
} as const
`)
}
