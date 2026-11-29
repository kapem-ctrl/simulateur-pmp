import type { ExamMode, Layout } from './blueprint'
import type { DomainId } from './eco'
import type { ExamState } from './examEngine'
import type { Approach, CaseStudy, Question, QuestionType, Response } from './schema'
import type { LeitnerCard } from './leitner'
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
  /** Questions agiles et hybrides, ou balisées Scrum, Kanban, métriques agiles, backlog, SAFe. */
  agileFocus?: boolean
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

export interface ReviewSummary {
  /** Questions à revoir maintenant. */
  due: number
  /** Questions dans la file (hors acquises). */
  inQueue: number
  mastered: number
  /** Nombre de questions par boîte 1 à 5. */
  byBox: number[]
  nextDueAt?: string
}

export interface Tally {
  total: number
  correct: number
}

export interface DashboardData {
  exams: { id: string; mode: ExamMode; pct: number; finishedAt: string }[]
  /** Dernière tentative de chaque question vue, par tâche « domaine-n ». */
  byTask: Record<string, Tally>
  byApproach: Record<string, Tally>
  byType: Record<string, Tally>
  seen: number
  total: number
  attempts: number
  streak: number
  studySeconds: number
  studyDays: number
  review: ReviewSummary
}

export interface BackupInfo {
  file: string
  path: string
  date: string
  size: number
}

export interface ImportPreview {
  ok: boolean
  message: string
  exportedAt?: string
  exams?: number
  attempts?: number
  path?: string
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
  review: {
    summary(): Promise<ReviewSummary>
    next(exclude: string[]): Promise<Question | null>
    record(questionId: string, response: Response, correct: boolean, timeMs: number): Promise<LeitnerCard | null>
  }
  stats: {
    dashboard(): Promise<DashboardData>
  }
  journal: {
    /** Journal d'erreurs en Markdown ; sinceDays = null pour tout l'historique. */
    markdown(sinceDays: number | null): Promise<{ markdown: string; count: number }>
    save(sinceDays: number | null): Promise<string | null>
  }
  data: {
    backups(): Promise<BackupInfo[]>
    backupNow(): Promise<BackupInfo>
    openBackupFolder(): Promise<void>
    exportJson(): Promise<string | null>
    /** Choisit un fichier d'export et le vérifie, sans rien modifier. */
    pickImport(): Promise<ImportPreview | null>
    /** Remplace les données par celles du fichier (une sauvegarde est faite avant). */
    applyImport(path: string): Promise<void>
  }
  settings: {
    get(): Promise<AppSettings>
    set(patch: Partial<AppSettings>): Promise<AppSettings>
  }
}
