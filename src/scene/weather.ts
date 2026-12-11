import { ambienceCatalog } from '../data/ambiences'
import { createDefaultPreferences } from '../data/defaults'
import type { AmbienceEffect, AmbienceId, ChannelSettings } from '../types'

type AmbienceSettings = Readonly<Record<AmbienceId, Readonly<ChannelSettings>>>

/**
 * Strength of an effect, from 0 to 1: the loudest enabled ambience that shows
 * it. The scene follows the settings, whether or not the garden is playing.
 */
export function effectStrength(ambiences: AmbienceSettings, effect: AmbienceEffect): number {
  return Math.max(0, ...ambienceCatalog
    .filter((ambience) => ambience.effect === effect)
    .map(({ id }) => ambiences[id].enabled ? Math.max(0, Math.min(1, ambiences[id].volume)) : 0))
}

/** Wind of the default settings: the foliage and clouds keep their original pace there. */
// Kept off 0 and 1 so that both ends of each curve stay defined.
export const referenceWind = Math.min(0.9, Math.max(0.1, effectStrength(createDefaultPreferences().ambiences, 'wind')))

/** Rate of the original foliage poses: still without wind, twice as fast at full wind. */
export function foliageRate(wind: number): number {
  if (wind <= 0) return 0
  return wind <= referenceWind ? wind / referenceWind : 1 + (wind - referenceWind) / (1 - referenceWind)
}

/** Rate of the cloud drift: half speed without wind, three times faster at full wind. */
export function cloudRate(wind: number): number {
  return wind <= referenceWind
    ? 0.5 + 0.5 * wind / referenceWind
    : 1 + 2 * (wind - referenceWind) / (1 - referenceWind)
}

/** Horizontal art pixels a raindrop moves per row it falls: up to one every two rows. */
export function rainSlant(wind: number): number {
  return Math.max(0, Math.min(1, wind)) / 2
}
