/**
 * npm run bank:blind-export [-- --match lot3,CASE-009 | --ids id1,id2 | --file questions/process/t05.json] [--chunk 40]
 *
 * Écrit dans content/.review/blind/ les questions SANS corrigé ni explication,
 * pour qu'un relecteur distinct y réponde à l'aveugle. Un fichier par domaine + cases.json,
 * ou, avec --chunk N, des fichiers d'au plus N questions (people-1.json, people-2.json…).
 * Les options sont re-mélangées et renumérotées pour ne rien trahir de la position d'origine.
 * La correspondance numéros → ids est dans content/.review/blind-keymap.json (réservée à bank:blind-check).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadBank } from '../src/shared/bankLoader'
import { isSeries } from '../src/shared/chartLayout'
import type { Exhibit } from '../src/shared/schema'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const ids = arg('--ids') ? new Set(arg('--ids')!.split(',')) : null
const fileFilter = arg('--file')?.replace(/\\/g, '/') ?? null
// --match accepte plusieurs motifs séparés par des virgules (un seul suffit)
const matches = arg('--match')?.split(',') ?? null
const chunk = Number(arg('--chunk') ?? 0)
const contentDir = resolve(__dirname, '..', 'content')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const outDir = resolve(contentDir, '.review', 'blind')
mkdirSync(outDir, { recursive: true })

export function exhibitText(ex: Exhibit): string {
  if (ex.kind === 'table') return `${ex.title}\n${ex.columns.join(' | ')}\n${ex.rows.map((r) => r.join(' | ')).join('\n')}${ex.note ? `\n${ex.note}` : ''}`
  if (ex.kind === 'dashboard') return `${ex.title}\n${ex.tiles.map((t) => `${t.label} : ${t.value}${t.status ? ` (${t.status})` : ''}${t.note ? ` — ${t.note}` : ''}`).join('\n')}`
  if (isSeries(ex)) {
    const head = `${ex.title} (${ex.kind}) — axe X : ${ex.xLabel}, axe Y : ${ex.yLabel}`
    const rows = ex.x.map((x, i) => `${x} : ${ex.series.map((s) => `${s.name} = ${s.values[i] ?? '—'}`).join(' ; ')}`)
    return [head, ...rows, ex.note ?? ''].join('\n').trim()
  }
  if (ex.kind === 'pi_matrix') {
    return [
      `${ex.title} — ${ex.pAxis ?? 'Probabilité'} (du plus faible au plus fort) : ${ex.probabilities.join(', ')} ; ${ex.iAxis ?? 'Impact'} : ${ex.impacts.join(', ')}`,
      ...ex.items.map((it) => `${it.label} : ${ex.pAxis ?? 'probabilité'} ${ex.probabilities[it.p]}, ${ex.iAxis ?? 'impact'} ${ex.impacts[it.i]}`),
      ex.note ?? ''
    ]
      .join('\n')
      .trim()
  }
  if (ex.kind === 'gantt') {
    return [
      `${ex.title} (unité : ${ex.unit})${ex.today !== undefined ? ` — aujourd'hui = ${ex.today}` : ''}`,
      ...ex.tasks.map(
        (t) =>
          `${t.id} ${t.name} : début ${t.start}, durée ${t.duration}${t.deps?.length ? `, après ${t.deps.join(', ')}` : ''}${t.progress !== undefined ? `, avancement ${t.progress} %` : ''}${t.critical ? ', critique' : ''}${t.milestone ? ', jalon' : ''}`
      ),
      ex.note ?? ''
    ]
      .join('\n')
      .trim()
  }
  return [`${ex.title}`, ...ex.columns.map((c) => `${c.name}${c.wip !== undefined ? ` (WIP ${c.wip})` : ''} : ${c.cards.join(' ; ') || 'vide'}`), ex.note ?? ''].join('\n').trim()
}

// mélange déterministe par id (export reproductible)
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
const L = (k: number) => String.fromCharCode(65 + k)

const caseById = new Map(bank.cases.map((c) => [c.id, c]))
const groups: Record<string, unknown[]> = {}
const keyMap: Record<string, unknown> = {}

for (const q of bank.questions) {
  const src = bank.sourceOf[q.id].replace(/\\/g, '/')
  if (ids && !ids.has(q.id)) continue
  if (fileFilter && src !== fileFilter) continue
  if (matches && !matches.some((m) => src.includes(m))) continue
  const c = q.caseId ? caseById.get(q.caseId) : undefined
  const common = {
    id: q.id,
    ...(c ? { caseScenario: c.scenario, caseExhibits: c.exhibits.map(exhibitText) } : {}),
    ...(q.chart ? { exhibit: exhibitText(q.chart) } : {}),
    stem: q.stem
  }
  let item: Record<string, unknown>
  switch (q.interaction) {
    case 'single':
    case 'multiple': {
      const shuffled = seededShuffle(q.options, q.id)
      keyMap[q.id] = Object.fromEntries(shuffled.map((o, i) => [String(i + 1), o.id]))
      item = {
        ...common,
        options: shuffled.map((o, i) => ({ n: i + 1, text: o.text })),
        answerFormat: q.interaction === 'single' ? '[numéro]' : `[exactement ${q.selectCount} numéros]`
      }
      break
    }
    case 'matching': {
      const left = seededShuffle(q.left, `${q.id}-l`)
      const right = seededShuffle(q.right, `${q.id}-r`)
      keyMap[q.id] = { left: Object.fromEntries(left.map((l, i) => [String(i + 1), l.id])), right: Object.fromEntries(right.map((r, i) => [L(i), r.id])) }
      item = {
        ...common,
        items: left.map((l, i) => ({ n: i + 1, text: l.text })),
        descriptions: right.map((r, i) => ({ letter: L(i), text: r.text })),
        answerFormat: '{"A": numéro de l\'élément, "B": …} (une entrée par description)'
      }
      break
    }
    case 'dropdown': {
      let n = 0
      const blanks = q.blanks.map((b) => {
        n++
        const order = seededShuffle(
          b.options.map((_, i) => i),
          `${q.id}-${b.id}`
        )
        return { n, id: b.id, order, options: order.map((idx, k) => ({ k: k + 1, text: b.options[idx] })) }
      })
      keyMap[q.id] = Object.fromEntries(blanks.map((b) => [String(b.n), { id: b.id, order: b.order }]))
      let text = q.template
      blanks.forEach((b) => (text = text.replace(`{{${b.id}}}`, `[[${b.n}]]`)))
      item = { ...common, text, blanks: blanks.map((b) => ({ n: b.n, options: b.options })), answerFormat: '{"1": numéro d\'option, "2": …}' }
      break
    }
    case 'hotspot': {
      const zones = seededShuffle(q.zones, q.id)
      keyMap[q.id] = Object.fromEntries(zones.map((z, i) => [String(i + 1), z.id]))
      item = { ...common, zones: zones.map((z, i) => ({ n: i + 1, label: z.label })), answerFormat: `[exactement ${q.correct.length} numéro(s) de zone]` }
      break
    }
    case 'enhanced_matching': {
      const tokens = seededShuffle(q.tokens, `${q.id}-t`)
      const targets = seededShuffle(q.targets, `${q.id}-g`)
      keyMap[q.id] = { tokens: Object.fromEntries(tokens.map((t, i) => [L(i), t.id])), targets: Object.fromEntries(targets.map((t, i) => [String(i + 1), t.id])) }
      item = {
        ...common,
        labels: tokens.map((t, i) => ({ letter: L(i), text: t.text })),
        targets: targets.map((t, i) => ({ n: i + 1, label: t.label })),
        answerFormat: '{"A": numéro d\'emplacement, "B": …} (une entrée par étiquette)'
      }
      break
    }
  }
  const g = q.caseId ? 'cases' : q.domain
  ;(groups[g] ??= []).push(item)
}

for (const [g, items] of Object.entries(groups)) {
  const parts = chunk > 0 ? Math.ceil(items.length / chunk) : 1
  for (let k = 0; k < parts; k++) {
    const name = parts > 1 ? `${g}-${k + 1}.json` : `${g}.json`
    const part = chunk > 0 ? items.slice(k * chunk, (k + 1) * chunk) : items
    writeFileSync(resolve(outDir, name), JSON.stringify(part, null, 2), 'utf-8')
    console.log(`${name} : ${part.length} question(s)`)
  }
}
writeFileSync(resolve(contentDir, '.review', 'blind-keymap.json'), JSON.stringify(keyMap, null, 2), 'utf-8')
console.log(`Export dans ${outDir}`)
