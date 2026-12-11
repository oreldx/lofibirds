// Rebuild with: node tools/build-garden-assets.mjs [--new-palette]
// Snaps the original garden and its layers onto their native pixel grid and a
// shared palette, then cuts drifting clouds and swaying foliage zones out of
// the rest pose. No image dependency: see tools/lib/png.mjs.
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { decodePng, encodeIndexedPng, parseHexPalette } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = `${root}tools/garden-source/`
const output = `${root}src/assets/images/garden/`
const palettePath = `${source}palette.hex`

// Native art grid recovered from garden.png: 558 × 314 art pixels, mostly 3 × 3
// source pixels, with three 2-pixel-wide cells (x = 417 and 1253, y = 468).
const GRID = { width: 558, height: 314 }
const SOURCE = { width: 1672, height: 941 }
const PALETTE_SIZE = 48
// Smallest OKLab distance between two palette colours.
const MIN_DISTANCE = 0.03
const HUE_WEIGHT = 3
// A hue family (30° wide, chroma above 0.08) covering at least 0.05 % of the
// art pixels keeps one colour of its own.
const ACCENT = { hueStep: 30, chroma: 0.08, share: 0.0005 }
const ALPHA_THRESHOLD = 128
const ATLAS_COLUMNS = 4
// Opaque pixels this close (in art pixels) belong to the same cloud.
const CLOUD_GAP = 6
const CLOUD_SPEED = { min: 0.2, max: 0.45 }
// Sway poses, as fractions of each zone's amplitude: full left to full right.
const SWAY_PHASES = [-1, -0.5, 0, 0.5, 1]
// Distance from a zone edge, in art pixels, over which its sway fades out.
const SWAY_RAMP = 6
// Foliage that sways in the wind, in art pixels. 'bottom' zones are anchored
// at their base (cypresses, ferns); the others only at their edges. Rigid
// rectangles (the rock, the trunk, bird perches) stay still, with the same
// fade around them. Bird perches follow the positions in src/data/species.ts.
const SWAY_ZONES = [
  // The great tit perches on the main branch near (145, 75): keep it still there.
  { id: 'canopy', x: 100, y: 0, width: 232, height: 110, anchor: 'edges', amplitude: 2,
    rigid: [{ x: 122, y: 60, width: 46, height: 26 }] },
  { id: 'cypresses', x: 172, y: 98, width: 62, height: 70, anchor: 'bottom', amplitude: 1 },
  { id: 'roundTree', x: 312, y: 116, width: 54, height: 52, anchor: 'bottom', amplitude: 1 },
  // Stops above the fence rail and right of the distant landscape.
  { id: 'rightShrub', x: 500, y: 86, width: 58, height: 96, anchor: 'edges', amplitude: 1 },
  { id: 'leftFerns', x: 0, y: 222, width: 134, height: 92, anchor: 'bottom', amplitude: 2,
    rigid: [{ x: 46, y: 244, width: 88, height: 50 }, { x: 28, y: 222, width: 56, height: 26 }] },
  // Stops before the lawn where the blackbird stands, near (190, 232).
  { id: 'irises', x: 134, y: 214, width: 44, height: 70, anchor: 'bottom', amplitude: 1 },
  { id: 'rightFerns', x: 496, y: 236, width: 62, height: 78, anchor: 'bottom', amplitude: 2 },
]
const FRAME_COUNT = ATLAS_COLUMNS * ATLAS_COLUMNS
const LAYERS = [
  { name: 'clouds', file: '02-nuages-spritesheet.png' },
  { name: 'background', file: '03-arriere-plan-spritesheet.png' },
  { name: 'foreground', file: '04-premier-plan-spritesheet.png' },
]

const load = async (file) => decodePng(await readFile(`${source}${file}`))

/** Finds cell boundaries where most rows (or columns) change colour. */
function gridCuts({ width, height, pixels }) {
  const differs = (a, b) => pixels.readUInt32LE(a) !== pixels.readUInt32LE(b)
  const axis = (length, span, at) => {
    const cuts = [0]
    for (let a = 1; a < length; a++) {
      let changes = 0
      for (let b = 0; b < span; b++) if (differs(at(a, b), at(a - 1, b))) changes++
      if (changes * 2 > span) cuts.push(a)
    }
    cuts.push(length)
    return cuts
  }
  const xs = axis(width, height, (x, y) => (y * width + x) * 4)
  const ys = axis(height, width, (y, x) => (y * width + x) * 4)
  if (xs.length - 1 !== GRID.width || ys.length - 1 !== GRID.height) {
    throw new Error(`Expected a ${GRID.width} × ${GRID.height} grid, found ${xs.length - 1} × ${ys.length - 1}`)
  }
  return { xs, ys }
}

