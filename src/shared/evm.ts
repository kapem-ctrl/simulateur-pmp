import { makeRng, shuffle, type Rng } from './rng'

/**
 * Séries d'exercices EVM générées aléatoirement, avec corrigé pas à pas.
 * Les valeurs sont en k€ ; les indices sont arrondis à 2 décimales comme à l'examen.
 */

export interface EvmScenario {
  context: string
  BAC: number
  PV: number
  EV: number
  AC: number
  /** Nature de l'écart, qui détermine la bonne formule d'EAC. */
  variance: 'typique' | 'atypique' | 'cout-delai' | 'reestimation'
  /** Estimation ascendante du reste à faire (variante « réestimation »). */
  newETC?: number
}

export type EvmMetric = 'CPI' | 'SPI' | 'CV' | 'SV' | 'EAC' | 'ETC' | 'VAC' | 'TCPI'

export interface NumericExercise {
  kind: 'numeric'
  metric: EvmMetric
  prompt: string
  answer: number
  unit: '' | 'k€'
  /** Tolérance absolue acceptée. */
  tolerance: number
  steps: string[]
  interpretation: string
}

export interface ChoiceExercise {
  kind: 'choice'
  prompt: string
  options: string[]
  correct: number
  steps: string[]
  interpretation: string
}

export type EvmExercise = NumericExercise | ChoiceExercise

const r2 = (x: number) => Math.round(x * 100) / 100
const r0 = (x: number) => Math.round(x)
export const fr = (x: number, d = 2) => x.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 })

const CONTEXTS = [
  'la construction d\'un centre logistique',
  'le déploiement d\'un ERP dans une PME industrielle',
  'la rénovation énergétique d\'un lycée',
  'le développement d\'une application de télémédecine',
  'la migration d\'un datacenter vers le cloud',
  'la mise en conformité d\'une usine agroalimentaire',
  'la construction d\'une station de recharge pour bus électriques',
  'la refonte du site de vente en ligne d\'un distributeur'
]

const VARIANCE_TEXT: Record<EvmScenario['variance'], string> = {
  typique: 'L\'écart de coût vient d\'un taux horaire plus élevé que prévu, qui s\'appliquera jusqu\'à la fin du projet.',
  atypique: 'L\'écart de coût vient d\'un incident ponctuel (une pénalité unique) qui ne se reproduira pas.',
  'cout-delai': 'Le sponsor impose la date de fin : le retard devra être rattrapé et pèsera aussi sur les coûts restants.',
  reestimation: 'Les hypothèses de départ se sont révélées fausses ; l\'équipe a refait une estimation ascendante du travail restant.'
}

export function scenario(rng: Rng): EvmScenario {
  const BAC = (Math.floor(rng() * 18) + 4) * 50 // 200 à 1 050 k€
  const planned = 0.3 + Math.floor(rng() * 9) * 0.05 // 30 % à 70 %
  const PV = r0(BAC * planned)
  const spi = [0.8, 0.85, 0.9, 0.95, 1.05, 1.1][Math.floor(rng() * 6)]
  const cpi = [0.75, 0.8, 0.85, 0.9, 1.05, 1.1, 1.2][Math.floor(rng() * 7)]
  const EV = r0(PV * spi)
  const AC = r0(EV / cpi)
  const variance = (['typique', 'atypique', 'cout-delai', 'reestimation'] as const)[Math.floor(rng() * 4)]
  const remaining = BAC - EV
  const newETC = variance === 'reestimation' ? r0(remaining * (1.15 + Math.floor(rng() * 4) * 0.05)) : undefined
  return { context: CONTEXTS[Math.floor(rng() * CONTEXTS.length)], BAC, PV, EV, AC, variance, newETC }
}

