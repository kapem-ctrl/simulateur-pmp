/**
 * npx tsx scripts/length-ranks.ts <fichier relatif à content> …
 * Affiche, pour chaque QCM à réponse unique, le rang de longueur de la bonne réponse
 * (0 = la plus longue, 3 = la plus courte) et la longueur de chaque option.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

for (const rel of process.argv.slice(2)) {
  const data = JSON.parse(readFileSync(resolve(__dirname, '..', 'content', rel), 'utf-8'))
  for (const q of data.questions) {
    if (q.interaction !== 'single') continue
    const sorted = [...q.options].sort((a: { text: string }, b: { text: string }) => b.text.length - a.text.length)
    const rank = sorted.findIndex((o: { id: string }) => o.id === q.correct)
    const lens = q.options.map((o: { id: string; text: string }) => `${o.id}=${o.text.length}`).join(' ')
    console.log(`${q.id}  rang ${rank}  (bonne : ${q.correct} ; ${lens})`)
  }
}
