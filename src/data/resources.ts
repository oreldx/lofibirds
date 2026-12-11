import type { CreditedAsset } from '../types'
// Exports at the native art grid; see tools/garden-source/README.md.
import gardenUrl from '../assets/images/garden/still.png'
import gardenSkyUrl from '../assets/images/garden/sky.png'
import backgroundUrl from '../assets/images/garden/background.png'
import foregroundUrl from '../assets/images/garden/foreground.png'
import { gardenClouds } from './garden-layout'
import { gardenCredit } from './credits'

export const gardenAsset: CreditedAsset = { url: gardenUrl, credit: gardenCredit }
export const gardenSkyAsset: CreditedAsset = { url: gardenSkyUrl, credit: gardenCredit }
export const gardenAnimationLayers = [
  { id: 'background', url: backgroundUrl, durationSeconds: 4, credit: gardenCredit },
  { id: 'foreground', url: foregroundUrl, durationSeconds: 3, credit: gardenCredit },
] as const satisfies readonly (CreditedAsset & { id: string; durationSeconds: number })[]

export type GardenCloudLayer = (typeof gardenClouds)[number] & CreditedAsset
export const gardenCloudLayers: readonly GardenCloudLayer[] = gardenClouds.map((cloud) => ({ ...cloud, credit: gardenCredit }))
