import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { examReducer, remainingMs, sectionCount, sectionRange, type ExamAction, type ExamState } from '@shared/examEngine'
import type { CaseStudy, Question } from '@shared/schema'
import { useApp } from '../App'
import { api, formatDuration } from '../api'
import { Calculator } from '../components/Calculator'
import { CasePanel } from '../components/CasePanel'
import { Dialog } from '../components/Dialog'
import { HighlightText, type HighlightHandle } from '../components/HighlightText'
import { AnswerInput } from '../components/AnswerInput'
import { toggleChoice } from '../components/OptionList'
import { BreakScreen, IntroScreen, ReviewScreen, SurveyScreen, TutorialScreen } from './exam/parts'

const SAVE_EVERY_MS = 5_000
const TICK_MS = 500

export function ExamRunner({ initial }: { initial: ExamState }) {
  const { navigate, info, settings, updateSettings } = useApp()
  const [state, dispatchRaw] = useReducer(examReducer, initial)
  const [questions, setQuestions] = useState<Map<string, Question> | null>(null)
  const [cases, setCases] = useState<Map<string, CaseStudy>>(new Map())
  const [loadError, setLoadError] = useState('')
  const [dialog, setDialog] = useState<null | 'endSection' | 'leave'>(null)
  const [calc, setCalc] = useState(false)
  const [showTimer, setShowTimer] = useState(settings.showTimer)
  const [finishError, setFinishError] = useState('')
  const [retry, setRetry] = useState(0)

  const stateRef = useRef(state)
  stateRef.current = state
  const questionsRef = useRef(questions)
  questionsRef.current = questions
  const dialogRef = useRef(dialog)
  dialogRef.current = dialog
  const dirty = useRef(false)
  const lastSave = useRef(Date.now())
  const lastPhase = useRef(state.phase)
  const finishing = useRef(false)
  const stem = useRef<HighlightHandle>(null)

  const dispatch = useCallback((a: ExamAction) => {
    if (a.type !== 'tick') dirty.current = true
    dispatchRaw(a)
  }, [])

  // Chargement des questions et des études de cas de l'examen
  useEffect(() => {
    const ids = initial.items.map((i) => i.qid)
    const caseIds = [...new Set(initial.items.map((i) => i.caseId).filter((x): x is string => !!x))]
    Promise.all([api.bank.getQuestions(ids), api.bank.getCases(caseIds)])
      .then(([qs, cs]) => {
        setQuestions(new Map(qs.map((q) => [q.id, q])))
        setCases(new Map(cs.map((c) => [c.id, c])))
        if (qs.length < ids.length) setLoadError(`${ids.length - qs.length} question(s) introuvable(s) dans la banque.`)
      })
      .catch((e) => setLoadError(String(e)))
  }, [initial])

  // Sauvegarde : à chaque action, à chaque changement de phase, et toutes les 5 s pendant le chrono
  useEffect(() => {
    if (state.phase === 'finished') return
    const phaseChanged = lastPhase.current !== state.phase
    lastPhase.current = state.phase
    if (dirty.current || phaseChanged || Date.now() - lastSave.current > SAVE_EVERY_MS) {
      dirty.current = false
      lastSave.current = Date.now()
      api.exam.save(state).catch(() => undefined)
    }
  }, [state])

  // Fermeture de la fenêtre : sauvegarde synchrone
  useEffect(() => {
    const onUnload = () => {
      if (stateRef.current.phase !== 'finished') api.exam.saveSync(stateRef.current)
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  // Chrono : mesure le temps réellement écoulé (mode accéléré possible pour les tests)
  useEffect(() => {
    const scale = info?.timeScale ?? 1
    let last = performance.now()
    const id = window.setInterval(() => {
      const t = performance.now()
      // Un écart anormal (veille, hibernation) n'est pas décompté
      const delta = Math.min(t - last, 2_000)
      last = t
      const ph = stateRef.current.phase
      if (ph === 'question' || ph === 'review' || ph === 'break') dispatchRaw({ type: 'tick', ms: delta * scale, now: new Date().toISOString() })
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [info?.timeScale])

  // Fin de l'examen : calcul du score et affichage du rapport
  useEffect(() => {
    if (state.phase !== 'finished' || finishing.current) return
    finishing.current = true
    api.exam
      .finish(state)
      .then((rec) => navigate({ name: 'report', id: rec.id }))
      .catch((e) => {
        finishing.current = false
        setFinishError(String(e))
      })
  }, [state, navigate, retry])

  const highlight = useCallback(() => {
    const s = stateRef.current
    const next = stem.current?.captureSelection(s.states[s.index].highlights)
    if (next) dispatch({ type: 'setHighlights', ranges: next })
  }, [dispatch])

  // Raccourcis clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = stateRef.current
      if (dialogRef.current || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.closest('input[type="text"], textarea, select, .calculator')) return
      if (s.phase !== 'question') return
      const k = e.key.toLowerCase()
      const item = s.items[s.index]
      const q = questionsRef.current?.get(item.qid)
      if (q && (q.interaction === 'single' || q.interaction === 'multiple')) {
        const order = item.optionOrder ?? q.options.map((o) => o.id)
        let idx = -1
        if (/^[1-6]$/.test(k)) idx = Number(k) - 1
        else if (/^[a-e]$/.test(k)) idx = k.charCodeAt(0) - 97
        if (idx >= 0 && idx < order.length) {
          e.preventDefault()
          dispatch({ type: 'answer', response: toggleChoice(q, s.states[s.index].response, order[idx]) })
          return
        }
      }
      if (k === 'f') {
        e.preventDefault()
        dispatch({ type: 'toggleFlag' })
      } else if (k === 'arrowright') {
        e.preventDefault()
        dispatch({ type: 'next' })
      } else if (k === 'arrowleft') {
        e.preventDefault()
        dispatch({ type: 'prev' })
      } else if (k === 'r') {
        e.preventDefault()
        dispatch({ type: 'openReview' })
      } else if (k === 'h') {
        e.preventDefault()
        highlight()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch, highlight])

  // Remet le focus en haut de la zone de question à chaque changement de question
  const questionHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (state.phase === 'question') questionHeading.current?.focus({ preventScroll: false })
  }, [state.index, state.phase])

  const now = () => new Date().toISOString()
  const leave = () => {
    api.exam.save(stateRef.current).finally(() => navigate({ name: 'home' }))
  }

  /* ---------------------------- rendu ---------------------------- */

  if (loadError && !questions) return <p className="state-error">Impossible de charger l'examen : {loadError}</p>
  if (!questions) return <p className="state-loading" role="status">Chargement de l'examen…</p>

  if (state.phase === 'intro')
    return <IntroScreen state={state} onTutorial={() => dispatch({ type: 'openTutorial' })} onStart={() => dispatch({ type: 'start', now: now() })} onLeave={leave} />
  if (state.phase === 'tutorial') return <TutorialScreen onStart={() => dispatch({ type: 'start', now: now() })} />
  if (state.phase === 'break') return <BreakScreen state={state} onResume={() => dispatch({ type: 'endBreak' })} />
  if (state.phase === 'survey') return <SurveyScreen state={state} onSubmit={(survey) => dispatch({ type: 'submitSurvey', survey })} />
  if (state.phase === 'finished')
    return finishError ? (
      <div className="state-error">
        <p>Le calcul des résultats a échoué : {finishError}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setFinishError('')
            finishing.current = false
            setRetry((r) => r + 1)
          }}
        >
          Réessayer
        </button>
      </div>
    ) : (
      <p className="state-loading" role="status">Calcul des résultats…</p>
    )

  const n = sectionCount(state)
  const [start, end] = sectionRange(state)
  const item = state.items[state.index]
  const itemState = state.states[state.index]
  const q = questions.get(item.qid)
  const caseData = item.caseId ? cases.get(item.caseId) : undefined
  const remaining = remainingMs(state)
  const lastSection = state.section >= n - 1
  const casePos = (() => {
    if (!item.caseId) return undefined
    const idx = state.items.map((it, i) => (it.caseId === item.caseId ? i : -1)).filter((i) => i >= 0)
    return `question ${idx.indexOf(state.index) + 1} sur ${idx.length}`
  })()
  const atFirst = state.reviewQueue ? state.reviewQueue.indexOf(state.index) <= 0 : state.index <= start
  const atLast = state.reviewQueue ? state.reviewQueue.indexOf(state.index) === state.reviewQueue.length - 1 : state.index >= end - 1

  return (
    <div className="exam">
      <header className="exam-top">
        <span>{state.blueprint.label}</span>
        <span>
          Section {state.section + 1} sur {n}
        </span>
        {state.phase === 'question' && (
          <span aria-live="off">
            Question {state.index + 1} sur {state.items.length}
          </span>
        )}
        <span className={`timer ${remaining < 10 * 60_000 ? 'low' : ''}`}>
          {showTimer ? (
            <span role="timer" aria-label="Temps restant">
              Temps restant {formatDuration(remaining)}
            </span>
          ) : (
            <span>Chrono masqué</span>
          )}
          <button type="button" className="btn btn-sm" onClick={() => setShowTimer((v) => !v)} aria-pressed={!showTimer}>
            {showTimer ? 'Masquer' : 'Afficher'}
          </button>
        </span>
      </header>

      <div className="exam-tools" role="toolbar" aria-label="Outils">
        <button type="button" className="btn btn-sm" onClick={highlight} disabled={state.phase !== 'question'} title="Sélectionnez du texte dans l'énoncé, puis cliquez">
          Surligner <kbd>H</kbd>
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => dispatch({ type: 'setHighlights', ranges: [] })}
          disabled={state.phase !== 'question' || itemState.highlights.length === 0}
        >
          Effacer le surlignage
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setCalc((v) => !v)} aria-pressed={calc}>
          Calculatrice
        </button>
        <span className="muted small" style={{ marginLeft: '0.5rem' }}>
          Taille du texte
        </span>
        <button type="button" className="btn btn-sm" aria-label="Réduire le texte" onClick={() => updateSettings({ fontSize: Math.max(16, settings.fontSize - 1) })}>
          A−
        </button>
        <button type="button" className="btn btn-sm" aria-label="Agrandir le texte" onClick={() => updateSettings({ fontSize: Math.min(26, settings.fontSize + 1) })}>
          A+
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDialog('leave')}>
          Enregistrer et quitter
        </button>
      </div>

      <div className="exam-body">
        {state.phase === 'review' ? (
          <ReviewScreen
            isIncomplete={(i) => {
              const r = state.states[i].response
              const qq = questions.get(state.items[i].qid)
              if (!r || !qq) return false
              if (qq.interaction === 'multiple' && r.kind === 'multiple') return r.choices.length < qq.selectCount
              if (qq.interaction === 'matching' && r.kind === 'matching') return Object.keys(r.pairs).length < qq.left.length
              if (qq.interaction === 'enhanced_matching' && r.kind === 'enhanced_matching') return Object.keys(r.placements).length < qq.tokens.length
              if (qq.interaction === 'dropdown' && r.kind === 'dropdown') return Object.keys(r.values).length < qq.blanks.length
              if (qq.interaction === 'hotspot' && r.kind === 'hotspot') return r.zones.length < qq.correct.length
              return false
            }}
            state={state}
            onGoto={(i) => dispatch({ type: 'goto', index: i })}
            onReview={(f) => dispatch({ type: 'reviewItems', filter: f })}
            onEnd={() => setDialog('endSection')}
          />
        ) : (
          <>
            {caseData && (
              <div className="exam-pane scenario">
                <CasePanel data={caseData} position={casePos} />
              </div>
            )}
            <div className={`exam-pane ${caseData ? 'question' : ''}`}>
              <div className="inner">
                <div className="row" style={{ marginBottom: '0.75rem' }}>
                  <h1 ref={questionHeading} tabIndex={-1} style={{ fontSize: '1.1rem', margin: 0 }}>
                    Question {state.index + 1}
                  </h1>
                  {itemState.flagged && <span className="tag flag-icon">⚑ Marquée pour révision</span>}
                  {state.reviewQueue && (
                    <span className="tag">
                      Révision : {state.reviewQueue.indexOf(state.index) + 1} / {state.reviewQueue.length}
                    </span>
                  )}
                </div>
                {!q ? (
                  <p className="state-error">Question {item.qid} introuvable.</p>
                ) : (
                  <>
                    <HighlightText ref={stem} className="stem" text={q.stem} ranges={itemState.highlights} />
                    <AnswerInput
                      key={q.id}
                      question={q}
                      order={item.optionOrder}
                      response={itemState.response}
                      struck={itemState.struck}
                      onChange={(r) => dispatch({ type: 'answer', response: r })}
                      onToggleStrike={(id) => dispatch({ type: 'toggleStrike', optionId: id })}
                    />
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <footer className="exam-nav">
        <button type="button" className="btn" onClick={() => dispatch({ type: 'prev' })} disabled={state.phase !== 'question' || atFirst}>
          ◀ Précédent
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => dispatch({ type: 'toggleFlag' })}
          aria-pressed={itemState.flagged}
          disabled={state.phase !== 'question'}
        >
          ⚑ Marquer pour révision <kbd>F</kbd>
        </button>
        <span className="spacer" />
        {state.phase === 'question' ? (
          <button type="button" className="btn" onClick={() => dispatch({ type: 'openReview' })}>
            Révision de la section <kbd>R</kbd>
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => dispatch({ type: 'goto', index: start })}>
            Retour aux questions
          </button>
        )}
        {state.phase === 'question' && (
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'next' })}>
            {atLast ? 'Révision ▶' : 'Suivant ▶'}
          </button>
        )}
      </footer>

      {calc && <Calculator onClose={() => setCalc(false)} />}

      {dialog === 'endSection' && (
        <Dialog
          title={lastSection ? "Terminer l'examen ?" : `Terminer la section ${state.section + 1} ?`}
          onClose={() => setDialog(null)}
          actions={
            lastSection ? (
              <>
                <button type="button" className="btn" onClick={() => setDialog(null)} data-autofocus>
                  Annuler
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setDialog(null)
                    dispatch({ type: 'endSection', now: now() })
                  }}
                >
                  Terminer l'examen
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn" onClick={() => setDialog(null)} data-autofocus>
                  Annuler
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setDialog(null)
                    dispatch({ type: 'endSection', now: now() })
                    dispatch({ type: 'endBreak', skipped: true })
                  }}
                >
                  Continuer sans pause
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setDialog(null)
                    dispatch({ type: 'endSection', now: now() })
                  }}
                >
                  Prendre la pause ({state.blueprint.breakMinutes} min)
                </button>
              </>
            )
          }
        >
          {(() => {
            const unanswered = state.states.slice(start, end).filter((s) => !s.response).length
            const flagged = state.states.slice(start, end).filter((s) => s.flagged).length
            return (
              <>
                {(unanswered > 0 || flagged > 0) && (
                  <p className="banner banner-warn">
                    {unanswered} question{unanswered > 1 ? 's' : ''} non répondue{unanswered > 1 ? 's' : ''} et {flagged} marquée{flagged > 1 ? 's' : ''} dans
                    cette section.
                  </p>
                )}
                <p style={{ marginTop: '0.75rem' }}>
                  <strong>
                    {lastSection
                      ? "Vous ne pourrez plus modifier vos réponses. L'examen sera noté."
                      : 'Une fois la section terminée, vous ne pourrez plus revenir sur ses questions, même après la pause.'}
                  </strong>
                </p>
              </>
            )
          })()}
        </Dialog>
      )}

      {dialog === 'leave' && (
        <Dialog
          title="Enregistrer et quitter ?"
          onClose={() => setDialog(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setDialog(null)} data-autofocus>
                Continuer l'examen
              </button>
              <button type="button" className="btn btn-primary" onClick={leave}>
                Enregistrer et quitter
              </button>
            </>
          }
        >
          <p>Votre examen est enregistré. Vous le reprendrez exactement ici depuis l'accueil, avec le chrono arrêté à {formatDuration(remaining)}.</p>
        </Dialog>
      )}
    </div>
  )
}
