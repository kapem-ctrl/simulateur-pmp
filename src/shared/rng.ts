/** Générateur pseudo-aléatoire déterministe (mulberry32), pour des tirages reproductibles. */
export type Rng = () => number

export function makeRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** Répartit n en parts entières proportionnelles aux poids (méthode du plus fort reste). */
export function largestRemainder<K extends string>(n: number, weights: Record<K, number>): Record<K, number> {
  const keys = Object.keys(weights) as K[]
  const sum = keys.reduce((s, k) => s + weights[k], 0)
  const raw = keys.map((k) => ({ k, v: (n * weights[k]) / sum }))
  const out = Object.fromEntries(raw.map((r) => [r.k, Math.floor(r.v)])) as Record<K, number>
  let rest = n - raw.reduce((s, r) => s + Math.floor(r.v), 0)
  const byFrac = [...raw].sort((x, y) => y.v - Math.floor(y.v) - (x.v - Math.floor(x.v)))
  for (const r of byFrac) {
    if (rest <= 0) break
    out[r.k]++
    rest--
  }
  return out
}

/** Découpe n en `parts` blocs aussi égaux que possible (les premiers reçoivent le surplus). */
export function splitEven(n: number, parts: number): number[] {
  const base = Math.floor(n / parts)
  const extra = n % parts
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0))
}

/** Graine stable dérivée d'un texte (ordre d'affichage reproductible par question). */
export function seedFrom(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
