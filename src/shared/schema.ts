import { z } from 'zod'

/* ------------------------------------------------------------------ */
/* Énumérations                                                        */
/* ------------------------------------------------------------------ */

export const DomainSchema = z.enum(['people', 'process', 'business'])
export const ApproachSchema = z.enum(['predictive', 'agile', 'hybrid'])
export type Approach = z.infer<typeof ApproachSchema>

/** Les 8 types de questions de l'ECO 2026 (utilisés pour les quotas et les statistiques). */
export const QuestionTypeSchema = z.enum([
  'case',
  'graphic',
  'single',
  'multiple',
  'matching',
  'enhanced_matching',
  'hotspot',
  'dropdown'
])
export type QuestionType = z.infer<typeof QuestionTypeSchema>

/** Mécanique de réponse. Une question « case » ou « graphic » a aussi l'une de ces mécaniques. */
export const InteractionSchema = z.enum([
  'single',
  'multiple',
  'matching',
  'enhanced_matching',
  'hotspot',
  'dropdown'
])
export type Interaction = z.infer<typeof InteractionSchema>

export const DifficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)])
export type Difficulty = z.infer<typeof DifficultySchema>

export const TAGS = [
  'ia',
  'durabilite',
  'valeur',
  'conformite',
  'securite-it',
  'changement-org',
  'env-externe',
  'ethique',
  'scrum-roles',
  'risk-responses',
  'evm',
  'tailoring',
  'leadership',
  'kanban',
  'safe',
  'contrats',
  'escalade',
  'gouvernance',
  'backlog',
  'estimation',
  'metriques-agiles',
  'transition'
] as const
export const TagSchema = z.enum(TAGS)
export type Tag = z.infer<typeof TagSchema>

/* ------------------------------------------------------------------ */
/* Pièces jointes : tableaux et graphiques                             */
/* ------------------------------------------------------------------ */

const Cell = z.union([z.string(), z.number()])

export const TableExhibitSchema = z.strictObject({
  kind: z.literal('table'),
  title: z.string().min(1),
  columns: z.array(z.string()).min(1),
  rows: z.array(z.array(Cell)).min(1),
  note: z.string().optional()
})

export const DashboardExhibitSchema = z.strictObject({
  kind: z.literal('dashboard'),
  title: z.string().min(1),
  tiles: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        value: z.string().min(1),
        status: z.enum(['ok', 'warn', 'bad']).optional(),
        note: z.string().optional()
      })
    )
    .min(1),
  note: z.string().optional()
})

export const SeriesChartSchema = z.strictObject({
  kind: z.enum(['burndown', 'burnup', 'scurve', 'cfd', 'line', 'bar']),
  title: z.string().min(1),
  xLabel: z.string().min(1),
  yLabel: z.string().min(1),
  x: z.array(Cell).min(2),
  series: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        values: z.array(z.number().nullable()),
        style: z.enum(['solid', 'dashed']).optional()
      })
    )
    .min(1),
  note: z.string().optional()
})

export const PIMatrixSchema = z.strictObject({
  kind: z.literal('pi_matrix'),
  title: z.string().min(1),
  /** Libellés de l'axe vertical, du plus faible au plus fort (index 0 = en bas). */
  probabilities: z.array(z.string()).min(3).max(5),
  /** Libellés de l'axe horizontal, du plus faible au plus fort. */
  impacts: z.array(z.string()).min(3).max(5),
  /** Titres des axes (par défaut « Probabilité » et « Impact ») : permet une grille pouvoir/intérêt. */
  pAxis: z.string().optional(),
  iAxis: z.string().optional(),
  items: z.array(
    z.strictObject({ label: z.string().min(1), p: z.number().int().min(0), i: z.number().int().min(0) })
  ),
  note: z.string().optional()
})

export const GanttSchema = z.strictObject({
  kind: z.literal('gantt'),
  title: z.string().min(1),
  unit: z.string().min(1),
  tasks: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        name: z.string().min(1),
        start: z.number().min(0),
        duration: z.number().min(0),
        deps: z.array(z.string()).optional(),
        progress: z.number().min(0).max(100).optional(),
        milestone: z.boolean().optional(),
        critical: z.boolean().optional()
      })
    )
    .min(1),
  today: z.number().optional(),
  note: z.string().optional()
})

