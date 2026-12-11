<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { GardenCloudLayer } from '../data/resources'
import { gardenAsset, gardenCloudLayers, gardenSceneryAsset, gardenSkyAsset, gardenSwayLayers } from '../data/resources'
import { gardenGrid } from '../data/garden-layout'
import { speciesCatalog } from '../data/species'
import { useGarden } from '../composables/useGarden'
import RobinSprite from './RobinSprite.vue'
import GreatTitSprite from './GreatTitSprite.vue'
import BlackbirdSprite from './BlackbirdSprite.vue'
import SparrowSprite from './SparrowSprite.vue'
import ChaffinchSprite from './ChaffinchSprite.vue'
import GardenSway from './GardenSway.vue'

const { preferences } = useGarden()
const layersReady = ref(false)
const pageHidden = ref(false)
let reducedMotion: MediaQueryList | undefined
let loadStarted = false
let mounted = false

async function loadLayers(): Promise<void> {
  if (loadStarted) return
  loadStarted = true
  try {
    // Switch the complete scene only after every image has decoded successfully.
    await Promise.all([gardenSkyAsset, gardenSceneryAsset, ...gardenCloudLayers, ...gardenSwayLayers].map(async (asset) => {
      const image = new Image()
      image.src = asset.url
      await image.decode()
    }))
    if (mounted) layersReady.value = true
  } catch {
    // Keep the original garden visible if a layer cannot be loaded.
  }
}

function updateMotionState(): void {
  pageHidden.value = document.hidden
  if (!pageHidden.value && reducedMotion && !reducedMotion.matches) void loadLayers()
}

const percentX = (value: number) => `${value / gardenGrid.width * 100}%`
const percentY = (value: number) => `${value / gardenGrid.height * 100}%`

/**
 * Each cloud crosses from fully left of the scene to fully right of it, one
 * art pixel per step. The negative delay starts the loop at its rest position.
 */
function cloudStyle(cloud: GardenCloudLayer): Record<string, string> {
  const travel = gardenGrid.width + cloud.width
  return {
    backgroundImage: `url(${cloud.url})`,
    left: percentX(cloud.x),
    top: percentY(cloud.y),
    width: percentX(cloud.width),
    height: percentY(cloud.height),
    '--cloud-from': percentX(-cloud.width),
    '--cloud-to': percentX(gardenGrid.width),
    '--cloud-steps': String(travel),
    '--cloud-duration': `${travel / cloud.speed}s`,
    // Half a step of margin keeps rounding from starting one pixel early.
    '--cloud-delay': `${-(cloud.x + cloud.width + 0.5) / cloud.speed}s`,
  }
}

onMounted(() => {
  mounted = true
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.addEventListener('change', updateMotionState)
  document.addEventListener('visibilitychange', updateMotionState)
  updateMotionState()
})

onUnmounted(() => {
  mounted = false
  reducedMotion?.removeEventListener('change', updateMotionState)
  document.removeEventListener('visibilitychange', updateMotionState)
})
</script>

<template>
  <figure class="garden-scene" :class="{ 'garden-scene-paused': pageHidden }" role="img" aria-label="Un jardin européen au matin de printemps, avec un grand arbre, des fleurs, un muret et une barrière. Choisissez les oiseaux présents dans l’onglet Espèces du panneau de réglages.">
    <div class="garden-surface">
    <img class="garden-background" :src="layersReady ? gardenSkyAsset.url : gardenAsset.url" alt="" width="558" height="314" fetchpriority="high" />
    <template v-if="layersReady">
      <span v-for="cloud in gardenCloudLayers" :key="cloud.url" class="garden-cloud" :style="cloudStyle(cloud)" aria-hidden="true" />
      <span class="garden-scenery" :style="{ backgroundImage: `url(${gardenSceneryAsset.url})` }" aria-hidden="true" />
      <GardenSway v-for="zone in gardenSwayLayers" :key="zone.id" :zone="zone" />
    </template>
    <template v-for="species in speciesCatalog" :key="species.id">
      <span
        v-if="preferences.species[species.id].enabled"
        class="garden-bird"
        :class="`bird-${species.id}`"
        :style="{ left: `${species.position.x * 100}%`, top: `${species.position.y * 100}%` }"
        aria-hidden="true"
      >
        <RobinSprite v-if="species.id === 'rouge-gorge'" animated />
        <GreatTitSprite v-else-if="species.id === 'mesange-charbonniere'" animated />
        <BlackbirdSprite v-else-if="species.id === 'merle-noir'" animated />
        <SparrowSprite v-else-if="species.id === 'moineau-domestique'" animated />
        <ChaffinchSprite v-else-if="species.id === 'pinson-des-arbres'" animated />
      </span>
    </template>
    </div>
  </figure>
</template>

<style scoped>
.garden-cloud,
.garden-scenery {
  position: absolute;
  pointer-events: none;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
}

.garden-scenery {
  inset: 0;
}

.garden-cloud {
  animation: garden-cloud-drift var(--cloud-duration) steps(var(--cloud-steps), end) var(--cloud-delay) infinite;
}

.garden-scene-paused .garden-cloud {
  animation-play-state: paused;
}

@keyframes garden-cloud-drift {
  from { left: var(--cloud-from); }
  to { left: var(--cloud-to); }
}

@media (prefers-reduced-motion: reduce) {
  .garden-cloud {
    animation: none;
  }
}
</style>
