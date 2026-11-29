import { DOMAIN_CODE, getTask, type DomainId } from './eco'
import { overlaps, refError, regionFor } from './chartLayout'
import { LOT1_EXHIBIT_KINDS, SVG_CHART_KINDS, type Exhibit, type Question, type Zone } from './schema'

export interface Issue {
  level: 'error' | 'warning'
  id?: string
  file?: string
  message: string
}

const TYPE_TO_INTERACTION: Record<string, string[]> = {
  single: ['single'],
  multiple: ['multiple'],
  case: ['single', 'multiple', 'dropdown', 'matching', 'hotspot', 'enhanced_matching'],
  graphic: ['single', 'multiple', 'dropdown'],
  matching: ['matching'],
  enhanced_matching: ['enhanced_matching'],
  hotspot: ['hotspot'],
  dropdown: ['dropdown']
}

const BANNED_OPTION_RE = /(toutes les réponses|aucune des réponses|aucune de ces réponses|toutes ces réponses|a et b|b et c)/i

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length
}

export function checkExhibit(ex: Exhibit, where: string, id: string | undefined, renderableKinds: readonly string[]): Issue[] {
  const out: Issue[] = []
  if (!renderableKinds.includes(ex.kind)) {
    out.push({ level: 'error', id, message: `${where} : type de pièce jointe « ${ex.kind} » pas encore affichable` })
  }
  if (ex.kind === 'table') {
    ex.rows.forEach((r, i) => {
      if (r.length !== ex.columns.length) {
        out.push({ level: 'error', id, message: `${where} : ligne ${i + 1} a ${r.length} cellules pour ${ex.columns.length} colonnes` })
      }
    })
  }
  if ('series' in ex) {
    ex.series.forEach((s) => {
      if (s.values.length !== ex.x.length) {
        out.push({ level: 'error', id, message: `${where} : série « ${s.name} » a ${s.values.length} valeurs pour ${ex.x.length} points` })
      }
    })
  }
  if (ex.kind === 'pi_matrix') {
    ex.items.forEach((it) => {
      if (it.p >= ex.probabilities.length || it.i >= ex.impacts.length) {
        out.push({ level: 'error', id, message: `${where} : « ${it.label} » hors de la matrice` })
      }
    })
  }
  return out
}

/**
 * Vérifications sémantiques d'une question déjà conforme au schéma Zod.
 * `caseId` est fourni quand la question provient d'un fichier d'étude de cas.
 */
