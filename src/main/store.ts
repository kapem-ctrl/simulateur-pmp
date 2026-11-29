import { createHash, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BankSummary,
  type CreateExamResult,
  type DashboardData,
  type ExamListItem,
  type ExamRecord,
  type ImportPreview,
  type PracticeFilter,
  type QuestionFlag,
  type ReviewSummary
} from '../shared/api'
import { blueprintFor, FULL_EXAM, MINI_EXAM, type ExamMode } from '../shared/blueprint'
import { loadBank } from '../shared/bankLoader'
import { drawExam, type CaseMeta } from '../shared/draw'
import { DOMAIN_IDS } from '../shared/eco'
import { createExamState, type ExamItem, type ExamState } from '../shared/examEngine'
import { makeRng, randomSeed, shuffle } from '../shared/rng'
import { type CaseStudy, type Question, type QuestionMeta, type Response } from '../shared/schema'
import { scoreExam, type ExamHistoryEntry, type ExamScore } from '../shared/scoring'
import { journalMarkdown, type JournalEntry } from '../shared/journal'
import { isDue, LEITNER_INTERVALS_DAYS, MASTERED_BOX, nextCard, type AttemptMode, type LeitnerCard } from '../shared/leitner'
import { localDay, studyStreak } from '../shared/stats'
import { tx } from './db'

const now = () => new Date().toISOString()
const sha1 = (s: string) => createHash('sha1').update(s).digest('hex')

export interface ImportReport {
  imported: number
  updated: number
  deactivated: number
  errors: { file?: string; id?: string; message: string }[]
}

export class Store {
  private questionCache = new Map<string, Question>()
  lastImport: ImportReport = { imported: 0, updated: 0, deactivated: 0, errors: [] }

  constructor(private db: DatabaseSync) {}

  /* -------------------------------------------------------------- */
  /* Import de la banque (content/ → SQLite)                        */
  /* -------------------------------------------------------------- */

  importBank(contentDir: string, renderableKinds: readonly string[]): ImportReport {
    const bank = loadBank(contentDir, { renderableKinds })
    const report: ImportReport = { imported: 0, updated: 0, deactivated: 0, errors: bank.issues.filter((i) => i.level === 'error') }
    const ts = now()
    tx(this.db, () => {
      const existing = new Map(
        (this.db.prepare('SELECT id, hash, version, json FROM questions').all() as { id: string; hash: string; version: number; json: string }[]).map((r) => [r.id, r])
      )
      const insert = this.db.prepare(
        `INSERT INTO questions (id, version, hash, json, domain, task, approach, type, difficulty, case_id, active, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET version = excluded.version, hash = excluded.hash, json = excluded.json, domain = excluded.domain,
           task = excluded.task, approach = excluded.approach, type = excluded.type, difficulty = excluded.difficulty,
           case_id = excluded.case_id, active = 1, updated_at = excluded.updated_at`
      )
      const history = this.db.prepare('INSERT INTO question_history (id, version, hash, json, replaced_at) VALUES (?, ?, ?, ?, ?)')
      const seen = new Set<string>()
      for (const q of bank.questions) {
        const json = JSON.stringify(q)
        const hash = sha1(json)
        seen.add(q.id)
        const prev = existing.get(q.id)
        if (prev && prev.hash === hash) {
          this.db.prepare('UPDATE questions SET active = 1 WHERE id = ? AND active = 0').run(q.id)
          continue
        }
        if (prev) {
          this.db.prepare(`UPDATE question_flags SET status = 'resolved', resolved_at = ? WHERE question_id = ? AND status = 'open'`).run(ts, q.id)
          history.run(prev.id, prev.version, prev.hash, prev.json, ts)
          report.updated++
        } else report.imported++
        insert.run(q.id, q.version, hash, json, q.domain, q.task, q.approach, q.type, q.difficulty, q.caseId ?? null, ts)
      }
      for (const id of existing.keys()) {
        if (!seen.has(id)) {
          const r = this.db.prepare('UPDATE questions SET active = 0 WHERE id = ? AND active = 1').run(id)
          report.deactivated += Number(r.changes)
        }
      }
      this.db.exec('UPDATE cases SET active = 0')
      const upCase = this.db.prepare(
        `INSERT INTO cases (id, version, hash, json, active) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET version = excluded.version, hash = excluded.hash, json = excluded.json, active = 1`
      )
      for (const c of bank.cases) {
        const json = JSON.stringify(c)
        upCase.run(c.id, c.version, sha1(json), json)
      }
    })
    this.questionCache.clear()
    this.lastImport = report
    return report
  }