export const KanbanSchema = z.strictObject({
  kind: z.literal('kanban'),
  title: z.string().min(1),
  columns: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        wip: z.number().int().positive().optional(),
        cards: z.array(z.string())
      })
    )
    .min(2),
  note: z.string().optional()
})

export const ExhibitSchema = z.union([
  TableExhibitSchema,
  DashboardExhibitSchema,
  SeriesChartSchema,
  PIMatrixSchema,
  GanttSchema,
  KanbanSchema
])
export type Exhibit = z.infer<typeof ExhibitSchema>

/** Types de pièces jointes rendus au lot 1. Les autres arrivent au lot 3. */
export const LOT1_EXHIBIT_KINDS = ['table', 'dashboard'] as const

/** Pièces jointes dessinées en SVG, seules utilisables pour le pointer-cliquer et l'appariement amélioré. */
export const SVG_CHART_KINDS = ['burndown', 'burnup', 'scurve', 'cfd', 'line', 'bar', 'pi_matrix', 'gantt', 'kanban'] as const
export const ALL_EXHIBIT_KINDS = ['table', 'dashboard', ...SVG_CHART_KINDS] as const

/* ------------------------------------------------------------------ */
/* Questions                                                           */
/* ------------------------------------------------------------------ */

export const OptionIdSchema = z.enum(['a', 'b', 'c', 'd', 'e', 'f'])
export type OptionId = z.infer<typeof OptionIdSchema>

const OptionSchema = z.strictObject({ id: OptionIdSchema, text: z.string().min(2) })

export const QUESTION_ID_RE = /^(PEO|PRO|BUS)-T\d{2}-\d{4}$/
export const CASE_QUESTION_ID_RE = /^CASE-\d{3}-Q\d$/
export const CASE_ID_RE = /^CASE-\d{3}$/

const EnSchema = z
  .strictObject({
    stem: z.string(),
    options: z.record(z.string(), z.string()),
    explanation: z.string(),
    rule: z.string()
  })
  .partial()

const BaseFields = {
  id: z.string().refine((s) => QUESTION_ID_RE.test(s) || CASE_QUESTION_ID_RE.test(s), {
    message: 'id invalide (attendu PEO-T01-0001 ou CASE-001-Q1)'
  }),
  version: z.number().int().min(1),
  domain: DomainSchema,
  task: z.number().int().min(1).max(10),
  enablers: z.array(z.number().int().min(1)).min(1),
  approach: ApproachSchema,
  type: QuestionTypeSchema,
  difficulty: DifficultySchema,
  stem: z.string().min(20),
  explanation: z.string().min(40),
  rule: z.string().min(10),
  tags: z.array(TagSchema).default([]),
  caseId: z.string().regex(CASE_ID_RE).optional(),
  chart: ExhibitSchema.optional(),
  en: EnSchema.optional()
}

export const SingleQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('single'),
  options: z.array(OptionSchema).min(4).max(6),
  correct: OptionIdSchema,
  distractorRationale: z.record(z.string(), z.string().min(10))
})

export const MultipleQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('multiple'),
  options: z.array(OptionSchema).min(5).max(6),
  selectCount: z.union([z.literal(2), z.literal(3)]),
  correct: z.array(OptionIdSchema).min(2).max(3),
  distractorRationale: z.record(z.string(), z.string().min(10))
})

const ItemSchema = z.strictObject({ id: z.string().min(1), text: z.string().min(1) })

export const MatchingQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('matching'),
  /** Éléments à glisser (colonne 1). */
  left: z.array(ItemSchema).min(3).max(6),
  /** Descriptions (colonne 3), chacune avec un emplacement (colonne 2). */
  right: z.array(ItemSchema).min(3).max(6),
  /** id d'élément → id de description. */
  correct: z.record(z.string(), z.string()),
  distractorRationale: z.record(z.string(), z.string()).optional()
})

/**
 * Zone d'un graphique, définie par son contenu plutôt qu'en pixels :
 * - x : plage d'abscisses (indices inclus) d'un graphique en séries ;
 * - cell : case (probabilité, impact) d'une matrice ;
 * - task : barre d'une tâche de Gantt ;
 * - column : colonne d'un tableau Kanban.
 * L'affichage calcule la position exacte (src/shared/chartLayout.ts).
 */
