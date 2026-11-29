/**
 * npm run bank:blind-check
 *
 * Compare les réponses du relecteur (content/.review/answers/*.json) au corrigé.
 * Format : [{ "id": "...", "answer": <selon answerFormat de l'export>, "ambiguous": false, "note": "" }]
 * Écrit content/.review/disagreements.json et affiche le taux de désaccord par groupe.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { loadBank } from '../src/shared/bankLoader'
import type { Question } from '../src/shared/schema'

const contentDir = resolve(__dirname, '..', 'content')
const reviewDir = resolve(contentDir, '.review')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const byId = new Map(bank.questions.map((q) => [q.id, q]))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const keyMap: Record<string, any> = JSON.parse(readFileSync(resolve(reviewDir, 'blind-keymap.json'), 'utf-8'))

interface Answer {
  id: string
  answer: unknown
  ambiguous?: boolean
  note?: string
}

const sortJoin = (a: string[]) => [...a].sort().join('|')
const recEq = (a: Record<string, string | number>, b: Record<string, string | number>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => String(a[k]) === String(b[k]))

/** Traduit la réponse du relecteur dans les ids internes et la compare au corrigé. */
function judge(q: Question, map: any, answer: unknown): { ok: boolean; given: unknown; expected: unknown } {
  switch (q.interaction) {
    case 'single':
    case 'multiple': {
      const given = (Array.isArray(answer) ? answer : [answer]).map((n) => map[String(n)])
      const expected = q.interaction === 'single' ? [q.correct] : [...q.correct]
      return { ok: sortJoin(given) === sortJoin(expected), given, expected }
    }
    case 'hotspot': {
      const given = (Array.isArray(answer) ? answer : [answer]).map((n) => map[String(n)])
      return { ok: sortJoin(given) === sortJoin(q.correct), given, expected: q.correct }
    }
    case 'matching': {
      const a = (answer ?? {}) as Record<string, number>
      const given: Record<string, string> = {}
      for (const [letter, n] of Object.entries(a)) given[map.left[String(n)]] = map.right[letter]
      return { ok: recEq(given, q.correct), given, expected: q.correct }
    }
    case 'enhanced_matching': {
      const a = (answer ?? {}) as Record<string, number>
      const given: Record<string, string> = {}
      for (const [letter, n] of Object.entries(a)) given[map.tokens[letter]] = map.targets[String(n)]
      return { ok: recEq(given, q.correct), given, expected: q.correct }
    }
    case 'dropdown': {
      const a = (answer ?? {}) as Record<string, number>
      const given: Record<string, number> = {}
      for (const [n, k] of Object.entries(a)) {
        const b = map[String(n)]
        if (b) given[b.id] = b.order[Number(k) - 1]
      }
      const expected = Object.fromEntries(q.blanks.map((b) => [b.id, b.correct]))
      return { ok: recEq(given, expected), given, expected }
    }
  }
}

const answersDir = resolve(reviewDir, 'answers')
if (!existsSync(answersDir)) {
  console.error('Aucun dossier content/.review/answers')
  process.exit(1)
}

const disagreements: unknown[] = []
let total = 0
let bad = 0
for (const f of readdirSync(answersDir).filter((x) => x.endsWith('.json'))) {
  const answers: Answer[] = JSON.parse(readFileSync(resolve(answersDir, f), 'utf-8'))
  let gTotal = 0
  let gBad = 0
  for (const a of answers) {
    const q = byId.get(a.id)
    const map = keyMap[a.id]
    if (!q || !map) continue
    gTotal++
    const r = judge(q, map, a.answer)
    if (!r.ok || a.ambiguous) {
      gBad++
      disagreements.push({ id: a.id, type: q.type, file: bank.sourceOf[a.id], reviewerAnswer: r.given, expected: r.expected, ambiguous: !!a.ambiguous, note: a.note ?? '' })
    }
  }
  total += gTotal
  bad += gBad
  console.log(`${basename(f).padEnd(20)} ${gBad}/${gTotal} désaccord(s) ou ambiguïté(s) — ${gTotal ? ((gBad / gTotal) * 100).toFixed(1) : '0'} %`)
}
writeFileSync(resolve(reviewDir, 'disagreements.json'), JSON.stringify(disagreements, null, 2), 'utf-8')
console.log(`\nTotal : ${bad}/${total} — ${total ? ((bad / total) * 100).toFixed(1) : '0'} %. Détail dans content/.review/disagreements.json`)