  /* -------------------------------------------------------------- */
  /* Lecture de la banque                                           */
  /* -------------------------------------------------------------- */

  getQuestions(ids: string[]): Question[] {
    const out: Question[] = []
    const missing = ids.filter((id) => !this.questionCache.has(id))
    if (missing.length) {
      const stmt = this.db.prepare('SELECT json FROM questions WHERE id = ?')
      for (const id of missing) {
        const row = stmt.get(id) as { json: string } | undefined
        if (row) this.questionCache.set(id, JSON.parse(row.json))
      }
    }
    for (const id of ids) {
      const q = this.questionCache.get(id)
      if (q) out.push(q)
    }
    return out
  }

  getCases(ids: string[]): CaseStudy[] {
    const stmt = this.db.prepare('SELECT json FROM cases WHERE id = ?')
    return ids.map((id) => stmt.get(id) as { json: string } | undefined).filter((r): r is { json: string } => !!r).map((r) => JSON.parse(r.json))
  }

  private openFlagIds(): Set<string> {
    return new Set((this.db.prepare(`SELECT DISTINCT question_id AS id FROM question_flags WHERE status = 'open'`).all() as { id: string }[]).map((r) => r.id))
  }

  /** Questions éligibles au tirage d'examen : actives et non signalées. */
  private examPool(): { pool: QuestionMeta[]; cases: CaseMeta[] } {
    const flagged = this.openFlagIds()
    const rows = this.db.prepare('SELECT id, domain, task, approach, type, difficulty, case_id FROM questions WHERE active = 1').all() as {
      id: string
      domain: QuestionMeta['domain']
      task: number
      approach: QuestionMeta['approach']
      type: QuestionMeta['type']
      difficulty: QuestionMeta['difficulty']
      case_id: string | null
    }[]
    const pool = rows
      .filter((r) => !flagged.has(r.id))
      .map((r) => ({ id: r.id, domain: r.domain, task: r.task, approach: r.approach, type: r.type, difficulty: r.difficulty, caseId: r.case_id ?? undefined }))
    const cases = (this.db.prepare('SELECT json FROM cases WHERE active = 1').all() as { json: string }[]).map((r) => {
      const c = JSON.parse(r.json) as CaseStudy
      return { id: c.id, questionIds: c.questionIds }
    })
    return { pool, cases }
  }

  summary(): BankSummary {
    const { pool, cases } = this.examPool()
    const byDomain = Object.fromEntries(DOMAIN_IDS.map((d) => [d, pool.filter((q) => q.domain === d).length])) as BankSummary['byDomain']
    const check = (mode: ExamMode) => {
      const bp = mode === 'full' ? FULL_EXAM : MINI_EXAM
      const r = drawExam({ pool, cases, blueprint: bp, seed: 1 })
      return r.ok ? { ok: true, shortages: [] } : { ok: false, shortages: r.shortages }
    }
    return { total: pool.length, cases: cases.length, byDomain, importErrors: this.lastImport.errors.length, full: check('full'), mini: check('mini') }
  }

  /* -------------------------------------------------------------- */
  /* Examens                                                        */
  /* -------------------------------------------------------------- */