export const ChartRefSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('x'), from: z.number().int().min(0), to: z.number().int().min(0) }),
  z.strictObject({ kind: z.literal('cell'), p: z.number().int().min(0), i: z.number().int().min(0) }),
  z.strictObject({ kind: z.literal('task'), id: z.string().min(1) }),
  z.strictObject({ kind: z.literal('column'), index: z.number().int().min(0) })
])
export type ChartRef = z.infer<typeof ChartRefSchema>

const ZoneSchema = z.strictObject({ id: z.string().min(1), label: z.string().min(1), ref: ChartRefSchema })
export type Zone = z.infer<typeof ZoneSchema>

/** Pointer-cliquer : zones invisibles ; il faut cliquer dans la ou les bonnes zones. */
export const HotspotQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('hotspot'),
  zones: z.array(ZoneSchema).min(3).max(12),
  correct: z.array(z.string()).min(1).max(3),
  distractorRationale: z.record(z.string(), z.string()).optional()
})

/** Appariement amélioré : glisser chaque étiquette sur un emplacement du graphique. */
export const EnhancedMatchingQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('enhanced_matching'),
  targets: z.array(ZoneSchema).min(2).max(8),
  tokens: z.array(ItemSchema).min(2).max(6),
  /** id d'étiquette → id d'emplacement. Chaque étiquette a exactement un emplacement. */
  correct: z.record(z.string(), z.string()),
  distractorRationale: z.record(z.string(), z.string()).optional()
})

export const DropdownQuestionSchema = z.strictObject({
  ...BaseFields,
  interaction: z.literal('dropdown'),
  template: z.string().min(10),
  blanks: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        options: z.array(z.string().min(1)).min(3).max(8),
        correct: z.number().int().min(0)
      })
    )
    .min(1),
  distractorRationale: z.record(z.string(), z.string()).optional()
})

export const QuestionSchema = z.discriminatedUnion('interaction', [
  SingleQuestionSchema,
  MultipleQuestionSchema,
  MatchingQuestionSchema,
  HotspotQuestionSchema,
  EnhancedMatchingQuestionSchema,
  DropdownQuestionSchema
])
export type Question = z.infer<typeof QuestionSchema>
export type SingleQuestion = z.infer<typeof SingleQuestionSchema>
export type MatchingQuestion = z.infer<typeof MatchingQuestionSchema>
export type HotspotQuestion = z.infer<typeof HotspotQuestionSchema>
export type EnhancedMatchingQuestion = z.infer<typeof EnhancedMatchingQuestionSchema>
export type DropdownQuestion = z.infer<typeof DropdownQuestionSchema>
export type MultipleQuestion = z.infer<typeof MultipleQuestionSchema>

export const QuestionFileSchema = z.strictObject({
  domain: DomainSchema,
  task: z.number().int().min(1).max(10),
  questions: z.array(z.unknown())
})

/* ------------------------------------------------------------------ */
/* Études de cas                                                       */
/* ------------------------------------------------------------------ */

export const CaseSchema = z.strictObject({
  id: z.string().regex(CASE_ID_RE),
  version: z.number().int().min(1),
  title: z.string().min(3),
  approach: ApproachSchema,
  /** Paragraphes séparés par une ligne vide. */
  scenario: z.string().min(200),
  exhibits: z.array(ExhibitSchema).default([]),
  questions: z.array(z.unknown()).min(3).max(5)
})
export type CaseStudy = Omit<z.infer<typeof CaseSchema>, 'questions'> & { questionIds: string[] }

/* ------------------------------------------------------------------ */
/* Réponses du candidat                                                */
/* ------------------------------------------------------------------ */

export type Response =
  | { kind: 'single'; choice: string }
  | { kind: 'multiple'; choices: string[] }
  | { kind: 'matching'; pairs: Record<string, string> }
  | { kind: 'hotspot'; zones: string[] }
  | { kind: 'enhanced_matching'; placements: Record<string, string> }
  | { kind: 'dropdown'; values: Record<string, number> }

/** Métadonnées légères d'une question, utilisées pour le tirage. */
export interface QuestionMeta {
  id: string
  domain: 'people' | 'process' | 'business'
  task: number
  approach: Approach
  type: QuestionType
  difficulty: Difficulty
  caseId?: string
}

export function toMeta(q: Question): QuestionMeta {
  return {
    id: q.id,
    domain: q.domain,
    task: q.task,
    approach: q.approach,
    type: q.type,
    difficulty: q.difficulty,
    caseId: q.caseId
  }
}