export function metrics(s: EvmScenario) {
  const CPI = r2(s.EV / s.AC)
  const SPI = r2(s.EV / s.PV)
  const CV = s.EV - s.AC
  const SV = s.EV - s.PV
  let EAC: number
  let eacFormula: string
  switch (s.variance) {
    case 'typique':
      EAC = s.BAC / (s.EV / s.AC)
      eacFormula = 'EAC = BAC / CPI (l\'écart va se poursuivre)'
      break
    case 'atypique':
      EAC = s.AC + (s.BAC - s.EV)
      eacFormula = 'EAC = AC + (BAC − EV) (écart ponctuel, le reste se fera au coût prévu)'
      break
    case 'cout-delai':
      EAC = s.AC + (s.BAC - s.EV) / ((s.EV / s.AC) * (s.EV / s.PV))
      eacFormula = 'EAC = AC + (BAC − EV) / (CPI × SPI) (coût et délai pèsent tous deux)'
      break
    case 'reestimation':
      EAC = s.AC + (s.newETC ?? 0)
      eacFormula = 'EAC = AC + ETC ascendant (les estimations initiales ne sont plus valables)'
      break
  }
  EAC = r0(EAC)
  const ETC = EAC - s.AC
  const VAC = s.BAC - EAC
  const TCPI = r2((s.BAC - s.EV) / (s.BAC - s.AC))
  return { CPI, SPI, CV, SV, EAC, eacFormula, ETC, VAC, TCPI }
}

function describe(s: EvmScenario): string {
  return (
    `Projet : ${s.context}. Budget à l'achèvement (BAC) : ${fr(s.BAC)} k€. À date, la valeur planifiée (PV) est de ${fr(s.PV)} k€, ` +
    `la valeur acquise (EV) de ${fr(s.EV)} k€ et le coût réel (AC) de ${fr(s.AC)} k€.`
  )
}

function costWord(cpi: number) {
  return cpi < 1 ? 'en dépassement de coût' : cpi > 1 ? 'sous le budget' : 'dans le budget'
}
function timeWord(spi: number) {
  return spi < 1 ? 'en retard' : spi > 1 ? 'en avance' : 'dans les délais'
}