  private recentExamQuestionIds(): Set<string> {
    const rows = this.db.prepare(`SELECT state FROM exam_sessions WHERE status = 'finished' ORDER BY finished_at DESC LIMIT 2`).all() as { state: string }[]
    const ids = new Set<string>()
    rows.forEach((r) => (JSON.parse(r.state) as ExamState).items.forEach((it) => ids.add(it.qid)))
    return ids
  }

  createExam(mode: ExamMode): CreateExamResult {
    const settings = this.getSettings()
    const bp = blueprintFor(mode, { layout: settings.examLayout, casesTarget: settings.casesTarget })
    const { pool, cases } = this.examPool()
    const seed = randomSeed()
    const r = drawExam({ pool, cases, blueprint: bp, recent: this.recentExamQuestionIds(), seed })
    if (!r.ok) return r
    const rng = makeRng(seed ^ 0x5bd1e995)
    const qs = new Map(this.getQuestions(r.items.map((i) => i.qid)).map((q) => [q.id, q]))
    const items: ExamItem[] = r.items.map((it) => {
      const q = qs.get(it.qid)
      return q && 'options' in q ? { ...it, optionOrder: shuffle(q.options.map((o) => o.id), rng) } : it
    })
    const id = randomUUID()
    const state = createExamState(id, bp, items)
    const ts = now()
    tx(this.db, () => {
      this.db.prepare(`UPDATE exam_sessions SET status = 'abandoned', updated_at = ? WHERE status = 'in_progress'`).run(ts)
      this.db
        .prepare('INSERT INTO exam_sessions (id, mode, status, seed, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(id, mode, 'in_progress', seed, JSON.stringify(state), ts, ts)
    })
    return { ok: true, state, warnings: r.warnings }
  }

  activeExam(): ExamState | null {
    const row = this.db.prepare(`SELECT state FROM exam_sessions WHERE status = 'in_progress' ORDER BY updated_at DESC LIMIT 1`).get() as { state: string } | undefined
    return row ? JSON.parse(row.state) : null
  }

  saveExam(state: ExamState): void {
    this.db.prepare(`UPDATE exam_sessions SET state = ?, updated_at = ? WHERE id = ? AND status = 'in_progress'`).run(JSON.stringify(state), now(), state.sessionId)
  }

  abandonExam(id: string): void {
    this.db.prepare(`UPDATE exam_sessions SET status = 'abandoned', updated_at = ? WHERE id = ? AND status = 'in_progress'`).run(now(), id)
  }

  finishExam(state: ExamState): ExamRecord {
    const settings = this.getSettings()
    const questions = new Map(this.getQuestions(state.items.map((i) => i.qid)).map((q) => [q.id, q]))
    const score = scoreExam(state.items, state.states, questions, state.blueprint, settings.bands)
    const ts = state.finishedAt ?? now()
    const mode = state.blueprint.mode
    tx(this.db, () => {
      const row = this.db.prepare('SELECT status FROM exam_sessions WHERE id = ?').get(state.sessionId) as { status: string } | undefined
      if (row?.status !== 'in_progress') return
      const ins = this.db.prepare(
        'INSERT INTO attempts (question_id, session_id, mode, response, correct, time_ms, flagged, pretest, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      score.items.forEach((r) => {
        const st = state.states[r.index]
        ins.run(r.qid, state.sessionId, `exam_${mode}`, st.response ? JSON.stringify(st.response) : null, r.correct ? 1 : 0, Math.round(r.timeMs), st.flagged ? 1 : 0, r.pretest ? 1 : 0, ts)
        this.applyLeitner(r.qid, r.correct, 'exam')
      })
      this.db
        .prepare(`UPDATE exam_sessions SET status = 'finished', state = ?, score = ?, score_pct = ?, finished_at = ?, updated_at = ? WHERE id = ?`)
        .run(JSON.stringify(state), JSON.stringify(score), score.scored.pct, ts, now(), state.sessionId)
      this.addStudy(Math.round(state.elapsedMs / 1000), state.items.length)
    })
    return this.getExam(state.sessionId)!
  }

