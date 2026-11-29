import { useState } from 'react'
import { breakRemainingMs, isAnswered, remainingMs, sectionCount, sectionRange, sectionSummary, type ExamState, type ReviewFilter } from '@shared/examEngine'
import { formatDuration } from '../../api'

/* ------------------------------------------------------------------ */
/* Accueil de l'examen                                                 */
/* ------------------------------------------------------------------ */

export function IntroScreen({ state, onTutorial, onStart, onLeave }: { state: ExamState; onTutorial: () => void; onStart: () => void; onLeave: () => void }) {
  const bp = state.blueprint
  const n = sectionCount(state)
  const caseQuestions = state.items.filter((i) => i.caseId).length
  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <h1>{bp.label}</h1>
      <div className="card stack">
        <ul>
          <li>
            <strong>{state.items.length} questions</strong>
            {bp.pretestCount > 0 && <>, dont {bp.pretestCount} non notées (pretest), placées au hasard et non identifiables</>}.
          </li>
          <li>
            <strong>{bp.durationMinutes} minutes</strong> pour l'ensemble de l'examen. Le chrono s'arrête pendant les pauses et quand l'application est fermée.
          </li>
          <li>
            <strong>
              {n} sections et {n - 1} pause{n > 2 ? 's' : ''} de {bp.breakMinutes} minutes
            </strong>{' '}
            (facultatives). Une fois une section terminée, vous ne pouvez plus revenir sur ses questions.
          </li>
          {caseQuestions > 0 && (
            <li>
              {bp.layout === 'cases-first' ? (
                <>La section 1 regroupe les études de cas ({caseQuestions} questions).</>
              ) : (
                <>{caseQuestions} questions d'études de cas réparties dans les sections.</>
              )}{' '}
              <span className="estimate">Estimation : PMI ne publie ni le nombre de questions de cas, ni la place exacte des pauses.</span>
            </li>
          )}
          <li>Aucune correction ni aucun score avant la fin. Vos réponses sont enregistrées à chaque action.</li>
        </ul>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Commencer l'examen
          </button>
          <button type="button" className="btn" onClick={onTutorial}>
            Tutoriel (facultatif, hors chrono)
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onLeave}>
            Retour à l'accueil
          </button>
        </div>
      </div>
    </main>
  )
}

