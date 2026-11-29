import ecoJson from '../../content/eco.json'

export type DomainId = 'people' | 'process' | 'business'
export const DOMAIN_IDS: DomainId[] = ['people', 'process', 'business']

export interface EcoTask {
  n: number
  fr: string
  en: string
  enablers: string[]
}

export interface EcoDomain {
  id: DomainId
  code: 'PEO' | 'PRO' | 'BUS'
  fr: string
  en: string
  weight: number
  tasks: EcoTask[]
}

export const ECO = ecoJson as unknown as {
  source: string
  exam: {
    totalQuestions: number
    scoredQuestions: number
    pretestQuestions: number
    durationMinutes: number
    breaks: number
    breakMinutes: number
    predictiveShare: number
  }
  domains: EcoDomain[]
}

export const DOMAINS: Record<DomainId, EcoDomain> = Object.fromEntries(
  ECO.domains.map((d) => [d.id, d])
) as Record<DomainId, EcoDomain>

export const DOMAIN_CODE: Record<DomainId, EcoDomain['code']> = {
  people: 'PEO',
  process: 'PRO',
  business: 'BUS'
}

export function taskCount(domain: DomainId): number {
  return DOMAINS[domain].tasks.length
}

export function getTask(domain: DomainId, n: number): EcoTask | undefined {
  return DOMAINS[domain].tasks.find((t) => t.n === n)
}

/** Clé stable d'une tâche, ex. "process-5". */
export function taskKey(domain: DomainId, n: number): string {
  return `${domain}-${n}`
}

export function allTaskKeys(): string[] {
  return ECO.domains.flatMap((d) => d.tasks.map((t) => taskKey(d.id, t.n)))
}

/** Libellé lisible, ex. "Environnement commercial, tâche 5 : Planifier et gérer les risques". */
export function taskLabel(domain: DomainId, n: number): string {
  const d = DOMAINS[domain]
  const t = getTask(domain, n)
  return `${d.fr} (${d.en}), tâche ${n} : ${t ? t.fr : '?'}`
}