  getExam(id: string): ExamRecord | null {
    const r = this.db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(id) as
      | { id: string; mode: ExamMode; status: ExamRecord['status']; state: string; score: string | null; created_at: string; finished_at: string | null }
      | undefined
    if (!r) return null
    return {
      id: r.id,
      mode: r.mode,
      status: r.status,
      state: JSON.parse(r.state),
      score: r.score ? JSON.parse(r.score) : undefined,
      createdAt: r.created_at,
      finishedAt: r.finished_at ?? undefined
    }
  }

  listExams(): ExamListItem[] {
    const rows = this.db.prepare(`SELECT id, mode, status, created_at, finished_at, score_pct FROM exam_sessions WHERE status != 'abandoned' ORDER BY created_at DESC`).all() as {
      id: string
      mode: ExamMode
      status: ExamRecord['status']
      created_at: string
      finished_at: string | null
      score_pct: number | null
    }[]
    return rows.map((r) => ({ id: r.id, mode: r.mode, status: r.status, createdAt: r.created_at, finishedAt: r.finished_at ?? undefined, pct: r.score_pct ?? undefined }))
  }

  history(): ExamHistoryEntry[] {
    const rows = this.db.prepare(`SELECT mode, score, finished_at FROM exam_sessions WHERE status = 'finished' AND score IS NOT NULL ORDER BY finished_at`).all() as {
      mode: ExamMode
      score: string
      finished_at: string
    }[]
    return rows.map((r) => {
      const s = JSON.parse(r.score) as ExamScore
      return { mode: r.mode, pct: s.scored.pct, domainBands: DOMAIN_IDS.map((d) => s.byDomain[d].band), finishedAt: r.finished_at }
    })
  }

  /* -------------------------------------------------------------- */
  /* Entraînement ciblé                                             */
  /* -------------------------------------------------------------- */

  private practiceWhere(f: PracticeFilter): { sql: string; params: (string | number)[] } {
    const where = ['q.active = 1']
    const params: (string | number)[] = []
    if (f.domain) where.push('q.domain = ?') && params.push(f.domain)
    if (f.task) where.push('q.task = ?') && params.push(f.task)
    if (f.approach) where.push('q.approach = ?') && params.push(f.approach)
    if (f.type) where.push('q.type = ?') && params.push(f.type)
    if (f.difficulty) where.push('q.difficulty = ?') && params.push(f.difficulty)
    if (f.agileFocus)
      where.push(
        `(q.approach IN ('agile', 'hybrid') OR ${['scrum-roles', 'kanban', 'metriques-agiles', 'backlog', 'safe'].map((t) => `q.json LIKE '%"${t}"%'`).join(' OR ')})`
      )
    if (f.status === 'unseen') where.push('NOT EXISTS (SELECT 1 FROM attempts a WHERE a.question_id = q.id)')
    if (f.status === 'missed')
      where.push('(SELECT a.correct FROM attempts a WHERE a.question_id = q.id AND a.pretest = 0 ORDER BY a.created_at DESC, a.id DESC LIMIT 1) = 0')
    if (f.status === 'flagged') where.push('EXISTS (SELECT 1 FROM attempts a WHERE a.question_id = q.id AND a.flagged = 1)')
    return { sql: where.join(' AND '), params }
  }

  practiceCount(f: PracticeFilter): number {
    const w = this.practiceWhere(f)
    return Number((this.db.prepare(`SELECT COUNT(*) AS n FROM questions q WHERE ${w.sql}`).get(...w.params) as { n: number }).n)
  }

  practiceNext(f: PracticeFilter, exclude: string[]): Question | null {
    const w = this.practiceWhere(f)
    const ex = exclude.length ? ` AND q.id NOT IN (${exclude.map(() => '?').join(',')})` : ''
    const row = this.db.prepare(`SELECT q.id FROM questions q WHERE ${w.sql}${ex} ORDER BY random() LIMIT 1`).get(...w.params, ...exclude) as { id: string } | undefined
    return row ? (this.getQuestions([row.id])[0] ?? null) : null
  }

