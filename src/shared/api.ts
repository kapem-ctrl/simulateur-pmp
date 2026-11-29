import type { ExamMode, Layout } from './blueprint'
import type { DomainId } from './eco'
import type { ExamState } from './examEngine'
import type { Approach, CaseStudy, Question, QuestionType, Response } from './schema'
import type { BandThresholds, ExamHistoryEntry, ExamScore } from './scoring'

export interface BankSummary {
  total: number
  cases: number
  byDomain: Record<DomainId, number>
  importErrors: number
  full: { ok: boolean; shortages: string[] }
  mini: { ok: boolean; shortages: string[] }
}

export type CreateExamResult =
  | { ok: true; state: ExamState; warnings: string[] }
  | { ok: false; reason: string; shortages: string[] }

export interface ExamRecord {
  id: string
  mode: ExamMode
  status: 'in_progress' | 'finished' | 'abandoned'
  state: ExamState
  score?: ExamScore
  createdAt: string
  finishedAt?: string
}

export interface ExamListItem {
  id: string
  mode: ExamMode
  status: ExamRecord['status']
  createdAt: string
  finishedAt?: string
  pct?: number
}

export type PracticeStatus = 'all' | 'unseen' | 'missed' | 'flagged'

export interface PracticeFilter {
  domain?: DomainId
  task?: number
  approach?: Approach
  type?: QuestionType
  difficulty?: 1 | 2 | 3
  status?: PracticeStatus
}

export interface QuestionFlag {
  id: number
  questionId: string
  comment: string
  status: 'open' | 'resolved'
  createdAt: string
}

export type Theme = 'system' | 'light' | 'dark'

export interface AppSettings {
  theme: Theme
  fontSize: number
  examLayout: Layout
  casesTarget: number
  bands: BandThresholds
  showTimer: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  fontSize: 18,
  examLayout: 'cases-first',
  casesTarget: 18,
  bands: { above: 80, target: 70, below: 55 },
  showTimer: true
}

export interface AppInfo {
  version: string
  userData: string
  timeScale: number
  contentDir: string
}

/** API exposée au renderer par le preload (window.pmp). */
export interface PmpApi {
  app: {
    info(): Promise<AppInfo>
  }
  bank: {
    summary(): Promise<BankSummary>
    getQuestions(ids: string[]): Promise<Question[]>
    getCases(ids: string[]): Promise<CaseStudy[]>
  }
  exam: {
    create(mode: ExamMode): Promise<CreateExamResult>
    active(): Promise<ExamState | null>
    save(state: ExamState): Promise<void>
    /** Sauvegarde synchrone, utilisée à la fermeture de la fenêtre. */
    saveSync(state: ExamState): void
    finish(state: ExamState): Promise<ExamRecord>
    abandon(id: string): Promise<void>
    get(id: string): Promise<ExamRecord | null>
    list(): Promise<ExamListItem[]>
    history(): Promise<ExamHistoryEntry[]>
  }
  practice: {
    count(filter: PracticeFilter): Promise<number>
    next(filter: PracticeFilter, exclude: string[]): Promise<Question | null>
    record(questionId: string, response: Response, correct: boolean, timeMs: number): Promise<void>
  }
  flags: {
    add(questionId: string, comment: string): Promise<void>
    list(): Promise<QuestionFlag[]>
    exportJson(): Promise<string | null>
  }
  settings: {
    get(): Promise<AppSettings>
    set(patch: Partial<AppSettings>): Promise<AppSettings>
  }
}
