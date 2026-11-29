import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { checkQuestion, type Issue } from './bankChecks'
import { CaseSchema, QuestionFileSchema, QuestionSchema, type CaseStudy, type Question } from './schema'

export interface LoadedBank {
  questions: Question[]
  cases: CaseStudy[]
  issues: Issue[]
  /** Fichier source de chaque question (pour les messages). */
  sourceOf: Record<string, string>
}

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listJson(p))
    else if (entry.name.endsWith('.json')) out.push(p)
  }
  return out.sort()
}

function zodMessage(e: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return e.issues
    .slice(0, 6)
    .map((i) => `${i.path.map(String).join('.') || '(racine)'} : ${i.message}`)
    .join(' | ')
}

/**
 * Lit et valide toute la banque (content/questions/** et content/cases/*).
 * Les questions invalides sont écartées et signalées dans `issues`.
 */
export function loadBank(contentDir: string, opts: { renderableKinds?: readonly string[] } = {}): LoadedBank {
  const questions: Question[] = []
  const cases: CaseStudy[] = []
  const issues: Issue[] = []
  const sourceOf: Record<string, string> = {}

  const addQuestion = (raw: unknown, file: string, caseId?: string): Question | null => {
    const parsed = QuestionSchema.safeParse(raw)
    const rawId = (raw as { id?: string })?.id
    if (!parsed.success) {
      issues.push({ level: 'error', file, id: rawId, message: `schéma : ${zodMessage(parsed.error)}` })
      return null
    }
    const q = parsed.data
    if (sourceOf[q.id]) {
      issues.push({ level: 'error', file, id: q.id, message: `id en double (déjà dans ${sourceOf[q.id]})` })
      return null
    }
    const qIssues = checkQuestion(q, { caseId, renderableKinds: opts.renderableKinds }).map((i) => ({ ...i, file }))
    issues.push(...qIssues)
    if (qIssues.some((i) => i.level === 'error')) return null
    questions.push(q)
    sourceOf[q.id] = file
    return q
  }

  for (const file of listJson(join(contentDir, 'questions'))) {
    const rel = relative(contentDir, file)
    let json: unknown
    try {
      json = JSON.parse(readFileSync(file, 'utf-8'))
    } catch (e) {
      issues.push({ level: 'error', file: rel, message: `JSON illisible : ${(e as Error).message}` })
      continue
    }
    const parsed = QuestionFileSchema.safeParse(json)
    if (!parsed.success) {
      issues.push({ level: 'error', file: rel, message: `fichier : ${zodMessage(parsed.error)}` })
      continue
    }
    for (const raw of parsed.data.questions) {
      const q = addQuestion(raw, rel)
      if (q && (q.domain !== parsed.data.domain || q.task !== parsed.data.task)) {
        issues.push({ level: 'error', file: rel, id: q.id, message: 'domaine/tâche différents de ceux du fichier' })
      }
    }
  }

  for (const file of listJson(join(contentDir, 'cases'))) {
    const rel = relative(contentDir, file)
    let json: unknown
    try {
      json = JSON.parse(readFileSync(file, 'utf-8'))
    } catch (e) {
      issues.push({ level: 'error', file: rel, message: `JSON illisible : ${(e as Error).message}` })
      continue
    }
    const parsed = CaseSchema.safeParse(json)
    if (!parsed.success) {
      issues.push({ level: 'error', file: rel, message: `cas : ${zodMessage(parsed.error)}` })
      continue
    }
    const { questions: rawQs, ...meta } = parsed.data
    const ids: string[] = []
    for (const raw of rawQs) {
      const q = addQuestion(raw, rel, meta.id)
      if (q) ids.push(q.id)
    }
    if (ids.length < 3) {
      issues.push({ level: 'error', file: rel, id: meta.id, message: `cas avec ${ids.length} question(s) valide(s) (3 minimum) : écarté` })
      // retirer les questions de ce cas
      for (const id of ids) {
        const idx = questions.findIndex((q) => q.id === id)
        if (idx >= 0) questions.splice(idx, 1)
      }
      continue
    }
    cases.push({ ...meta, questionIds: ids })
  }

  return { questions, cases, issues, sourceOf }
}
