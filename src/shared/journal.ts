import { DOMAINS, type DomainId } from './eco'
import type { Question, Response } from './schema'

/** Colonnes exactes de docs/Journal_erreurs_PMP.md. */
export const JOURNAL_COLUMNS = ['#', 'Date', 'Domaine/Thème', 'Question (résumé)', 'Mon erreur', 'Bonne réponse & règle à retenir'] as const

export interface JournalEntry {
  question: Question
  response: Response | null
  date: string
}

const cell = (s: string) => s.replace(/\r?\n+/g, ' ').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()

/** Résumé d'énoncé : la mise en situation tronquée, puis la question posée. */
export function summarizeStem(stem: string, max = 220): string {
  const text = stem.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const lastSentence = /[^.!?]*\?\s*$/.exec(text)?.[0]?.trim() ?? ''
  const room = Math.max(60, max - lastSentence.length - 3)
  const head = text.slice(0, room).replace(/\s+\S*$/, '')
  return lastSentence && lastSentence.length < max - 40 ? `${head}… ${lastSentence}` : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`
}

function optionText(q: Question, id: string): string {
  return 'options' in q ? (q.options.find((o) => o.id === id)?.text ?? id) : id
}

export function describeResponse(q: Question, r: Response | null): string {
  if (!r) return 'Sans réponse'
  if (r.kind === 'single') return optionText(q, r.choice)
  if (r.kind === 'multiple') return r.choices.map((c) => optionText(q, c)).join(' + ')
  return 'Réponse incorrecte'
}

export function describeCorrect(q: Question): string {
  if (q.interaction === 'single') return optionText(q, q.correct)
  if (q.interaction === 'multiple') return q.correct.map((c) => optionText(q, c)).join(' + ')
  return 'Voir la correction dans l\'application'
}

const formatDate = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Tableau Markdown au format du journal d'erreurs, prêt à coller dans un projet Claude. */
export function journalMarkdown(entries: JournalEntry[], startAt = 1): string {
  const header = `| ${JOURNAL_COLUMNS.join(' | ')} |`
  const sep = `|${JOURNAL_COLUMNS.map(() => '---').join('|')}|`
  const rows = entries.map((e, i) => {
    const q = e.question
    const d = DOMAINS[q.domain as DomainId]
    const task = d.tasks.find((t) => t.n === q.task)
    const theme = `${d.fr} (${d.en}) — T${q.task} ${task?.fr ?? ''}${q.tags.length ? ` · ${q.tags.join(', ')}` : ''}`
    const right = `${describeCorrect(q)} — Règle : ${q.rule}`
    return `| ${[String(startAt + i), formatDate(e.date), theme, summarizeStem(q.stem), describeResponse(q, e.response), right].map(cell).join(' | ')} |`
  })
  return [header, sep, ...rows].join('\n') + '\n'
}
