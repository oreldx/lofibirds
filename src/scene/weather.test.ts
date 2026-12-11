import { describe, expect, it } from 'vitest'
import { createDefaultPreferences } from '../data/defaults'
import { cloudRate, effectStrength, foliageRate, rainSlant, referenceWind } from './weather'

describe('effectStrength', () => {
  it('follows the loudest enabled ambience of an effect', () => {
    const { ambiences } = createDefaultPreferences()
    ambiences['brise-feuillage'] = { enabled: true, volume: 0.3 }
    ambiences['vent-leger'] = { enabled: true, volume: 0.6 }
    expect(effectStrength(ambiences, 'wind')).toBe(0.6)
    ambiences['vent-leger'].enabled = false
    expect(effectStrength(ambiences, 'wind')).toBe(0.3)
  })

  it('shows no rain while « Pluie douce » is off, whatever its volume', () => {
    const { ambiences } = createDefaultPreferences()
    ambiences['pluie-douce'] = { enabled: false, volume: 1 }
    expect(effectStrength(ambiences, 'rain')).toBe(0)
    ambiences['pluie-douce'].enabled = true
    expect(effectStrength(ambiences, 'rain')).toBe(1)
  })

  it('ignores the streams and rivers, which the scene does not show', () => {
    const { ambiences } = createDefaultPreferences()
    ambiences.ruisseau = { enabled: true, volume: 1 }
    ambiences.riviere = { enabled: true, volume: 1 }
    expect(effectStrength(ambiences, 'rain')).toBe(0)
    expect(effectStrength(ambiences, 'wind')).toBe(referenceWind)
  })
})

describe('wind curves', () => {
  it('keeps the original pace at the default wind', () => {
    expect(referenceWind).toBe(0.25)
    expect(foliageRate(referenceWind)).toBe(1)
    expect(cloudRate(referenceWind)).toBe(1)
  })

  it('stills the foliage and slows the clouds without wind', () => {
    expect(foliageRate(0)).toBe(0)
    expect(cloudRate(0)).toBe(0.5)
    expect(rainSlant(0)).toBe(0)
  })

  it('speeds everything up at full wind', () => {
    expect(foliageRate(1)).toBe(2)
    expect(cloudRate(1)).toBe(3)
    expect(rainSlant(1)).toBe(0.5)
  })
})
