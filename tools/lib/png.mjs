// Minimal PNG reader and indexed writer for the asset tools; no image dependency.
import { crc32, deflateSync, inflateSync } from 'node:zlib'

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }

/** Decodes an 8-bit, non-interlaced PNG into RGBA pixels. */
export function decodePng(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error('Not a PNG file')
  let header
  let palette
  let transparency
  const data = []
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset)
    const type = file.toString('latin1', offset + 4, offset + 8)
    const chunk = file.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      header = {
        width: chunk.readUInt32BE(0), height: chunk.readUInt32BE(4),
        bitDepth: chunk[8], colorType: chunk[9], interlace: chunk[12],
      }
    } else if (type === 'PLTE') palette = chunk
    else if (type === 'tRNS') transparency = chunk
    else if (type === 'IDAT') data.push(chunk)
    else if (type === 'IEND') break
    offset += length + 12
  }
  if (!header) throw new Error('Missing PNG header')
  const { width, height, bitDepth, colorType, interlace } = header
  const channels = CHANNELS[colorType]
  if (bitDepth !== 8 || interlace !== 0 || !channels) {
    throw new Error(`Unsupported PNG: ${bitDepth}-bit, color type ${colorType}, interlace ${interlace}`)
  }
  if (colorType === 3 && !palette) throw new Error('Indexed PNG without palette')

  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const rows = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const out = y * stride
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? rows[out + x - channels] : 0
      const up = y > 0 ? rows[out - stride + x] : 0
      const upLeft = y > 0 && x >= channels ? rows[out - stride + x - channels] : 0
      let predictor = 0
      if (filter === 1) predictor = left
      else if (filter === 2) predictor = up
      else if (filter === 3) predictor = (left + up) >> 1
      else if (filter === 4) {
        const p = left + up - upLeft
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft)
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
      } else if (filter !== 0) throw new Error(`Unknown PNG filter ${filter}`)
      rows[out + x] = (line[x] + predictor) & 255
    }
  }

  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const o = i * 4
    if (colorType === 6) rows.copy(pixels, o, i * 4, i * 4 + 4)
    else if (colorType === 2) { rows.copy(pixels, o, i * 3, i * 3 + 3); pixels[o + 3] = 255 }
    else if (colorType === 0) { pixels.fill(rows[i], o, o + 3); pixels[o + 3] = 255 }
    else if (colorType === 4) { pixels.fill(rows[i * 2], o, o + 3); pixels[o + 3] = rows[i * 2 + 1] }
    else {
      const index = rows[i]
      palette.copy(pixels, o, index * 3, index * 3 + 3)
      pixels[o + 3] = transparency && index < transparency.length ? transparency[index] : 255
    }
  }
  return { width, height, pixels }
}

function chunk(type, body) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(body.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])) >>> 0, 0)
  return Buffer.concat([head, body, crc])
}

/**
 * Encodes palette indices as an 8-bit indexed PNG. `colors` holds [r, g, b, a]
 * entries; only fully transparent entries are written to tRNS.
 */
export function encodeIndexedPng(width, height, indices, colors) {
  if (colors.length > 256) throw new Error('Indexed PNG supports at most 256 colors')
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 3
  const palette = Buffer.from(colors.flatMap(([r, g, b]) => [r, g, b]))
  const lastAlpha = colors.findLastIndex((color) => color[3] < 255)
  const transparency = Buffer.from(colors.slice(0, lastAlpha + 1).map((color) => color[3]))
  const rows = Buffer.alloc((width + 1) * height)
  for (let y = 0; y < height; y++) {
    rows[y * (width + 1)] = 0
    indices.copy(rows, y * (width + 1) + 1, y * width, (y + 1) * width)
  }
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('PLTE', palette),
    ...(transparency.length ? [chunk('tRNS', transparency)] : []),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Parses a Lospec-style .hex palette: one RRGGBB color per line. */
export function parseHexPalette(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    if (!/^[0-9a-f]{6}$/i.test(line)) throw new Error(`Invalid palette line: ${line}`)
    return [0, 2, 4].map((i) => Number.parseInt(line.slice(i, i + 2), 16))
  })
}
