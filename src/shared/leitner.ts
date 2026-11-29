/**
 * Répétition espacée (système de Leitner à 5 boîtes).
 *
 * - Une question ratée (examen, entraînement ou révision) entre ou revient en boîte 1, à revoir tout de suite.
 * - En révision, une bonne réponse la fait monter d'une boîte et l'espace : 1, 2, 4, 8 puis 16 jours.
 * - Après MASTERY_STREAK bonnes réponses d'affilée en révision, elle est acquise et sort de la file.
 * - Une bonne réponse hors révision ne change rien : seule la révision espacée fait progresser.
 */

export const LEITNER_INTERVALS_DAYS = [1, 2, 4, 8, 16] as const
export const MASTERY_STREAK = 3
export const MASTERED_BOX = 6

export interface LeitnerCard {
  questionId: string
  box: number
  streak: number
  dueAt: string
}

const DAY = 86_400_000

export type AttemptMode = 'exam' | 'practice' | 'review'

/** Nouvel état d'une carte après une tentative, ou null si la question n'entre pas dans la file. */
export function nextCard(card: LeitnerCard | null, questionId: string, correct: boolean, mode: AttemptMode, now: Date): LeitnerCard | null {
  if (!correct) {
    return { questionId, box: 1, streak: 0, dueAt: now.toISOString() }
  }
  if (!card || mode !== 'review' || card.box >= MASTERED_BOX) return card
  const streak = card.streak + 1
  if (streak >= MASTERY_STREAK) {
    return { questionId, box: MASTERED_BOX, streak, dueAt: new Date(now.getTime() + 365 * DAY).toISOString() }
  }
  const box = Math.min(card.box + 1, LEITNER_INTERVALS_DAYS.length)
  return { questionId, box, streak, dueAt: new Date(now.getTime() + LEITNER_INTERVALS_DAYS[box - 1] * DAY).toISOString() }
}

export function isDue(card: LeitnerCard, now: Date): boolean {
  return card.box < MASTERED_BOX && card.dueAt <= now.toISOString()
}
