<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { GardenCloudLayer } from '../data/resources'
import { gardenAnimationLayers, gardenAsset, gardenCloudLayers, gardenSkyAsset } from '../data/resources'
import { gardenGrid } from '../data/garden-layout'
import { speciesCatalog } from '../data/species'
import { useGarden } from '../composables/useGarden'
import { birdShadowColor, birdSprites, birdSpriteScale } from '../data/bird-sprites'
import { cloudRate, effectStrength, foliageRate, rainSlant } from '../scene/weather'
import BirdSpritesheet from './BirdSpritesheet.vue'
import GardenRain from './GardenRain.vue'

const { preferences } = useGarden()
const surface = ref<HTMLDivElement | null>(null)
const layersReady = ref(false)
const pageHidden = ref(false)
const motionReduced = ref(false)
const wind = computed(() => effectStrength(preferences.ambiences, 'wind'))
const rain = computed(() => effectStrength(preferences.ambiences, 'rain'))
const foliageStill = computed(() => foliageRate(wind.value) === 0)
let reducedMotion: MediaQueryList | undefined
let loadStarted = false
let mounted = false

async function loadLayers(): Promise<void> {
  if (loadStarted) return
  loadStarted = true
  try {
    // Switch the complete scene only after every image has decoded successfully.
    await Promise.all([gardenSkyAsset, ...gardenCloudLayers, ...gardenAnimationLayers].map(async (asset) => {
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
  motionReduced.value = reducedMotion?.matches ?? false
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

type Species = (typeof speciesCatalog)[number]

/** Snaps a length in art pixels to the sprite grid, half an art pixel. */
const toSpriteGrid = (value: number) => Math.round(value * birdSpriteScale) / birdSpriteScale

/** Frame of a bird in art pixels, on the sprite grid: its feet stand on its scene position. */
function birdFrame(species: Species) {
  const sprite = birdSprites[species.id]
  const width = sprite.frameWidth / birdSpriteScale, height = sprite.frameHeight / birdSpriteScale
  const feetX = sprite.mirrored ? 1 - sprite.feet.x : sprite.feet.x
  const left = toSpriteGrid(species.position.x * gardenGrid.width - feetX * width)
  const top = toSpriteGrid(species.position.y * gardenGrid.height - height)
  return { sprite, feetX, left, top, width, height }
}

/** Places a bird with every sprite pixel on the half-pixel grid of the garden. */
function birdStyle(species: Species): Record<string, string> {
  const { left, top, width } = birdFrame(species)
  return { left: percentX(left), top: percentY(top), width: percentX(width) }
}

/**
 * An opaque palette shadow behind the feet, on the art grid: one art pixel
 * high, one wider than the feet on each side.
 */
function shadowStyle(species: Species): Record<string, string> {
  const { sprite, feetX, left, top, width, height } = birdFrame(species)
  const shadowWidth = Math.round(sprite.feet.width * width) + 2
  return {
    left: percentX(Math.round(left + feetX * width - shadowWidth / 2)),
    top: percentY(Math.ceil(top + height) - 1),
    width: percentX(shadowWidth),
    height: percentY(1),
    background: birdShadowColor,
  }
}

/**
 * The wind sets the pace of the original foliage poses and of the cloud
 * drift. Changing the playback rate keeps the current pose, so nothing jumps.
 */
async function applyWind(): Promise<void> {
  await nextTick()
  const root = surface.value
  if (!root) return
  for (const element of root.querySelectorAll<HTMLElement>('.garden-layer')) {
    for (const animation of element.getAnimations()) animation.updatePlaybackRate(foliageRate(wind.value))
  }
  for (const element of root.querySelectorAll<HTMLElement>('.garden-cloud')) {
    for (const animation of element.getAnimations()) animation.updatePlaybackRate(cloudRate(wind.value))
  }
}

watch([wind, layersReady, motionReduced], applyWind)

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
    <div ref="surface" class="garden-surface">
    <img class="garden-background" :src="layersReady ? gardenSkyAsset.url : gardenAsset.url" alt="" width="558" height="314" fetchpriority="high" />
    <template v-if="layersReady">
      <span v-for="cloud in gardenCloudLayers" :key="cloud.url" class="garden-cloud" :style="cloudStyle(cloud)" aria-hidden="true" />
      <span
        v-for="layer in gardenAnimationLayers"
        :key="layer.id"
        class="garden-layer"
        :class="[`garden-layer-${layer.id}`, { 'garden-layer-still': foliageStill }]"
        :style="{ backgroundImage: `url(${layer.url})`, '--garden-loop-duration': `${layer.durationSeconds}s` }"
        aria-hidden="true"
      />
    </template>
    <GardenRain :intensity="rain" :slant="rainSlant(wind)" :animated="!motionReduced" :paused="pageHidden" />
    <template v-for="species in speciesCatalog" :key="species.id">
      <span
        v-if="preferences.species[species.id].enabled"
        class="garden-bird-shadow"
        :style="shadowStyle(species)"
        aria-hidden="true"
      />
      <span
        v-if="preferences.species[species.id].enabled"
        class="garden-bird"
        :class="`bird-${species.id}`"
        :style="birdStyle(species)"
        aria-hidden="true"
      >
        <BirdSpritesheet
          :src="birdSprites[species.id].url"
          :aspect-ratio="`${birdSprites[species.id].frameWidth} / ${birdSprites[species.id].frameHeight}`"
          :mirrored="birdSprites[species.id].mirrored"
          animated
        />
      </span>
    </template>
    </div>
  </figure>
</template>

<style scoped>
.garden-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-size: 400% 400%;
  background-position: 0% 0%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  animation: garden-layer-frames var(--garden-loop-duration) steps(1, end) infinite;
}

.garden-layer-still {
  animation: none;
}

.garden-scene-paused .garden-layer {
  animation-play-state: paused;
}

/* The atlas contains 16 full-scene frames, in row-major order on a 4 × 4 grid. */
@keyframes garden-layer-frames {
  0% { background-position: 0% 0%; }
  6.25% { background-position: 33.333333% 0%; }
  12.5% { background-position: 66.666667% 0%; }
  18.75% { background-position: 100% 0%; }
  25% { background-position: 0% 33.333333%; }
  31.25% { background-position: 33.333333% 33.333333%; }
  37.5% { background-position: 66.666667% 33.333333%; }
  43.75% { background-position: 100% 33.333333%; }
  50% { background-position: 0% 66.666667%; }
  56.25% { background-position: 33.333333% 66.666667%; }
  62.5% { background-position: 66.666667% 66.666667%; }
  68.75% { background-position: 100% 66.666667%; }
  75% { background-position: 0% 100%; }
  81.25% { background-position: 33.333333% 100%; }
  87.5% { background-position: 66.666667% 100%; }
  93.75% { background-position: 100% 100%; }
  100% { background-position: 0% 0%; }
}

.garden-cloud {
  position: absolute;
  pointer-events: none;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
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
  .garden-layer,
  .garden-cloud {
    animation: none;
  }
}
</style>
