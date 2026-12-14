<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { gardenGrid, gardenRainColors } from '../data/garden-layout'
import { RAIN, RainField, seededRandom } from '../scene/rain'

const props = defineProps<{
  /** Rain from 0 to 1. */
  intensity: number
  /** Horizontal art pixels per row fallen. */
  slant: number
  /** False with reduced motion: the rain stays as a still frame. */
  animated: boolean
  /** True in a hidden tab: the rain stops where it is. */
  paused: boolean
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const field = new RainField(gardenGrid, seededRandom(1))
let context: CanvasRenderingContext2D | null = null
let frame: number | undefined
let last: number | undefined
let elapsed = 0

/** Draws whole, opaque art pixels on a canvas at the native grid. */
function draw(): void {
  if (!context) return
  context.clearRect(0, 0, gardenGrid.width, gardenGrid.height)
  for (const near of [false, true]) {
    context.fillStyle = near ? gardenRainColors.near : gardenRainColors.far
    field.pixels((x, y, isNear) => {
      if (isNear === near) context!.fillRect(x, y, 1, 1)
    })
  }
}

function tick(now: number): void {
  frame = undefined
  // A long gap, after a hidden tab for instance, does not replay missed ticks.
  elapsed = Math.min(elapsed + (last === undefined ? 0 : now - last), 250)
  last = now
  const period = 1000 / RAIN.ticksPerSecond
  let stepped = false
  while (elapsed >= period) {
    field.step()
    elapsed -= period
    stepped = true
  }
  if (stepped) draw()
  if (!field.idle) frame = requestAnimationFrame(tick)
  else stop()
}

function stop(): void {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
  last = undefined
  elapsed = 0
}

function update(): void {
  field.setIntensity(props.intensity)
  field.setSlant(props.slant)
  if (!props.animated) {
    stop()
    field.settle()
    draw()
  } else if (props.paused || field.idle) {
    stop()
    if (field.idle) draw()
  } else if (frame === undefined) {
    frame = requestAnimationFrame(tick)
  }
}

watch(() => [props.intensity, props.slant, props.animated, props.paused], update)

onMounted(() => {
  context = canvas.value?.getContext('2d') ?? null
  // The rain is already falling when the garden opens.
  field.setSlant(props.slant)
  field.setIntensity(props.intensity)
  field.settle()
  draw()
  update()
})

onBeforeUnmount(stop)
</script>

<template>
  <canvas ref="canvas" class="garden-rain" :width="gardenGrid.width" :height="gardenGrid.height" aria-hidden="true" />
</template>

<style scoped>
.garden-rain {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  image-rendering: pixelated;
}
</style>
