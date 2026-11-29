/**
 * npm run bank:blind-export [-- --ids id1,id2 | --file questions/process/t05.json]
 *
 * Écrit dans content/.review/blind/ les questions SANS corrigé ni explication,
 * pour qu'un relecteur distinct y réponde à l'aveugle. Un fichier par domaine + cases.json.
 * Les options sont re-mélangées et renommées (1, 2, 3…) pour ne rien trahir de la position d'origine.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadBank } from '../src/shared/bankLoader'
import type { Exhibit } from '../src/shared/schema'

const args = process.argv.slice(2)
const ids = args.includes('--ids') ? new Set(args[args.indexOf('--ids') + 1].split(',')) : null
const fileFilter = args.includes('--file') ? args[args.indexOf('--file') + 1]?.replace(/\\/g, '/') : null
const contentDir = resolve(__dirname, '..', 'content')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const outDir = resolve(contentDir, '.review', 'blind')
mkdirSync(outDir, { recursive: true })

function exhibitText(ex: Exhibit): string {
  if (ex.kind === 'table') return `${ex.title}\n${ex.columns.join(' | ')}\n${ex.rows.map((r) => r.join(' | ')).join('\n')}${ex.note ? `\n${ex.note}` : ''}`
  if (ex.kind === 'dashboard') return `${ex.title}\n${ex.tiles.map((t) => `${t.label} : ${t.value}${t.status ? ` (${t.status})` : ''}${t.note ? ` — ${t.note}` : ''}`).join('\n')}`
  return JSON.stringify(ex)
}

// mélange déterministe par id (pour que l'export soit reproductible)
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    const j = Math.abs(h) % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const caseById = new Map(bank.cases.map((c) => [c.id, c]))
const groups: Record<string, unknown[]> = {}
const keyMap: Record<string, Record<string, string>> = {}

for (const q of bank.questions) {
  if (ids && !ids.has(q.id)) continue
  if (fileFilter && bank.sourceOf[q.id].replace(/\\/g, '/') !== fileFilter) continue
  if (q.interaction !== 'single' && q.interaction !== 'multiple') continue
  const shuffled = seededShuffle(q.options, q.id)
  const map: Record<string, string> = {}
  const options = shuffled.map((o, i) => {
    map[String(i + 1)] = o.id
    return { n: i + 1, text: o.text }
  })
  keyMap[q.id] = map
  const c = q.caseId ? caseById.get(q.caseId) : undefined
  const item = {
    id: q.id,
    ...(c ? { caseScenario: c.scenario, caseExhibits: c.exhibits.map(exhibitText) } : {}),
    ...(q.chart ? { exhibit: exhibitText(q.chart) } : {}),
    stem: q.stem,
    options,
    answerFormat: q.interaction === 'single' ? 'un seul numéro' : `exactement ${q.selectCount} numéros`
  }
  const g = q.caseId ? 'cases' : q.domain
  ;(groups[g] ??= []).push(item)
}

for (const [g, items] of Object.entries(groups)) {
  writeFileSync(resolve(outDir, `${g}.json`), JSON.stringify(items, null, 2), 'utf-8')
  console.log(`${g}.json : ${items.length} question(s)`)
}
// Table de correspondance numéro → id d'option, réservée au script de comparaison
writeFileSync(resolve(contentDir, '.review', 'blind-keymap.json'), JSON.stringify(keyMap, null, 2), 'utf-8')
console.log(`Export dans ${outDir}`)
