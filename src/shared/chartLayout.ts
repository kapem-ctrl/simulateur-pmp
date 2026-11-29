import type { ChartRef, Exhibit } from './schema'

/**
 * Géométrie des graphiques SVG, partagée par l'affichage et le validateur.
 * Les zones des questions (pointer-cliquer, appariement amélioré) sont décrites par leur contenu
 * (plage d'abscisses, case de matrice, tâche, colonne) ; cette géométrie les convertit en rectangles.
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const VB_W = 640

type Series = Extract<Exhibit, { series: unknown }>
type PIMatrix = Extract<Exhibit, { kind: 'pi_matrix' }>
type Gantt = Extract<Exhibit, { kind: 'gantt' }>
type Kanban = Extract<Exhibit, { kind: 'kanban' }>

export function isSeries(c: Exhibit): c is Series {
  return 'series' in c
}

/** Arrondi « propre » vers le haut : 1, 2, 2,5 ou 5 × 10^k. */
export function niceMax(v: number): number {
  if (!(v > 0)) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}

/* ------------------------------ séries ------------------------------ */

export interface SeriesLayout {
  vbH: number
  plot: Rect
  n: number
  yMax: number
  bar: boolean
  xAt(i: number): number
  yAt(v: number): number
  step: number
}

export function seriesLayout(c: Series): SeriesLayout {
  const vbH = 360
  const plot = { x: 60, y: 44, w: VB_W - 60 - 24, h: vbH - 44 - 52 }
  const n = c.x.length
  const bar = c.kind === 'bar'
  const vals =
    c.kind === 'cfd'
      ? c.x.map((_, i) => c.series.reduce((s, ser) => s + (ser.values[i] ?? 0), 0))
      : c.series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const yMax = niceMax(Math.max(0, ...vals))
  const step = bar ? plot.w / n : n > 1 ? plot.w / (n - 1) : plot.w
  return {
    vbH,
    plot,
    n,
    yMax,
    bar,
    step,
    xAt: (i) => (bar ? plot.x + step * (i + 0.5) : n > 1 ? plot.x + i * step : plot.x + plot.w / 2),
    yAt: (v) => plot.y + plot.h - (v / yMax) * plot.h
  }
}

/* ------------------------------ matrice ----------------------------- */

export interface PILayout {
  vbH: number
  grid: Rect
  cw: number
  ch: number
  cell(p: number, i: number): Rect
}

export function piLayout(c: PIMatrix): PILayout {
  const P = c.probabilities.length
  const I = c.impacts.length
  const vbH = Math.max(300, 60 + P * 64)
  const grid = { x: 120, y: 16, w: VB_W - 120 - 16, h: vbH - 16 - 56 }
  const cw = grid.w / I
  const ch = grid.h / P
  // probabilité la plus haute en haut
  return { vbH, grid, cw, ch, cell: (p, i) => ({ x: grid.x + i * cw, y: grid.y + (P - 1 - p) * ch, w: cw, h: ch }) }
}

/* ------------------------------- Gantt ------------------------------ */

export interface GanttLayout {
  vbH: number
  rowH: number
  labelW: number
  maxT: number
  xAt(t: number): number
  row(index: number): Rect
}

export function ganttLayout(c: Gantt): GanttLayout {
  const rowH = 32
  const top = 36
  const labelW = 170
  const vbH = top + c.tasks.length * rowH + 28
  const maxT = Math.max(1, ...c.tasks.map((t) => t.start + t.duration), c.today ?? 0)
  const span = VB_W - labelW - 20
  return {
    vbH,
    rowH,
    labelW,
    maxT,
    xAt: (t) => labelW + (t / maxT) * span,
    row: (index) => ({ x: 0, y: top + index * rowH, w: VB_W, h: rowH })
  }
}

/* ------------------------------ Kanban ------------------------------ */

export interface KanbanLayout {
  vbH: number
  colW: number
  column(index: number): Rect
  card(col: number, k: number): Rect
}