export function TutorialScreen({ onStart }: { onStart: () => void }) {
  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <h1>Tutoriel</h1>
      <div className="card stack">
        <p>Le temps passé ici n'est pas décompté. Voici les outils disponibles pendant l'examen :</p>
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Outil</th>
              <th scope="col">Souris</th>
              <th scope="col">Clavier</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Répondre</td>
              <td>Cliquer sur l'option</td>
              <td>
                <kbd>A</kbd> à <kbd>E</kbd> ou <kbd>1</kbd> à <kbd>6</kbd>
              </td>
            </tr>
            <tr>
              <td>Marquer pour révision</td>
              <td>Bouton « Marquer »</td>
              <td>
                <kbd>F</kbd>
              </td>
            </tr>
            <tr>
              <td>Barrer une option</td>
              <td>Clic droit sur l'option, ou bouton « abc » barré</td>
              <td>Tab jusqu'au bouton, puis Entrée</td>
            </tr>
            <tr>
              <td>Surligner l'énoncé</td>
              <td>Sélectionner le texte, puis « Surligner »</td>
              <td>
                Sélection, puis <kbd>H</kbd>
              </td>
            </tr>
            <tr>
              <td>Question précédente / suivante</td>
              <td>Boutons en bas de l'écran</td>
              <td>
                <kbd>←</kbd> <kbd>→</kbd>
              </td>
            </tr>
            <tr>
              <td>Écran de révision de la section</td>
              <td>Bouton « Révision »</td>
              <td>
                <kbd>R</kbd>
              </td>
            </tr>
            <tr>
              <td>Calculatrice</td>
              <td>Bouton « Calculatrice »</td>
              <td>Échap pour fermer</td>
            </tr>
          </tbody>
        </table>
        <p>
          Les études de cas s'affichent en deux volets : le scénario et ses pièces jointes à gauche, la question à droite. Les questions à réponses
          multiples indiquent le nombre de réponses attendues ; elles sont notées en tout ou rien.
        </p>
        <button type="button" className="btn btn-primary" onClick={onStart}>
          Commencer l'examen
        </button>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Écran de révision de la section                                     */
/* ------------------------------------------------------------------ */

export function ReviewScreen({
  state,
  onGoto,
  onReview,
  onEnd,
  isIncomplete
}: {
  state: ExamState
  onGoto: (i: number) => void
  onReview: (f: ReviewFilter) => void
  onEnd: () => void
  /** Réponse commencée mais pas terminée (emplacements ou listes vides). */
  isIncomplete?: (index: number) => boolean
}) {
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [start, end] = sectionRange(state)
  const sum = sectionSummary(state)
  const n = sectionCount(state)
  const last = state.section >= n - 1
  const indices = Array.from({ length: end - start }, (_, k) => start + k).filter((i) => {
    const st = state.states[i]
    return filter === 'all' || (filter === 'flagged' && st.flagged) || (filter === 'unanswered' && !isAnswered(st.response))
  })

  return (
    <div className="exam-pane">
      <div className="inner">
        <h1>
          Révision de la section {state.section + 1} sur {n}
        </h1>
        <p>
          {sum.answered} répondue{sum.answered > 1 ? 's' : ''} · <strong>{sum.unanswered} non répondue{sum.unanswered > 1 ? 's' : ''}</strong> ·{' '}
          {sum.flagged} marquée{sum.flagged > 1 ? 's' : ''} · {formatDuration(remainingMs(state))} restantes
        </p>
        <div className="row" role="group" aria-label="Filtrer les questions" style={{ marginBottom: '1rem' }}>
          {(
            [
              ['all', `Toutes (${sum.total})`],
              ['unanswered', `Non répondues (${sum.unanswered})`],
              ['flagged', `Marquées (${sum.flagged})`]
            ] as const
          ).map(([f, label]) => (
            <button key={f} type="button" className="btn btn-sm" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {label}
            </button>
          ))}
        </div>
        {indices.length === 0 ? (
          <p className="state-empty">Aucune question dans ce filtre.</p>
        ) : (
          <ul className="review-grid" aria-label="Questions de la section">
            {indices.map((i) => {
              const st = state.states[i]
              const answered = isAnswered(st.response)
              const incomplete = answered && !!isIncomplete?.(i)
              return (
                <li key={i}>
                  <button
                    type="button"
                    className={`review-cell ${answered ? '' : 'unanswered'}`}
                    onClick={() => onGoto(i)}
                    aria-label={`Question ${i + 1}, ${incomplete ? 'incomplète' : answered ? 'répondue' : 'non répondue'}${st.flagged ? ', marquée' : ''}`}
                  >
                    <span className="n">
                      {i + 1} {st.flagged && <span className="flag-icon" aria-hidden="true">⚑</span>}
                    </span>
                    <span className={`st ${answered && !incomplete ? '' : 'unanswered'}`}>{incomplete ? 'Incomplète' : answered ? 'Répondue' : 'Non répondue'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="row" style={{ marginTop: '1.5rem' }}>
          <button type="button" className="btn" onClick={() => onReview('all')}>
            Revoir toutes
          </button>
          <button type="button" className="btn" onClick={() => onReview('unanswered')} disabled={sum.unanswered === 0}>
            Revoir les non répondues
          </button>
          <button type="button" className="btn" onClick={() => onReview('flagged')} disabled={sum.flagged === 0}>
            Revoir les marquées
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={onEnd}>
            {last ? "Terminer l'examen" : 'Terminer la section'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pause                                                               */
/* ------------------------------------------------------------------ */

export function BreakScreen({ state, onResume }: { state: ExamState; onResume: () => void }) {
  const n = sectionCount(state)
  return (
    <main className="break-screen">
      <div>
        <h1>Pause</h1>
        <p>
          La section {state.section + 1} est terminée et verrouillée. La section {state.section + 2} sur {n} commencera à la reprise.
        </p>
        <div className="break-clock" role="timer" aria-label="Temps de pause restant">
          {formatDuration(breakRemainingMs(state))}
        </div>
        <p className="muted">
          Le chrono de l'examen est arrêté ({formatDuration(remainingMs(state))} restantes). L'examen reprend automatiquement à la fin de la pause.
        </p>
        <button type="button" className="btn btn-primary" onClick={onResume} autoFocus>
          Reprendre l'examen maintenant
        </button>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Enquête facultative                                                 */
/* ------------------------------------------------------------------ */

export function SurveyScreen({ state, onSubmit }: { state: ExamState; onSubmit: (survey?: ExamState['survey']) => void }) {
  const [difficulty, setDifficulty] = useState<number | undefined>()
  const [comment, setComment] = useState('')
  return (
    <main className="page" style={{ maxWidth: 720 }}>
      <h1>{state.finishReason === 'timeout' ? 'Temps écoulé' : 'Examen terminé'}</h1>
      <div className="card stack">
        <p>Enquête facultative, hors chrono. Vos réponses servent seulement à votre suivi.</p>
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend style={{ fontWeight: 600 }}>Difficulté ressentie</legend>
          <div className="row">
            {[1, 2, 3, 4, 5].map((v) => (
              <label key={v} className="row" style={{ gap: '0.3rem' }}>
                <input type="radio" name="difficulty" checked={difficulty === v} onChange={() => setDifficulty(v)} />
                {v}
              </label>
            ))}
            <span className="muted small">1 = très facile, 5 = très difficile</span>
          </div>
        </fieldset>
        <label className="field">
          Commentaire
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => onSubmit(difficulty || comment ? { difficulty, comment: comment || undefined } : undefined)}>
            Voir mes résultats
          </button>
        </div>
      </div>
    </main>
  )
}
