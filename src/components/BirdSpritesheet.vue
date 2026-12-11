<script setup lang="ts">
import { useSpacedAnimation } from '../composables/useSpacedAnimation'
import '../bird-poses.css'

const props = defineProps<{ src: string; aspectRatio: string; animated?: boolean }>()
// Une séquence de 3 s (12 poses à 4 images/s), après 8 à 25 s de repos.
const { playing: animating, schedule: scheduleAnimation } = useSpacedAnimation(() => !!props.animated, 8000, 25000)
</script>

<template>
  <span
    class="bird-spritesheet"
    :class="{ 'bird-spritesheet-animating': animating }"
    :style="{ backgroundImage: `url(${src})`, aspectRatio }"
    aria-hidden="true"
    @animationend="scheduleAnimation"
  />
</template>

<style scoped>
.bird-spritesheet {
  display: block;
  width: 100%;
  background-size: 400% 300%;
  background-position: 0% 0%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
}

.bird-spritesheet-animating {
  animation: bird-poses 3s steps(1, end) 1;
}

@media (prefers-reduced-motion: reduce) {
  .bird-spritesheet-animating { animation: none; }
}
</style>
