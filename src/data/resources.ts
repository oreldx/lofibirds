import type { CreditedAsset } from '../types'
// Exports at the native art grid; see tools/garden-source/README.md.
import gardenUrl from '../assets/images/garden/still.png'
import gardenSkyUrl from '../assets/images/garden/sky.png'
import gardenSceneryUrl from '../assets/images/garden/scenery.png'
import { gardenClouds, gardenSwayZones } from './garden-layout'
import { gardenCredit } from './credits'

export const gardenAsset: CreditedAsset = { url: gardenUrl, credit: gardenCredit }
export const gardenSkyAsset: CreditedAsset = { url: gardenSkyUrl, credit: gardenCredit }
/** Trees, hedge, wall and ground, transparent where the sky shows and under the sway zones. */
export const gardenSceneryAsset: CreditedAsset = { url: gardenSceneryUrl, credit: gardenCredit }

export type GardenCloudLayer = (typeof gardenClouds)[number] & CreditedAsset
export type GardenSwayLayer = (typeof gardenSwayZones)[number] & CreditedAsset
export const gardenCloudLayers: readonly GardenCloudLayer[] = gardenClouds.map((cloud) => ({ ...cloud, credit: gardenCredit }))
export const gardenSwayLayers: readonly GardenSwayLayer[] = gardenSwayZones.map((zone) => ({ ...zone, credit: gardenCredit }))