function numeric(s: EvmScenario, metric: EvmMetric): NumericExercise {
  const m = metrics(s)
  const base = describe(s)
  const steps: string[] = []
  let answer = 0
  let unit: '' | 'k€' = 'k€'
  let tolerance = 1
  let question = ''
  let interpretation = ''
  switch (metric) {
    case 'CPI':
      question = 'Calculez l\'indice de performance des coûts (CPI).'
      steps.push(`CPI = EV / AC = ${fr(s.EV)} / ${fr(s.AC)} = ${fr(m.CPI)}`)
      answer = m.CPI
      unit = ''
      tolerance = 0.011
      interpretation = `Chaque euro dépensé produit ${fr(m.CPI)} € de valeur : le projet est ${costWord(m.CPI)}.`
      break
    case 'SPI':
      question = 'Calculez l\'indice de performance des délais (SPI).'
      steps.push(`SPI = EV / PV = ${fr(s.EV)} / ${fr(s.PV)} = ${fr(m.SPI)}`)
      answer = m.SPI
      unit = ''
      tolerance = 0.011
      interpretation = `Le projet avance à ${fr(m.SPI * 100, 0)} % du rythme prévu : il est ${timeWord(m.SPI)}.`
      break
    case 'CV':
      question = 'Calculez l\'écart de coût (CV), en k€.'
      steps.push(`CV = EV − AC = ${fr(s.EV)} − ${fr(s.AC)} = ${fr(m.CV)} k€`)
      answer = m.CV
      interpretation = m.CV < 0 ? 'CV négatif : dépassement de coût.' : 'CV positif ou nul : pas de dépassement.'
      break
    case 'SV':
      question = 'Calculez l\'écart de délai (SV), en k€.'
      steps.push(`SV = EV − PV = ${fr(s.EV)} − ${fr(s.PV)} = ${fr(m.SV)} k€`)
      answer = m.SV
      interpretation = m.SV < 0 ? 'SV négatif : moins de travail réalisé que prévu, le projet est en retard.' : 'SV positif ou nul : le projet est en avance ou à l\'heure.'
      break
    case 'EAC':
      question = `${VARIANCE_TEXT[s.variance]}${s.newETC ? ` L'estimation ascendante du travail restant (ETC) est de ${fr(s.newETC)} k€.` : ''} Calculez l'estimation à l'achèvement (EAC), en k€.`
      steps.push(`Choix de la formule : ${m.eacFormula}.`)
      if (s.variance === 'typique') steps.push(`CPI = ${fr(s.EV)} / ${fr(s.AC)} ≈ ${fr(s.EV / s.AC, 3)} ; EAC = ${fr(s.BAC)} / ${fr(s.EV / s.AC, 3)} ≈ ${fr(m.EAC)} k€`)
      if (s.variance === 'atypique') steps.push(`EAC = ${fr(s.AC)} + (${fr(s.BAC)} − ${fr(s.EV)}) = ${fr(m.EAC)} k€`)
      if (s.variance === 'cout-delai')
        steps.push(`CPI × SPI ≈ ${fr(s.EV / s.AC, 3)} × ${fr(s.EV / s.PV, 3)} ≈ ${fr((s.EV / s.AC) * (s.EV / s.PV), 3)} ; EAC = ${fr(s.AC)} + ${fr(s.BAC - s.EV)} / ${fr((s.EV / s.AC) * (s.EV / s.PV), 3)} ≈ ${fr(m.EAC)} k€`)
      if (s.variance === 'reestimation') steps.push(`EAC = ${fr(s.AC)} + ${fr(s.newETC ?? 0)} = ${fr(m.EAC)} k€`)
      answer = m.EAC
      tolerance = Math.max(2, m.EAC * 0.01)
      interpretation = `Le projet devrait coûter ${fr(m.EAC)} k€ au total, soit ${m.EAC > s.BAC ? `${fr(m.EAC - s.BAC)} k€ de plus` : `${fr(s.BAC - m.EAC)} k€ de moins`} que le budget.`
      break
    case 'ETC':
      question = `${VARIANCE_TEXT[s.variance]}${s.newETC ? ` L'estimation ascendante du travail restant est de ${fr(s.newETC)} k€.` : ''} Calculez le reste à faire (ETC), en k€.`
      steps.push(`D'abord l'EAC : ${m.eacFormula} → ${fr(m.EAC)} k€.`)
      steps.push(`ETC = EAC − AC = ${fr(m.EAC)} − ${fr(s.AC)} = ${fr(m.ETC)} k€`)
      answer = m.ETC
      tolerance = Math.max(2, m.ETC * 0.01)
      interpretation = `Il reste ${fr(m.ETC)} k€ à dépenser pour terminer.`
      break
    case 'VAC':
      question = `${VARIANCE_TEXT[s.variance]}${s.newETC ? ` L'estimation ascendante du travail restant est de ${fr(s.newETC)} k€.` : ''} Calculez l'écart à l'achèvement (VAC), en k€.`
      steps.push(`EAC : ${m.eacFormula} → ${fr(m.EAC)} k€.`)
      steps.push(`VAC = BAC − EAC = ${fr(s.BAC)} − ${fr(m.EAC)} = ${fr(m.VAC)} k€`)
      answer = m.VAC
      tolerance = Math.max(2, Math.abs(m.EAC) * 0.01)
      interpretation = m.VAC < 0 ? 'VAC négatif : le budget sera dépassé à la fin.' : 'VAC positif : le projet finirait sous le budget.'
      break
    case 'TCPI':
      question = 'Calculez l\'indice de performance nécessaire pour finir dans le budget initial (TCPI sur BAC).'
      steps.push(`TCPI = (BAC − EV) / (BAC − AC) = (${fr(s.BAC)} − ${fr(s.EV)}) / (${fr(s.BAC)} − ${fr(s.AC)}) = ${fr(m.TCPI)}`)
      answer = m.TCPI
      unit = ''
      tolerance = 0.011
      interpretation =
        m.TCPI > 1.1
          ? `Il faudrait produire ${fr(m.TCPI)} € de valeur par euro restant : très difficile, le budget devra probablement être révisé via la gouvernance.`
          : m.TCPI > 1
            ? `Il faut faire un peu mieux que prévu (${fr(m.TCPI)}) sur le reste du projet.`
            : `Le reste du projet peut être réalisé avec une efficacité de ${fr(m.TCPI)} : le budget est tenable.`
      break
  }
  return { kind: 'numeric', metric, prompt: `${base} ${question}`, answer, unit, tolerance, steps, interpretation }
}