export function kanbanLayout(c: Kanban): KanbanLayout {
  const gap = 10
  const n = c.columns.length
  const colW = (VB_W - gap * (n + 1)) / n
  const maxCards = Math.max(1, ...c.columns.map((col) => col.cards.length))
  const vbH = 56 + maxCards * 40 + 16
  return {
    vbH,
    colW,
    column: (index) => ({ x: gap + index * (colW + gap), y: 4, w: colW, h: vbH - 8 }),
    card: (col, k) => ({ x: gap + col * (colW + gap) + 6, y: 56 + k * 40, w: colW - 12, h: 32 })
  }
}

/* ------------------------- zones des questions ---------------------- */

export function viewBoxHeight(c: Exhibit): number {
  if (isSeries(c)) return seriesLayout(c).vbH
  if (c.kind === 'pi_matrix') return piLayout(c).vbH
  if (c.kind === 'gantt') return ganttLayout(c).vbH
  if (c.kind === 'kanban') return kanbanLayout(c).vbH
  return 0
}

/** Message d'erreur si la zone ne correspond pas au graphique, sinon null. */
export function refError(c: Exhibit, ref: ChartRef): string | null {
  switch (ref.kind) {
    case 'x':
      if (!isSeries(c)) return `zone « x » réservée aux graphiques en séries (graphique : ${c.kind})`
      if (ref.from > ref.to) return `plage x invalide : from ${ref.from} > to ${ref.to}`
      if (ref.to >= c.x.length) return `plage x hors graphique : to ${ref.to} pour ${c.x.length} points`
      return null
    case 'cell':
      if (c.kind !== 'pi_matrix') return `zone « cell » réservée à la matrice probabilité/impact (graphique : ${c.kind})`
      if (ref.p >= c.probabilities.length || ref.i >= c.impacts.length) return `case (${ref.p}, ${ref.i}) hors matrice`
      return null
    case 'task':
      if (c.kind !== 'gantt') return `zone « task » réservée au Gantt (graphique : ${c.kind})`
      if (!c.tasks.some((t) => t.id === ref.id)) return `tâche « ${ref.id} » absente du Gantt`
      return null
    case 'column':
      if (c.kind !== 'kanban') return `zone « column » réservée au Kanban (graphique : ${c.kind})`
      if (ref.index >= c.columns.length) return `colonne ${ref.index} hors tableau (${c.columns.length} colonnes)`
      return null
  }
}

/** Rectangle (unités du viewBox) d'une zone, ou null si elle ne correspond pas au graphique. */
export function regionFor(c: Exhibit, ref: ChartRef): Rect | null {
  if (refError(c, ref)) return null
  switch (ref.kind) {
    case 'x': {
      const L = seriesLayout(c as Series)
      const half = L.bar ? L.step / 2 : L.n > 1 ? L.step / 2 : L.plot.w / 2
      const left = Math.max(0, L.xAt(ref.from) - half)
      const right = Math.min(VB_W, L.xAt(ref.to) + half)
      return { x: left, y: L.plot.y - 8, w: right - left, h: L.plot.h + 16 }
    }
    case 'cell':
      return piLayout(c as PIMatrix).cell(ref.p, ref.i)
    case 'task': {
      const g = c as Gantt
      return ganttLayout(g).row(g.tasks.findIndex((t) => t.id === ref.id))
    }
    case 'column':
      return kanbanLayout(c as Kanban).column(ref.index)
  }
}

export function overlaps(a: Rect, b: Rect): boolean {
  const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return ix > 0.5 && iy > 0.5
}

/** Zone contenant un point (unités du viewBox). */
export function zoneAt<T extends { ref: ChartRef }>(c: Exhibit, zones: T[], x: number, y: number): T | undefined {
  return zones.find((z) => {
    const r = regionFor(c, z.ref)
    return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
  })
}
