/**
 * Rain on the art grid of the garden. Drops are short runs of whole art
 * pixels that fall a whole number of rows per tick and stop at their own
 * ground row, lower for near drops than for far ones.
 */
export interface Drop {
  /** Head position in art pixels; drawn at whole pixels. */
  x: number
  y: number
  length: number
  /** Rows per tick. */
  speed: number
  /** Last row the drop reaches, for depth. */
  ground: number
  near: boolean
}

export const RAIN = {
  /** Drops at full volume. */
  maxDrops: 520,
  /** Ticks per second. */
  ticksPerSecond: 15,
  near: { share: 0.4, length: [5, 8], speed: 7, ground: [190, 314] },
  far: { share: 0.6, length: [3, 5], speed: 5, ground: [110, 240] },
} as const

/** Small seeded generator, so a still frame of rain is the same on every load. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class RainField {
  readonly drops: Drop[] = []
  private readonly grid: { readonly width: number; readonly height: number }
  private readonly random: () => number
  private target = 0
  private slant = 0

  constructor(grid: { readonly width: number; readonly height: number }, random: () => number = Math.random) {
    this.grid = grid
    this.random = random
  }

  /** Number of drops for an intensity from 0 to 1. */
  setIntensity(intensity: number): void {
    this.target = Math.round(Math.max(0, Math.min(1, intensity)) * RAIN.maxDrops)
  }

  /** Horizontal art pixels per row fallen. */
  setSlant(slant: number): void {
    this.slant = slant
  }

  get idle(): boolean {
    return this.target === 0 && this.drops.length === 0
  }

  /** Brings the field straight to its target, drops spread over their fall, for a still frame. */
  settle(): void {
    this.drops.length = Math.min(this.drops.length, this.target)
    while (this.drops.length < this.target) {
      const drop = this.spawn()
      drop.y = drop.ground * this.random()
      drop.x += drop.y * this.slant
      this.drops.push(drop)
    }
  }

  /**
   * Advances one tick. Landed drops start again from the top while the field
   * is above its target; a few new ones join per tick, so the rain builds up.
   */
  step(): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i]!
      drop.y += drop.speed
      drop.x += drop.speed * this.slant
      if (drop.y - drop.length < drop.ground) continue
      if (this.drops.length > this.target) this.drops.splice(i, 1)
      else this.drops[i] = this.spawn()
    }
    const joining = Math.min(this.target - this.drops.length, Math.ceil(this.target / 20))
    for (let n = 0; n < joining; n++) this.drops.push(this.spawn())
  }

  /** Calls draw for every visible pixel of every drop. */
  pixels(draw: (x: number, y: number, near: boolean) => void): void {
    for (const drop of this.drops) {
      const top = Math.floor(drop.y)
      for (let k = 0; k < drop.length; k++) {
        const y = top - k
        if (y < 0 || y > drop.ground || y >= this.grid.height) continue
        const x = Math.floor(drop.x - k * this.slant)
        if (x >= 0 && x < this.grid.width) draw(x, y, drop.near)
      }
    }
  }

  private spawn(): Drop {
    const near = this.random() < RAIN.near.share
    const kind = near ? RAIN.near : RAIN.far
    const between = ([min, max]: readonly [number, number]) => min + Math.floor(this.random() * (max - min + 1))
    const ground = between(kind.ground)
    return {
      // Slanted rain enters from the left too, so the whole width stays covered.
      x: -ground * this.slant + this.random() * (this.grid.width + ground * this.slant),
      y: -this.random() * 40,
      length: between(kind.length),
      speed: kind.speed,
      ground,
      near,
    }
  }
}