/** Question d'interprétation : que signifient les indices et que fait le PM ? */
function interpret(s: EvmScenario, rng: Rng): ChoiceExercise {
  const m = metrics(s)
  const statements = [
    'Le projet est en dépassement de coût et en retard.',
    'Le projet est en dépassement de coût mais en avance.',
    'Le projet est sous le budget mais en retard.',
    'Le projet est sous le budget et en avance.'
  ]
  const idx = (m.CPI < 1 ? 0 : 2) + (m.SPI < 1 ? 0 : 1)
  const order = shuffle([0, 1, 2, 3], rng)
  return {
    kind: 'choice',
    prompt: `Votre tableau de bord indique un CPI de ${fr(m.CPI)} et un SPI de ${fr(m.SPI)}. Que pouvez-vous conclure ?`,
    options: order.map((i) => statements[i]),
    correct: order.indexOf(idx),
    steps: [`CPI ${m.CPI < 1 ? '< 1 : chaque euro produit moins d\'un euro de valeur' : '> 1 : chaque euro produit plus d\'un euro de valeur'}.`, `SPI ${m.SPI < 1 ? '< 1 : moins de travail réalisé que prévu' : '> 1 : plus de travail réalisé que prévu'}.`],
    interpretation: 'Moyen mnémotechnique : au-dessus de 1, c\'est favorable ; en dessous de 1, c\'est défavorable, pour le CPI comme pour le SPI.'
  }
}

function action(s: EvmScenario, rng: Rng): ChoiceExercise {
  const m = metrics(s)
  const bad = m.CPI < 1
  const options = bad
    ? [
        'Analyser avec l\'équipe la cause racine du surcoût, puis proposer des actions correctives et informer les parties prenantes selon le plan de communication.',
        'Demander immédiatement au sponsor un budget supplémentaire équivalent à l\'écart constaté.',
        'Réduire le périmètre restant sans passer par le contrôle des changements pour revenir au budget.',
        'Attendre le prochain rapport mensuel pour vérifier que la tendance se confirme.'
      ]
    : [
        'Vérifier que la valeur acquise est mesurée correctement et que la qualité n\'a pas été sacrifiée, puis poursuivre le suivi.',
        'Restituer immédiatement l\'économie au portefeuille sans analyse.',
        'Ajouter des fonctionnalités pour consommer la réserve inutilisée.',
        'Annoncer au sponsor que le projet finira forcément sous le budget.'
      ]
  const order = shuffle([0, 1, 2, 3], rng)
  return {
    kind: 'choice',
    prompt: `${describe(s)} CPI = ${fr(m.CPI)}. Que doit faire le chef de projet en PREMIER ?`,
    options: order.map((i) => options[i]),
    correct: order.indexOf(0),
    steps: [`CPI = ${fr(s.EV)} / ${fr(s.AC)} = ${fr(m.CPI)} : le projet est ${costWord(m.CPI)}.`],
    interpretation: bad
      ? 'Mindset PMI : comprendre la cause racine avant d\'agir ; pas d\'escalade prématurée ni de changement hors processus.'
      : 'Un CPI favorable se vérifie aussi : mesure de la valeur acquise exacte et qualité préservée, avant d\'en tirer des conclusions.'
  }
}

const METRICS: EvmMetric[] = ['CPI', 'SPI', 'CV', 'SV', 'EAC', 'ETC', 'VAC', 'TCPI']

/** Série de n exercices variés (calculs, choix de la formule d'EAC, interprétation, action du PM). */
export function evmSeries(seed: number, n = 10): EvmExercise[] {
  const rng = makeRng(seed)
  const out: EvmExercise[] = []
  for (let i = 0; i < n; i++) {
    const s = scenario(rng)
    const k = i % 5
    if (k === 3) out.push(interpret(s, rng))
    else if (k === 4) out.push(action(s, rng))
    else out.push(numeric(s, METRICS[Math.floor(rng() * METRICS.length)]))
  }
  return out
}

/** Lecture d'une saisie (virgule ou point, espaces ignorés). */
export function parseNumber(input: string): number | null {
  const t = input.replace(/\s|k€|€/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  return Number(t)
}

export function checkNumeric(ex: NumericExercise, input: string): boolean {
  const v = parseNumber(input)
  return v !== null && Math.abs(v - ex.answer) <= ex.tolerance
}
