/**
 * npm run bank:blind-check
 *
 * Compare les réponses du relecteur (content/.review/answers/*.json) au corrigé.
 * Format attendu d'un fichier de réponses :
 *   [{ "id": "PRO-T05-0001", "answer": [2], "ambiguous": false, "note": "…" }]
 * `answer` contient les numéros d'options de l'export à l'aveugle.
 * Écrit content/.review/disagreements.json et affiche le taux de désaccord par groupe.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { loadBank } from '../src/shared/bankLoader'

const contentDir = resolve(__dirname, '..', 'content')
const reviewDir = resolve(contentDir, '.review')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const byId = new Map(bank.questions.map((q) => [q.id, q]))
const keyMap: Record<string, Record<string, string>> = JSON.parse(readFileSync(resolve(reviewDir, 'blind-keymap.json'), 'utf-8'))

interface Answer {
  id: string
  answer: (number | string)[] | number | string
  ambiguous?: boolean
  note?: string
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
    if (!q || !map || (q.interaction !== 'single' && q.interaction !== 'multiple')) continue
    gTotal++
    const given = (Array.isArray(a.answer) ? a.answer : [a.answer]).map((n) => map[String(n)]).sort()
    const expected = (q.interaction === 'single' ? [q.correct] : [...q.correct]).sort()
    const same = given.join() === expected.join()
    if (!same || a.ambiguous) {
      gBad++
      disagreements.push({
        id: a.id,
        file: bank.sourceOf[a.id],
        reviewerAnswer: given,
        expected,
        ambiguous: !!a.ambiguous,
        note: a.note ?? ''
      })
    }
  }
  total += gTotal
  bad += gBad
  console.log(`${basename(f).padEnd(20)} ${gBad}/${gTotal} désaccord(s) ou ambiguïté(s) — ${gTotal ? ((gBad / gTotal) * 100).toFixed(1) : '0'} %`)
}
writeFileSync(resolve(reviewDir, 'disagreements.json'), JSON.stringify(disagreements, null, 2), 'utf-8')
console.log(`\nTotal : ${bad}/${total} — ${total ? ((bad / total) * 100).toFixed(1) : '0'} %. Détail dans content/.review/disagreements.json`)
