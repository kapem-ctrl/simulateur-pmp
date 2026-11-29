import { DOMAIN_CODE, getTask, type DomainId } from './eco'
import { LOT1_EXHIBIT_KINDS, type Exhibit, type Question } from './schema'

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

  if (q.interaction === 'matching') {
    const left = new Set(q.left.map((l) => l.id))
    const right = new Set(q.right.map((r) => r.id))
    if (Object.keys(q.correct).sort().join() !== [...left].sort().join()) err('matching : chaque élément de gauche doit avoir une correspondance')
    Object.values(q.correct).forEach((r) => {
      if (!right.has(r)) err(`matching : cible « ${r} » inconnue`)
    })
  }

  if (q.interaction === 'dropdown') {
    const tokens = [...q.template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])
    const blankIds = q.blanks.map((b) => b.id)
    if (tokens.sort().join() !== [...blankIds].sort().join()) err('dropdown : les {{id}} du gabarit ne correspondent pas aux blanks')
    q.blanks.forEach((b) => {
      if (b.correct >= b.options.length) err(`dropdown : bonne réponse hors liste pour ${b.id}`)
    })
  }

  if (q.interaction === 'hotspot') {
    const zoneIds = new Set(q.zones.map((z) => z.id))
    q.correct.forEach((c) => {
      if (!zoneIds.has(c)) err(`hotspot : zone « ${c} » inconnue`)
    })
  }

  if (q.interaction === 'enhanced_matching') {
    const targets = new Set(q.targets.map((t) => t.id))
    Object.values(q.correct).forEach((t) => {
      if (!targets.has(t)) err(`enhanced_matching : cible « ${t} » inconnue`)
    })
  }

  // Style
  const words = wordCount(q.stem)
  if (!opts.caseId && q.type !== 'graphic' && (words < 40 || words > 170)) {
    warn(`énoncé de ${words} mots (60 à 150 visés)`)
  }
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
