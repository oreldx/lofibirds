import type { CreditedAsset } from '../types'
// Exports at the native 558 × 314 art grid; see tools/garden-source/README.md.
import gardenUrl from '../assets/images/garden/still.png'
import gardenSkyUrl from '../assets/images/garden/sky.png'
import cloudsUrl from '../assets/images/garden/clouds.png'
import backgroundUrl from '../assets/images/garden/background.png'
import foregroundUrl from '../assets/images/garden/foreground.png'
import { gardenCredit } from './credits'

export const gardenAsset: CreditedAsset = { url: gardenUrl, credit: gardenCredit }
export const gardenSkyAsset: CreditedAsset = { url: gardenSkyUrl, credit: gardenCredit }
export const gardenAnimationLayers = [
  { id: 'clouds', url: cloudsUrl, durationSeconds: 12, credit: gardenCredit },
  { id: 'background', url: backgroundUrl, durationSeconds: 4, credit: gardenCredit },
  { id: 'foreground', url: foregroundUrl, durationSeconds: 3, credit: gardenCredit },
] as const satisfies readonly (CreditedAsset & { id: string; durationSeconds: number })[]