export function checkQuestion(
  q: Question,
  opts: { caseId?: string; renderableKinds?: readonly string[] } = {}
): Issue[] {
  const out: Issue[] = []
  const err = (message: string) => out.push({ level: 'error', id: q.id, message })
  const warn = (message: string) => out.push({ level: 'warning', id: q.id, message })
  const renderable = opts.renderableKinds ?? LOT1_EXHIBIT_KINDS

  const task = getTask(q.domain as DomainId, q.task)
  if (!task) {
    err(`tâche ${q.task} inexistante dans le domaine ${q.domain}`)
  } else {
    q.enablers.forEach((e) => {
      if (e > task.enablers.length) err(`catalyseur ${e} inexistant (la tâche en a ${task.enablers.length})`)
    })
  }

  // Identifiant et rattachement à une étude de cas
  if (opts.caseId) {
    if (q.type !== 'case') err('une question de fichier d\'étude de cas doit avoir type "case"')
    if (q.caseId !== opts.caseId) err(`caseId attendu ${opts.caseId}`)
    if (!q.id.startsWith(`${opts.caseId}-Q`)) err(`id attendu ${opts.caseId}-Qn`)
  } else {
    const prefix = `${DOMAIN_CODE[q.domain as DomainId]}-T${String(q.task).padStart(2, '0')}-`
    if (!q.id.startsWith(prefix)) err(`id doit commencer par ${prefix}`)
    if (q.type === 'case') err('type "case" réservé aux fichiers content/cases')
    if (q.caseId) err('caseId interdit hors étude de cas')
  }

  if (!TYPE_TO_INTERACTION[q.type]?.includes(q.interaction)) {
    err(`type « ${q.type} » incompatible avec l'interaction « ${q.interaction} »`)
  }
  if (['graphic', 'hotspot', 'enhanced_matching'].includes(q.type) && !q.chart) {
    err(`type « ${q.type} » : le champ chart est obligatoire`)
  }
  if (q.chart) out.push(...checkExhibit(q.chart, 'chart', q.id, renderable))

  if (q.interaction === 'single' || q.interaction === 'multiple') {
    const ids = q.options.map((o) => o.id)
    const expected = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, ids.length)
    if (ids.join() !== expected.join()) err(`options : ids attendus ${expected.join(', ')}`)
    const texts = new Set(q.options.map((o) => o.text.trim().toLowerCase()))
    if (texts.size !== q.options.length) err('deux options ont le même texte')
    q.options.forEach((o) => {
      if (BANNED_OPTION_RE.test(o.text)) err(`option ${o.id} : formulation interdite (« toutes/aucune des réponses »)`)
    })
    const correct = q.interaction === 'single' ? [q.correct] : q.correct
    if (new Set(correct).size !== correct.length) err('bonne réponse en double')
    correct.forEach((c) => {
      if (!ids.includes(c)) err(`bonne réponse « ${c} » absente des options`)
    })
    if (q.interaction === 'single' && q.options.length !== 4 && q.type !== 'graphic') {
      warn(`QCM unique à ${q.options.length} options (4 attendues hors graphique)`)
    }
    if (q.interaction === 'multiple' && q.correct.length !== q.selectCount) {
      err(`${q.correct.length} bonnes réponses pour selectCount = ${q.selectCount}`)
    }
    if (q.interaction === 'single') {
      const len = (id: string) => q.options.find((o) => o.id === id)?.text.length ?? 0
      const best = len(q.correct)
      const longestOther = Math.max(...q.options.filter((o) => o.id !== q.correct).map((o) => o.text.length))
      if (best > longestOther * 1.2) {
        warn(`la bonne réponse est nettement la plus longue (${best} car. contre ${longestOther}) : indice involontaire`)
      }
    }
    const wrong = ids.filter((i) => !correct.includes(i as never)).sort()
    const rationaleKeys = Object.keys(q.distractorRationale).sort()
    if (wrong.join() !== rationaleKeys.join()) {
      err(`distractorRationale doit couvrir exactement les mauvaises options (${wrong.join(', ')}), reçu (${rationaleKeys.join(', ')})`)
    }
  }

  const checkZones = (zones: Zone[], what: string) => {
    if (!q.chart) return
    if (!(SVG_CHART_KINDS as readonly string[]).includes(q.chart.kind)) {
      err(`${what} : le graphique doit être de type ${SVG_CHART_KINDS.join(', ')} (reçu « ${q.chart.kind} »)`)
      return
    }
    const ids = zones.map((z) => z.id)
    if (new Set(ids).size !== ids.length) err(`${what} : ids de zone en double`)
    const rects = zones.map((z) => {
      const e = refError(q.chart!, z.ref)
      if (e) err(`${what} « ${z.id} » : ${e}`)
      return e ? null : regionFor(q.chart!, z.ref)
    })
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        if (rects[a] && rects[b] && overlaps(rects[a]!, rects[b]!)) err(`${what} : les zones « ${ids[a]} » et « ${ids[b]} » se chevauchent`)
      }
    }
  }

  if (q.interaction === 'matching') {
    const left = q.left.map((l) => l.id)
    const right = q.right.map((r) => r.id)
    if (new Set(left).size !== left.length || new Set(right).size !== right.length) err('matching : ids en double')
    if (left.length !== right.length) err(`matching : ${left.length} éléments pour ${right.length} descriptions (il en faut autant)`)
    if (Object.keys(q.correct).sort().join() !== [...left].sort().join()) err('matching : chaque élément de gauche doit avoir une correspondance')
    const targets = Object.values(q.correct)
    targets.forEach((r) => {
      if (!right.includes(r)) err(`matching : description « ${r} » inconnue`)
    })
    if (new Set(targets).size !== targets.length) err('matching : deux éléments pointent vers la même description')
  }

  if (q.interaction === 'dropdown') {
    const tokens = [...q.template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])
    const blankIds = q.blanks.map((b) => b.id)
    if (tokens.sort().join() !== [...blankIds].sort().join()) err('dropdown : les {{id}} du gabarit ne correspondent pas aux blanks')
    q.blanks.forEach((b) => {
      if (b.correct >= b.options.length) err(`dropdown : bonne réponse hors liste pour ${b.id}`)
      if (new Set(b.options.map((o) => o.toLowerCase())).size !== b.options.length) err(`dropdown : options en double pour ${b.id}`)
    })
  }

  if (q.interaction === 'hotspot') {
    checkZones(q.zones, 'hotspot')
    const zoneIds = new Set(q.zones.map((z) => z.id))
    q.correct.forEach((c) => {
      if (!zoneIds.has(c)) err(`hotspot : zone « ${c} » inconnue`)
    })
    if (new Set(q.correct).size !== q.correct.length) err('hotspot : bonne zone en double')
    if (q.correct.length >= q.zones.length) err('hotspot : toutes les zones ne peuvent pas être bonnes')
  }

  if (q.interaction === 'enhanced_matching') {
    checkZones(q.targets, 'enhanced_matching')
    const targets = new Set(q.targets.map((t) => t.id))
    const tokens = q.tokens.map((t) => t.id)
    if (new Set(tokens).size !== tokens.length) err("enhanced_matching : ids d'étiquette en double")
    if (tokens.length > targets.size) err("enhanced_matching : plus d'étiquettes que d'emplacements")
    if (Object.keys(q.correct).sort().join() !== [...tokens].sort().join()) err('enhanced_matching : chaque étiquette doit avoir un emplacement dans correct')
    const used = Object.values(q.correct)
    used.forEach((t) => {
      if (!targets.has(t)) err(`enhanced_matching : emplacement « ${t} » inconnu`)
    })
    if (new Set(used).size !== used.length) err('enhanced_matching : deux étiquettes vont au même emplacement')
  }

  if (['matching', 'dropdown', 'hotspot', 'enhanced_matching'].includes(q.interaction) && !q.distractorRationale) {
    warn('distractorRationale absent : expliquez les erreurs les plus probables')
  }

  // Style
  const words = wordCount(q.stem)
  const classic = q.type === 'single' || q.type === 'multiple'
  if (!opts.caseId && classic && (words < 40 || words > 170)) warn(`énoncé de ${words} mots (60 à 150 visés)`)
  if (!opts.caseId && !classic && (words < 15 || words > 170)) warn(`énoncé de ${words} mots (15 à 150 visés pour ce type)`)
  if (!/\(.+\)/.test(q.explanation + q.stem)) {
    warn('aucun terme anglais entre parenthèses dans l\'énoncé ni dans l\'explication')
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Similarité de texte (quasi-doublons)                                */
/* ------------------------------------------------------------------ */

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function shingles(s: string, n = 3): Set<string> {
  const w = normalize(s).split(' ')
  const out = new Set<string>()
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' '))
  return out
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

export const NEAR_DUP_ERROR = 0.5
export const NEAR_DUP_WARNING = 0.3