/**
 * Reduces one source frame to the art grid. Each cell becomes transparent when
 * most of it is, otherwise its most frequent opaque colour ('mode') or the mean
 * colour ('mean', for the smooth sky gradient).
 */
function reduce(image, cuts, method, left = 0, top = 0) {
  const out = Buffer.alloc(GRID.width * GRID.height * 4)
  for (let j = 0; j < GRID.height; j++) {
    for (let i = 0; i < GRID.width; i++) {
      const counts = new Map()
      let opaque = 0, total = 0, best = 0, bestColor = 0, r = 0, g = 0, b = 0
      for (let y = cuts.ys[j]; y < cuts.ys[j + 1]; y++) {
        for (let x = cuts.xs[i]; x < cuts.xs[i + 1]; x++) {
          const at = ((top + y) * image.width + left + x) * 4
          total++
          if (image.pixels[at + 3] < ALPHA_THRESHOLD) continue
          opaque++
          r += image.pixels[at]; g += image.pixels[at + 1]; b += image.pixels[at + 2]
          const color = image.pixels.readUIntBE(at, 3)
          const count = (counts.get(color) ?? 0) + 1
          counts.set(color, count)
          if (count > best) { best = count; bestColor = color }
        }
      }
      if (opaque * 2 <= total) continue
      const to = (j * GRID.width + i) * 4
      if (method === 'mean') {
        out[to] = Math.round(r / opaque); out[to + 1] = Math.round(g / opaque); out[to + 2] = Math.round(b / opaque)
      } else out.writeUIntBE(bestColor, to, 3)
      out[to + 3] = 255
    }
  }
  return out
}

