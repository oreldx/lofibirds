import { describe, expect, it } from 'vitest'
import { RAIN, RainField, seededRandom } from './rain'

const grid = { width: 558, height: 314 }

function pixelsOf(field: RainField) {
  const pixels: { x: number; y: number }[] = []
  field.pixels((x, y) => pixels.push({ x, y }))
  return pixels
}

describe('RainField', () => {
  it('is idle and empty without rain', () => {
    const field = new RainField(grid, seededRandom(1))
    field.setIntensity(0)
    field.settle()
    expect(field.idle).toBe(true)
    expect(pixelsOf(field)).toEqual([])
  })

  it('scales the number of drops with the volume', () => {
    const field = new RainField(grid, seededRandom(1))
    field.setIntensity(0.25)
    field.settle()
    expect(field.drops).toHaveLength(Math.round(RAIN.maxDrops / 4))
    field.setIntensity(1)
    field.settle()
    expect(field.drops).toHaveLength(RAIN.maxDrops)
  })

  it('draws whole pixels inside the grid, never below a drop’s ground', () => {
    const field = new RainField(grid, seededRandom(2))
    field.setIntensity(1)
    field.setSlant(0.5)
    field.settle()
    for (let n = 0; n < 60; n++) field.step()
    const pixels = pixelsOf(field)
    expect(pixels.length).toBeGreaterThan(0)
    for (const { x, y } of pixels) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true)
      expect(x >= 0 && x < grid.width && y >= 0 && y < grid.height).toBe(true)
    }
    for (const drop of field.drops) {
      expect(Number.isInteger(drop.speed)).toBe(true)
      expect(drop.ground).toBeLessThanOrEqual(grid.height)
    }
  })

  it('builds up gradually and stops once the rain is turned off', () => {
    const field = new RainField(grid, seededRandom(3))
    field.setIntensity(1)
    field.step()
    expect(field.drops.length).toBeLessThan(RAIN.maxDrops)
    for (let n = 0; n < 40; n++) field.step()
    expect(field.drops).toHaveLength(RAIN.maxDrops)
    field.setIntensity(0)
    for (let n = 0; n < 100 && !field.idle; n++) field.step()
    expect(field.idle).toBe(true)
  })
})
