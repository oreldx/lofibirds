<script setup lang="ts">
import { useSpacedAnimation } from '../composables/useSpacedAnimation'
import type { GardenSwayLayer } from '../data/resources'
import { gardenGrid } from '../data/garden-layout'

defineProps<{ zone: GardenSwayLayer }>()
// Une rafale de 2 s après 6 à 18 s de calme, indépendamment des autres zones.
const { playing, schedule } = useSpacedAnimation(() => true, 6000, 18000)
const percent = (value: number, total: number) => `${value / total * 100}%`
</script>

<template>
  <span
    class="garden-sway"
    :class="{ 'garden-sway-gusting': playing }"
    :style="{
      backgroundImage: `url(${zone.url})`,
      backgroundSize: `${zone.poses * 100}% 100%`,
      left: percent(zone.x, gardenGrid.width),
      top: percent(zone.y, gardenGrid.height),
      width: percent(zone.width, gardenGrid.width),
      height: percent(zone.height, gardenGrid.height),
    }"
    aria-hidden="true"
    @animationend="schedule"
  />
</template>

<style scoped>
/* The strip holds five poses, full left to full right; the middle one is at rest. */
.garden-sway {
  position: absolute;
  pointer-events: none;
  background-position: 50% 0%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
}

.garden-sway-gusting {
  animation: garden-sway-gust 2s steps(1, end) 1;
}

/* One gust: lean with the wind, swing back past rest, then settle. */
@keyframes garden-sway-gust {
  0% { background-position-x: 75%; }
  10% { background-position-x: 100%; }
  30% { background-position-x: 75%; }
  40% { background-position-x: 50%; }
  50% { background-position-x: 25%; }
  70% { background-position-x: 50%; }
  80% { background-position-x: 75%; }
  90%, 100% { background-position-x: 50%; }
}

@media (prefers-reduced-motion: reduce) {
  .garden-sway-gusting { animation: none; }
}
</style>