  recordPractice(questionId: string, response: Response, correct: boolean, timeMs: number): void {
    this.db
      .prepare('INSERT INTO attempts (question_id, session_id, mode, response, correct, time_ms, flagged, pretest, created_at) VALUES (?, NULL, ?, ?, ?, ?, 0, 0, ?)')
      .run(questionId, 'practice', JSON.stringify(response), correct ? 1 : 0, Math.round(timeMs), now())
    this.applyLeitner(questionId, correct, 'practice')
    this.addStudy(Math.round(timeMs / 1000), 1)
  }

  private addStudy(seconds: number, questions: number) {
    const day = localDay(new Date())
    this.db
      .prepare('INSERT INTO study_days (day, seconds, questions) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET seconds = seconds + excluded.seconds, questions = questions + excluded.questions')
      .run(day, seconds, questions)
  }

  /* -------------------------------------------------------------- */
  /* Signalements                                                   */
  /* -------------------------------------------------------------- */

  addFlag(questionId: string, comment: string): void {
    this.db.prepare('INSERT INTO question_flags (question_id, comment, status, created_at) VALUES (?, ?, ?, ?)').run(questionId, comment.trim(), 'open', now())
  }

  listFlags(): QuestionFlag[] {
    return (this.db.prepare('SELECT id, question_id, comment, status, created_at FROM question_flags ORDER BY created_at DESC').all() as {
      id: number
      question_id: string
      comment: string
      status: QuestionFlag['status']
      created_at: string
    }[]).map((r) => ({ id: Number(r.id), questionId: r.question_id, comment: r.comment, status: r.status, createdAt: r.created_at }))
  }

  /* -------------------------------------------------------------- */
  /* Réglages                                                       */
  /* -------------------------------------------------------------- */

  getSettings(): AppSettings {
    const row = this.db.prepare(`SELECT value FROM settings WHERE key = 'app'`).get() as { value: string } | undefined
    return { ...DEFAULT_SETTINGS, ...(row ? JSON.parse(row.value) : {}) }
  }

