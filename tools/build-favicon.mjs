// Rebuild with: node tools/build-favicon.mjs [--out <folder>]
// --out writes the icons elsewhere, for review.
// Draws the feather favicon from tools/favicon-source/plume.txt: adds a one
// pixel outline, centres it on a 32 × 32 grid and writes every icon of
// public/ at whole-pixel scales. No image dependency.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { encodeIndexedPng } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const outArg = process.argv.indexOf('--out')
const output = outArg > 0 ? `${process.argv[outArg + 1].replace(/\/?$/, '/')}` : `${root}public/`

const GRID = 32
// Source letters, then the outline the script adds around them. One drawing
// for light and dark browser themes: the dark outline carries the shape on a
// light tab bar, the light vanes on a dark one.
const COLORS = {
  o: '283c32', // outline: encre végétale
  d: 'a65f46', // left vane, in shadow: argile
  a: 'e1a663', // right vane
  b: 'f4c785', // light catching the upper edge of each barb
  r: 'f6f0d9', // rachis
}
// Opaque background of the home-screen icons: lin, the page background.
const BACKGROUND = 'f5f3ec'

const hex = (value) => [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))

async function readGrid() {
  const rows = (await readFile(`${root}tools/favicon-source/plume.txt`, 'utf8')).split(/\r?\n/).filter(Boolean)
  const width = Math.max(...rows.map((row) => row.length)) + 2
  const height = rows.length + 2
  if (width > GRID || height > GRID) throw new Error(`Feather is ${width} × ${height} with its outline, more than ${GRID}`)
  const left = Math.floor((GRID - width) / 2) + 1
  const top = Math.floor((GRID - height) / 2) + 1
  const grid = Array.from({ length: GRID }, () => Array(GRID).fill('.'))
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter !== '.' && !COLORS[letter]) throw new Error(`Unknown letter ${letter} in plume.txt`)
    grid[top + y][left + x] = letter
  }))
  // Outline: every empty pixel touching the feather, diagonals included.
  const filled = (x, y) => grid[y]?.[x] !== undefined && grid[y][x] !== '.' && grid[y][x] !== 'o'
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    if (grid[y][x] !== '.') continue
    const touches = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => filled(x + dx, y + dy)))
    if (touches) grid[y][x] = 'o'
  }
  return grid
}

/** Indexed PNG of the grid, `scale` pixels per grid pixel, with `margin` pixels around it. */
function png(grid, scale, { margin = 0, background = null } = {}) {
  const letters = Object.keys(COLORS)
  const colors = [background ? [...hex(background), 255] : [0, 0, 0, 0], ...letters.map((l) => [...hex(COLORS[l]), 255])]
  const size = GRID * scale + margin * 2
  const indices = Buffer.alloc(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = Math.floor((x - margin) / scale)
    const gy = Math.floor((y - margin) / scale)
    const letter = grid[gy]?.[gx]
    indices[y * size + x] = letter && letter !== '.' ? letters.indexOf(letter) + 1 : 0
  }
  return encodeIndexedPng(size, size, indices, colors)
}

/** ICO holding PNG images, read by every current browser and system. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16
    header[entry] = size >= 256 ? 0 : size
    header[entry + 1] = size >= 256 ? 0 : size
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map(({ data }) => data)])
}

/** SVG with one path per colour. */
function svg(grid) {
  const paths = Object.keys(COLORS).map((letter) => {
    let d = ''
    grid.forEach((row, y) => {
      for (let x = 0; x < GRID; x++) {
        if (row[x] !== letter) continue
        let end = x
        while (row[end + 1] === letter) end++
        d += `M${x} ${y}h${end - x + 1}v1h-${end - x + 1}z`
        x = end
      }
    })
    return `  <path fill="#${COLORS[letter]}" d="${d}"/>`
  })
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">`,
    ...paths,
    '</svg>',
    '',
  ].join('\n')
}

const grid = await readGrid()
await mkdir(output, { recursive: true })
await Promise.all([
  writeFile(`${output}favicon.svg`, svg(grid)),
  // Whole-pixel scales only: a 16 px image would drop half the drawing.
  writeFile(`${output}favicon.ico`, ico([{ size: 32, data: png(grid, 1) }, { size: 64, data: png(grid, 2) }])),
  writeFile(`${output}favicon-96x96.png`, png(grid, 3)),
  // Home-screen icons sit on the page background; the manifest ones are
  // maskable, so the feather keeps inside the central safe zone.
  writeFile(`${output}apple-touch-icon.png`, png(grid, 4, { margin: 26, background: BACKGROUND })),
  writeFile(`${output}web-app-manifest-192x192.png`, png(grid, 4, { margin: 32, background: BACKGROUND })),
  writeFile(`${output}web-app-manifest-512x512.png`, png(grid, 11, { margin: 80, background: BACKGROUND })),
])
console.log(`Favicon written to ${output}`)