// OKLab keeps palette distances close to perceived differences.
function toOklab(r, g, b) {
  const linear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const gamma = (c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
    return Math.min(255, Math.max(0, Math.round(v * 255)))
  }
  return [
    gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

// Hue and chroma count more than lightness: small accents such as roses must
// keep their hue rather than merge into a ramp of similar lightness.
const distance = (p, q) => (p[0] - q[0]) ** 2 + HUE_WEIGHT * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)

/** Weighted median cut, refined by k-means, over every opaque art pixel. */
function buildPalette(images) {
  const counts = new Map()
  for (const image of images) {
    for (let i = 0; i < image.length; i += 4) {
      if (image[i + 3] === 0) continue
      const color = image.readUIntBE(i, 3)
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
  }
  // Square-root weights keep large greens from absorbing rare accents
  // (irises, roses) into neighbouring ramps.
  const points = [...counts].map(([color, count]) => ({
    lab: toOklab(color >> 16, (color >> 8) & 255, color & 255), count, weight: Math.sqrt(count),
  }))
  const mean = (box) => {
    const sum = [0, 0, 0]; let w = 0
    for (const p of box) { for (let k = 0; k < 3; k++) sum[k] += p.lab[k] * p.weight; w += p.weight }
    return sum.map((v) => v / w)
  }
  const spread = (box) => {
    const c = mean(box)
    return [0, 1, 2].map((k) => box.reduce((s, p) => s + p.weight * (p.lab[k] - c[k]) ** 2, 0))
  }
  let boxes = [points]
  while (boxes.length < PALETTE_SIZE) {
    const scored = boxes.map((box) => ({ box, spread: spread(box) }))
      .filter(({ box }) => box.length > 1)
      .sort((x, y) => Math.max(...y.spread) - Math.max(...x.spread))
    if (!scored.length) break
    const { box, spread: s } = scored[0]
    const k = s.indexOf(Math.max(...s))
    box.sort((p, q) => p.lab[k] - q.lab[k])
    const half = box.reduce((w, p) => w + p.weight, 0) / 2
    let acc = 0, cut = 1
    for (; cut < box.length - 1; cut++) { acc += box[cut - 1].weight; if (acc >= half) break }
    boxes = boxes.filter((other) => other !== box).concat([box.slice(0, cut), box.slice(cut)])
  }
  const refine = (initial) => {
    let centers = initial
    for (let iteration = 0; iteration < 20; iteration++) {
      const sums = centers.map(() => [0, 0, 0, 0])
      for (const p of points) {
        let nearest = 0
        for (let c = 1; c < centers.length; c++) if (distance(p.lab, centers[c]) < distance(p.lab, centers[nearest])) nearest = c
        for (let k = 0; k < 3; k++) sums[nearest][k] += p.lab[k] * p.weight
        sums[nearest][3] += p.weight
      }
      centers = centers.map((c, i) => (sums[i][3] ? sums[i].slice(0, 3).map((v) => v / sums[i][3]) : c))
    }
    return centers
  }
  // Merge near-identical colours, then give each free slot to the
  // worst-represented colour, refining after each addition.
  let centers = refine(boxes.map(mean))
  for (let round = 0; round < 16; round++) {
    const kept = []
    for (const c of centers) if (!kept.some((k) => distance(k, c) < MIN_DISTANCE ** 2)) kept.push(c)
    if (kept.length >= PALETTE_SIZE) break
    let worst = points[0], worstScore = -1
    for (const p of points) {
      let nearest = Infinity
      for (const k of kept) nearest = Math.min(nearest, distance(p.lab, k))
      if (nearest * p.weight > worstScore) { worst = p; worstScore = nearest * p.weight }
    }
    centers = refine([...kept, worst.lab])
  }

  // Small accents have no colour clusters in the source (each rose pixel is a
  // slightly different pink), so clustering folds them into a nearby ramp.
  // Give each well-represented hue family a colour, in place of the least used.
  const chroma = (c) => Math.hypot(c[1], c[2])
  const hue = (c) => (Math.atan2(c[2], c[1]) * 180 / Math.PI + 360) % 360
  const inFamily = (c, start, minChroma) => chroma(c) >= minChroma && hue(c) >= start && hue(c) < start + ACCENT.hueStep
  const nearestCenter = (lab) => {
    let nearest = 0
    for (let c = 1; c < centers.length; c++) if (distance(lab, centers[c]) < distance(lab, centers[nearest])) nearest = c
    return nearest
  }
  const usage = centers.map(() => 0)
  for (const p of points) usage[nearestCenter(p.lab)] += p.count
  const total = points.reduce((sum, p) => sum + p.count, 0)
  const locked = new Set()
  for (let start = 0; start < 360; start += ACCENT.hueStep) {
    const members = points.filter((p) => inFamily(p.lab, start, ACCENT.chroma))
    const weight = members.reduce((sum, p) => sum + p.count, 0)
    if (weight < total * ACCENT.share) continue
    if (centers.some((c) => inFamily(c, start, ACCENT.chroma * 0.75))) continue
    const replaced = centers.map((_, i) => i).filter((i) => !locked.has(i)).sort((a, b) => usage[a] - usage[b])[0]
    centers[replaced] = [0, 1, 2].map((k) => members.reduce((sum, p) => sum + p.lab[k] * p.count, 0) / weight)
    locked.add(replaced)
    console.log(`Accent ${start}–${start + ACCENT.hueStep}°: ${(weight / total * 100).toFixed(2)} % of pixels`)
  }

  const unique = [...new Map(centers.map((c) => {
    const rgb = fromOklab(c)
    return [rgb.join(), rgb]
  })).values()]
  return unique.sort((p, q) => toOklab(...p)[0] - toOklab(...q)[0])
}

/** Maps RGBA art pixels to palette indices; index 0 is transparent. */
function snap(image, palette) {
  const labs = palette.map((rgb) => toOklab(...rgb))
  const cache = new Map()
  const indices = Buffer.alloc(image.length / 4)
  for (let i = 0; i < indices.length; i++) {
    if (image[i * 4 + 3] === 0) continue
    const color = image.readUIntBE(i * 4, 3)
    let index = cache.get(color)
    if (index === undefined) {
      const lab = toOklab(color >> 16, (color >> 8) & 255, color & 255)
      index = 0
      for (let c = 1; c < labs.length; c++) if (distance(lab, labs[c]) < distance(lab, labs[index])) index = c
      cache.set(color, index)
    }
    indices[i] = index + 1
  }
  return indices
}

/** Extracts a rectangle of palette indices. */
function crop(indices, rect) {
  const out = Buffer.alloc(rect.width * rect.height)
  for (let y = 0; y < rect.height; y++) {
    indices.copy(out, y * rect.width, (rect.y + y) * GRID.width + rect.x, (rect.y + y) * GRID.width + rect.x + rect.width)
  }
  return out
}

/** Places equally sized frames side by side. */
function strip(frames, width, height) {
  const out = Buffer.alloc(width * frames.length * height)
  frames.forEach((frame, n) => {
    for (let y = 0; y < height; y++) frame.copy(out, (y * frames.length + n) * width, y * width, (y + 1) * width)
  })
  return out
}

/**
 * Splits the first cloud pose into separate clouds: opaque pixels within
 * CLOUD_GAP pixels of each other belong to the same cloud. A cloud cut by the
 * right edge is completed with its mirror image, so it can drift out of frame.
 */
function extractClouds(indices) {
  const label = new Int32Array(indices.length).fill(-1)
  const clouds = []
  for (let start = 0; start < indices.length; start++) {
    if (!indices[start] || label[start] >= 0) continue
    const pending = [start]
    const members = []
    label[start] = clouds.length
    while (pending.length) {
      const i = pending.pop()
      members.push(i)
      const x = i % GRID.width, y = (i - x) / GRID.width
      for (let dy = -CLOUD_GAP; dy <= CLOUD_GAP; dy++) {
        for (let dx = -CLOUD_GAP; dx <= CLOUD_GAP; dx++) {
          const X = x + dx, Y = y + dy, j = Y * GRID.width + X
          if (X < 0 || Y < 0 || X >= GRID.width || Y >= GRID.height || !indices[j] || label[j] >= 0) continue
          label[j] = clouds.length
          pending.push(j)
        }
      }
    }
    const xs = members.map((i) => i % GRID.width), ys = members.map((i) => Math.floor(i / GRID.width))
    const x = Math.min(...xs), y = Math.min(...ys)
    const visibleWidth = Math.max(...xs) - x + 1, height = Math.max(...ys) - y + 1
    const mirrored = x + visibleWidth === GRID.width
    const width = mirrored ? visibleWidth * 2 : visibleWidth
    const pixels = Buffer.alloc(width * height)
    for (const i of members) {
      const px = i % GRID.width - x, py = Math.floor(i / GRID.width) - y
      pixels[py * width + px] = indices[i]
      if (mirrored) pixels[py * width + width - 1 - px] = indices[i]
    }
    clouds.push({ x, y, width, height, pixels, mirrored })
  }
  return clouds.sort((a, b) => a.x - b.x)
}

/**
 * Builds whole-pixel sway poses for a zone of the scenery. Each pixel moves
 * horizontally by round(phase × amplitude × weight): the weight falls to 0 at
 * the zone edges and, for zones anchored at the bottom, towards their base.
 */
function swayPoses(scenery, zone) {
  const weight = (x, y) => {
    const edge = Math.min(x, zone.width - 1 - x, y, zone.height - 1 - y)
    let taper = Math.min(1, edge / SWAY_RAMP)
    for (const rect of zone.rigid ?? []) {
      const X = zone.x + x, Y = zone.y + y
      const outside = Math.max(rect.x - X, X - (rect.x + rect.width - 1), rect.y - Y, Y - (rect.y + rect.height - 1), 0)
      taper = Math.min(taper, outside / SWAY_RAMP)
    }
    return zone.anchor === 'bottom' ? taper * (zone.height - 1 - y) / (zone.height - 1) : taper
  }
  return SWAY_PHASES.map((phase) => {
    const out = Buffer.alloc(zone.width * zone.height)
    for (let y = 0; y < zone.height; y++) {
      for (let x = 0; x < zone.width; x++) {
        const shift = phase * zone.amplitude * weight(x, y)
        const d = Math.sign(shift) * Math.round(Math.abs(shift))
        const sx = Math.min(GRID.width - 1, Math.max(0, zone.x + x - d))
        out[y * zone.width + x] = scenery[(zone.y + y) * GRID.width + sx]
      }
    }
    return out
  })
}

const still = await load('garden.png')
if (still.width !== SOURCE.width || still.height !== SOURCE.height) throw new Error('Unexpected garden.png size')
const cuts = gridCuts(still)

const sky = reduce(await load('01-ciel.png'), cuts, 'mean')
const layers = []
for (const layer of LAYERS) {
  const image = await load(layer.file)
  if (image.width !== SOURCE.width * ATLAS_COLUMNS || image.height !== SOURCE.height * ATLAS_COLUMNS) {
    throw new Error(`Unexpected ${layer.file} size`)
  }
  const frames = Array.from({ length: FRAME_COUNT }, (_, n) =>
    reduce(image, cuts, 'mode', (n % ATLAS_COLUMNS) * SOURCE.width, Math.floor(n / ATLAS_COLUMNS) * SOURCE.height))
  layers.push({ ...layer, frames })
}

const newPalette = process.argv.includes('--new-palette') || !existsSync(palettePath)
const palette = newPalette
  ? buildPalette([sky, ...layers.flatMap((layer) => layer.frames)])
  : parseHexPalette(await readFile(palettePath, 'utf8'))
if (newPalette) {
  await writeFile(palettePath, `${palette.map((rgb) => rgb.map((c) => c.toString(16).padStart(2, '0')).join('')).join('\n')}\n`)
}
const colors = [[0, 0, 0, 0], ...palette.map((rgb) => [...rgb, 255])]

const skyIndices = snap(sky, palette)
const layerIndices = layers.map((layer) => ({ ...layer, frames: layer.frames.map((frame) => snap(frame, palette)) }))

// Scenery is the background and foreground layers merged; their first pose is
// the rest pose. The still is the sky, clouds and scenery at rest, so loading
// the animated layers causes no jump.
const [cloudPose, backgroundPose, foregroundPose] = layerIndices.map((layer) => layer.frames[0])
const scenery = Buffer.from(backgroundPose)
foregroundPose.forEach((index, i) => { if (index) scenery[i] = index })
const stillIndices = Buffer.from(skyIndices)
for (const layer of [cloudPose, scenery]) layer.forEach((index, i) => { if (index) stillIndices[i] = index })

const clouds = extractClouds(cloudPose)
const zones = SWAY_ZONES.map((zone) => ({ ...zone, poses: swayPoses(scenery, zone) }))
// The scenery left under the sway zones would show through their transparent
// pixels; the zones carry that part of the scenery instead.
const sceneryWithHoles = Buffer.from(scenery)
for (const zone of SWAY_ZONES) {
  for (let y = zone.y; y < zone.y + zone.height; y++) sceneryWithHoles.fill(0, y * GRID.width + zone.x, y * GRID.width + zone.x + zone.width)
}

await rm(output, { recursive: true, force: true })
await mkdir(output, { recursive: true })
const png = (name, width, height, indices) => writeFile(`${output}${name}.png`, encodeIndexedPng(width, height, indices, colors))
await png('still', GRID.width, GRID.height, stillIndices)
await png('sky', GRID.width, GRID.height, skyIndices)
await png('scenery', GRID.width, GRID.height, sceneryWithHoles)
for (const [n, cloud] of clouds.entries()) await png(`cloud-${n + 1}`, cloud.width, cloud.height, cloud.pixels)
for (const zone of zones) {
  await png(`sway-${zone.id}`, zone.width * SWAY_PHASES.length, zone.height, strip(zone.poses, zone.width, zone.height))
}

// Clouds higher in the sky look closer and drift faster, in art pixels per second.
const cloudSpeed = (cloud) => {
  const height = 1 - cloud.y / Math.max(...clouds.map((c) => c.y))
  return Number((CLOUD_SPEED.min + (CLOUD_SPEED.max - CLOUD_SPEED.min) * height).toFixed(3))
}
const imports = [
  ...clouds.map((_, n) => `import cloud${n + 1}Url from '../assets/images/garden/cloud-${n + 1}.png'`),
  ...zones.map((zone) => `import ${zone.id}Url from '../assets/images/garden/sway-${zone.id}.png'`),
]
await writeFile(`${root}src/data/garden-layout.ts`, `// Generated by tools/build-garden-assets.mjs; do not edit.
// Coordinates are art pixels in the ${GRID.width} × ${GRID.height} garden.
${imports.join('\n')}

export const gardenGrid = { width: ${GRID.width}, height: ${GRID.height} } as const

/** Clouds at rest; each drifts right by one art pixel at a time, then wraps. */
export const gardenClouds = [
${clouds.map((c, n) => `  { url: cloud${n + 1}Url, x: ${c.x}, y: ${c.y}, width: ${c.width}, height: ${c.height}, speed: ${cloudSpeed(c)} },`).join('\n')}
] as const

/** Foliage zones; their strip holds ${SWAY_PHASES.length} poses, from full left to full right. */
export const gardenSwayZones = [
${zones.map((z) => `  { id: '${z.id}', url: ${z.id}Url, x: ${z.x}, y: ${z.y}, width: ${z.width}, height: ${z.height}, poses: ${SWAY_PHASES.length} },`).join('\n')}
] as const
`)
console.log(`${palette.length} colors${newPalette ? ' (new palette)' : ''}; ${GRID.width} × ${GRID.height} art pixels; ${clouds.length} clouds, ${zones.length} sway zones`)