  setSettings(patch: Partial<AppSettings>): AppSettings {
    const next = { ...this.getSettings(), ...patch }
    this.db.prepare(`INSERT INTO settings (key, value) VALUES ('app', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(JSON.stringify(next))
    return next
  }

  /* -------------------------------------------------------------- */
  /* Révision des erreurs (Leitner)                                 */
  /* -------------------------------------------------------------- */

  private getCard(questionId: string): LeitnerCard | null {
    const r = this.db.prepare('SELECT question_id, box, streak, due_at FROM leitner WHERE question_id = ?').get(questionId) as
      | { question_id: string; box: number; streak: number; due_at: string }
      | undefined
    return r ? { questionId: r.question_id, box: Number(r.box), streak: Number(r.streak), dueAt: r.due_at } : null
  }

  private applyLeitner(questionId: string, correct: boolean, mode: AttemptMode): LeitnerCard | null {
    const before = this.getCard(questionId)
    const after = nextCard(before, questionId, correct, mode, new Date())
    if (after && after !== before) {
      this.db
        .prepare(
          `INSERT INTO leitner (question_id, box, streak, due_at, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(question_id) DO UPDATE SET box = excluded.box, streak = excluded.streak, due_at = excluded.due_at, updated_at = excluded.updated_at`
        )
        .run(after.questionId, after.box, after.streak, after.dueAt, now())
    }
    return after
  }

  private leitnerCards(): LeitnerCard[] {
    return (
      this.db
        .prepare('SELECT l.question_id, l.box, l.streak, l.due_at FROM leitner l JOIN questions q ON q.id = l.question_id WHERE q.active = 1')
        .all() as { question_id: string; box: number; streak: number; due_at: string }[]
    ).map((r) => ({ questionId: r.question_id, box: Number(r.box), streak: Number(r.streak), dueAt: r.due_at }))
  }

  reviewSummary(): ReviewSummary {
    const nowD = new Date()
    const cards = this.leitnerCards()
    const byBox = LEITNER_INTERVALS_DAYS.map((_, i) => cards.filter((c) => c.box === i + 1).length)
    const pending = cards.filter((c) => c.box < MASTERED_BOX)
    const nextDue = pending
      .filter((c) => !isDue(c, nowD))
      .map((c) => c.dueAt)
      .sort()[0]
    return {
      due: pending.filter((c) => isDue(c, nowD)).length,
      inQueue: pending.length,
      mastered: cards.filter((c) => c.box >= MASTERED_BOX).length,
      byBox,
      nextDueAt: nextDue
    }
  }

  reviewNext(exclude: string[]): Question | null {
    const nowD = new Date()
    const due = this.leitnerCards()
      .filter((c) => isDue(c, nowD) && !exclude.includes(c.questionId))
      .sort((a, b) => a.box - b.box || a.dueAt.localeCompare(b.dueAt))
    return due.length ? (this.getQuestions([due[0].questionId])[0] ?? null) : null
  }

  recordReview(questionId: string, response: Response, correct: boolean, timeMs: number): LeitnerCard | null {
    this.db
      .prepare('INSERT INTO attempts (question_id, session_id, mode, response, correct, time_ms, flagged, pretest, created_at) VALUES (?, NULL, ?, ?, ?, ?, 0, 0, ?)')
      .run(questionId, 'review', JSON.stringify(response), correct ? 1 : 0, Math.round(timeMs), now())
    this.addStudy(Math.round(timeMs / 1000), 1)
    return this.applyLeitner(questionId, correct, 'review')
  }

  /* -------------------------------------------------------------- */
  /* Tableau de bord                                                */
  /* -------------------------------------------------------------- */

  dashboard(): DashboardData {
    const exams = (
      this.db.prepare(`SELECT id, mode, score_pct, finished_at FROM exam_sessions WHERE status = 'finished' ORDER BY finished_at`).all() as {
        id: string
        mode: ExamMode
        score_pct: number
        finished_at: string
      }[]
    ).map((r) => ({ id: r.id, mode: r.mode, pct: Number(r.score_pct), finishedAt: r.finished_at }))

    // Dernière tentative de chaque question : niveau de maîtrise actuel
    const latest = this.db
      .prepare(
        `SELECT q.domain, q.task, q.approach, q.type, a.correct FROM attempts a
         JOIN questions q ON q.id = a.question_id
         WHERE q.active = 1 AND a.id = (SELECT a2.id FROM attempts a2 WHERE a2.question_id = a.question_id ORDER BY a2.created_at DESC, a2.id DESC LIMIT 1)`
      )
      .all() as { domain: string; task: number; approach: string; type: string; correct: number }[]
    const tally = (key: (r: (typeof latest)[number]) => string) => {
      const out: Record<string, { total: number; correct: number }> = {}
      for (const r of latest) {
        const k = key(r)
        out[k] ??= { total: 0, correct: 0 }
        out[k].total++
        if (Number(r.correct)) out[k].correct++
      }
      return out
    }
    const total = Number((this.db.prepare('SELECT COUNT(*) AS n FROM questions WHERE active = 1').get() as { n: number }).n)
    const days = this.db.prepare('SELECT day, seconds FROM study_days ORDER BY day').all() as { day: string; seconds: number }[]
    const attempts = Number((this.db.prepare('SELECT COUNT(*) AS n FROM attempts').get() as { n: number }).n)
    return {
      exams,
      byTask: tally((r) => `${r.domain}-${r.task}`),
      byApproach: tally((r) => r.approach),
      byType: tally((r) => r.type),
      seen: latest.length,
      total,
      attempts,
      streak: studyStreak(
        days.map((d) => d.day),
        new Date()
      ),
      studySeconds: days.reduce((acc, d) => acc + Number(d.seconds), 0),
      studyDays: days.length,
      review: this.reviewSummary()
    }
  }

  /* -------------------------------------------------------------- */
  /* Journal d'erreurs                                              */
  /* -------------------------------------------------------------- */

  /** Dernière erreur de chaque question, de la plus ancienne à la plus récente. */
  journal(sinceDays: number | null): { markdown: string; count: number } {
    const since = sinceDays ? new Date(Date.now() - sinceDays * 86_400_000).toISOString() : '0000'
    const rows = this.db
      .prepare(
        `SELECT a.question_id, a.response, a.created_at FROM attempts a
         WHERE a.correct = 0 AND a.created_at >= ?
           AND a.id = (SELECT a2.id FROM attempts a2 WHERE a2.question_id = a.question_id AND a2.correct = 0 ORDER BY a2.created_at DESC, a2.id DESC LIMIT 1)
         ORDER BY a.created_at, a.id`
      )
      .all(since) as { question_id: string; response: string | null; created_at: string }[]
    const qs = new Map(this.getQuestions(rows.map((r) => r.question_id)).map((q) => [q.id, q]))
    const entries: JournalEntry[] = rows
      .filter((r) => qs.has(r.question_id))
      .map((r) => ({ question: qs.get(r.question_id)!, response: r.response ? JSON.parse(r.response) : null, date: r.created_at }))
    return { markdown: journalMarkdown(entries), count: entries.length }
  }

  /* -------------------------------------------------------------- */
  /* Export et import des données personnelles                      */
  /* -------------------------------------------------------------- */

  static readonly USER_TABLES = ['exam_sessions', 'attempts', 'question_flags', 'leitner', 'settings', 'study_days'] as const

  exportData(appVersion: string): string {
    const tables = Object.fromEntries(Store.USER_TABLES.map((t) => [t, this.db.prepare(`SELECT * FROM ${t}`).all()]))
    return JSON.stringify({ format: 'simulateur-pmp-export', version: 1, exportedAt: now(), appVersion, tables }, null, 1)
  }

  previewImport(json: string): ImportPreview {
    let data: { format?: string; version?: number; exportedAt?: string; tables?: Record<string, unknown[]> }
    try {
      data = JSON.parse(json)
    } catch {
      return { ok: false, message: "Fichier illisible : ce n'est pas un JSON valide." }
    }
    if (data.format !== 'simulateur-pmp-export' || data.version !== 1 || !data.tables) {
      return { ok: false, message: "Ce fichier n'est pas un export du Simulateur PMP." }
    }
    for (const t of Store.USER_TABLES) {
      if (!Array.isArray(data.tables[t])) return { ok: false, message: `Table « ${t} » absente ou invalide dans l'export.` }
    }
    const exams = (data.tables.exam_sessions as { status?: string }[]).filter((e) => e.status === 'finished').length
    return { ok: true, message: '', exportedAt: data.exportedAt, exams, attempts: data.tables.attempts.length }
  }

  /** Remplace toutes les données personnelles par celles de l'export (la banque de questions n'est pas touchée). */
  importData(json: string): void {
    const preview = this.previewImport(json)
    if (!preview.ok) throw new Error(preview.message)
    const tables = (JSON.parse(json) as { tables: Record<string, Record<string, unknown>[]> }).tables
    tx(this.db, () => {
      for (const t of Store.USER_TABLES) {
        this.db.exec(`DELETE FROM ${t}`)
        const cols = (this.db.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map((c) => c.name)
        for (const row of tables[t]) {
          const keys = Object.keys(row).filter((k) => cols.includes(k))
          if (!keys.length) continue
          this.db
            .prepare(`INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
            .run(...keys.map((k) => row[k] as string | number | null))
        }
      }
    })
  }
}
