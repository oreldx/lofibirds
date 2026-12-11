import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Plays a one-shot CSS animation after random pauses of `minPauseMs` to
 * `maxPauseMs`. Nothing plays while motion is reduced or the page is hidden.
 * Call `schedule` when the animation ends to wait for the next one.
 */
export function useSpacedAnimation(enabled: () => boolean, minPauseMs: number, maxPauseMs: number) {
  const playing = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let reducedMotion: MediaQueryList | undefined

  function schedule(): void {
    clearTimeout(timer)
    timer = undefined
    playing.value = false
    if (!enabled() || !reducedMotion || reducedMotion.matches || document.hidden) return

    timer = setTimeout(() => {
      timer = undefined
      playing.value = true
    }, minPauseMs + Math.random() * (maxPauseMs - minPauseMs))
  }

  onMounted(() => {
    if (!enabled()) return
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.addEventListener('change', schedule)
    document.addEventListener('visibilitychange', schedule)
    schedule()
  })

  onBeforeUnmount(() => {
    clearTimeout(timer)
    reducedMotion?.removeEventListener('change', schedule)
    document.removeEventListener('visibilitychange', schedule)
  })

  return { playing, schedule }
}
