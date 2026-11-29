import { useEffect, useMemo, useState } from 'react'
import type { ExamRecord } from '@shared/api'
import { DOMAINS, DOMAIN_IDS, taskKey } from '@shared/eco'
import type { CaseStudy, Question } from '@shared/schema'
import { BAND_LABEL, readiness, READY_PCT, type ExamHistoryEntry, type ScoreLine } from '@shared/scoring'
import { useApp } from '../App'
import { api, formatDate, formatDuration } from '../api'
import { CasePanel } from '../components/CasePanel'
import { Exhibit } from '../components/Exhibit'
import { Explanation } from '../components/Explanation'
import { FlagDialog } from '../components/FlagDialog'
import { OptionList } from '../components/OptionList'

const TYPE_LABEL: Record<string, string> = {
  single: 'QCM réponse unique',
  multiple: 'Réponses multiples',
  case: 'Étude de cas',
  graphic: 'Graphique',
  matching: 'Appariement',
  enhanced_matching: 'Appariement amélioré',
  hotspot: 'Pointer-cliquer',
  dropdown: 'Liste déroulante'
}
const APPROACH_LABEL: Record<string, string> = { predictive: 'Prédictive', agile: 'Agile', hybrid: 'Hybride' }

function Line({ label, line }: { label: string; line: ScoreLine }) {
  return (
    <tr>
      <th scope="row" style={{ fontWeight: 400 }}>
        {label}
      </th>
      <td className="num">
        {line.correct}/{line.total}
      </td>
      <td className="num">{line.total ? `${line.pct} %` : '—'}</td>
      <td style={{ width: '35%' }}>
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${line.pct}%`, background: line.pct >= READY_PCT ? 'var(--ok)' : line.pct >= 60 ? 'var(--accent)' : 'var(--bad)' }} />
        </div>
      </td>
    </tr>
  )
}

export function Report({ id, initialTab }: { id: string; initialTab: 'results' | 'correction' }) {
  const { navigate } = useApp()
  const [rec, setRec] = useState<ExamRecord | null>(null)
  const [history, setHistory] = useState<ExamHistoryEntry[]>([])
  const [questions, setQuestions] = useState<Map<string, Question>>(new Map())
  const [cases, setCases] = useState<Map<string, CaseStudy>>(new Map())
  const [error, setError] = useState('')
  const [tab, setTab] = useState(initialTab)

  useEffect(() => {
    Promise.all([api.exam.get(id), api.exam.history()])
      .then(async ([r, h]) => {
        if (!r) throw new Error('Examen introuvable')
        setRec(r)
        setHistory(h)
        const qs = await api.bank.getQuestions(r.state.items.map((i) => i.qid))
        setQuestions(new Map(qs.map((q) => [q.id, q])))
        const cs = await api.bank.getCases([...new Set(r.state.items.map((i) => i.caseId).filter((x): x is string => !!x))])
        setCases(new Map(cs.map((c) => [c.id, c])))
      })
      .catch((e) => setError(String(e)))
  }, [id])

  if (error) return <p className="state-error">{error}</p>
  if (!rec || !rec.score) return <p className="state-loading">Chargement des résultats…</p>
  const s = rec.score
  const ready = readiness(history)

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>
            {rec.state.blueprint.label} — {formatDate(rec.finishedAt)}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Durée utilisée {formatDuration(rec.state.elapsedMs)} sur {rec.state.blueprint.durationMinutes} min
            {rec.state.finishReason === 'timeout' && ' · temps écoulé'}
          </p>
        </div>
        <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
          Accueil
        </button>
      </header>

      <div className="row" role="tablist" aria-label="Vue" style={{ marginBottom: '1.25rem' }}>
        <button type="button" role="tab" aria-selected={tab === 'results'} className="btn" aria-pressed={tab === 'results'} onClick={() => setTab('results')}>
          Résultats
        </button>
        <button type="button" role="tab" aria-selected={tab === 'correction'} className="btn" aria-pressed={tab === 'correction'} onClick={() => setTab('correction')}>
          Correction détaillée
        </button>
      </div>

      {tab === 'results' ? (
        <div className="stack">
          <section className="card">
            <div className="row" style={{ alignItems: 'flex-end', gap: '2rem' }}>
              <div>
                <div className="muted small">Score global (questions notées)</div>
                <div className="big-score">{s.scored.pct} %</div>
                <div className="muted small">
                  {s.scored.correct} bonnes réponses sur {s.scored.total} · {s.unanswered} sans réponse
                </div>
              </div>
              <div className={`banner ${s.scored.pct >= READY_PCT ? 'banner-ok' : 'banner-warn'}`} style={{ flex: 1 }}>
                Objectif : {READY_PCT} %. {s.scored.pct >= READY_PCT ? 'Atteint sur cet examen.' : `Il manque ${Math.round((READY_PCT - s.scored.pct) * 10) / 10} points.`}
                <br />
                <strong>{ready.ready ? "Prêt pour l'examen" : 'Pas encore prêt'}</strong> : {ready.reason}
              </div>
            </div>
          </section>

          <section className="card">
            <h2>Performance par domaine</h2>
            <p className="estimate">
              Bandes inspirées du rapport officiel. Seuils internes (estimation, PMI ne les publie pas) : Above Target ≥ {s.bands.above} %, Target ≥ {s.bands.target} %,
              Below Target ≥ {s.bands.below} %.
            </p>
            <div className="grid grid-3">
              {DOMAIN_IDS.map((d) => (
                <div key={d} className="card" style={{ boxShadow: 'none' }}>
                  <h3>
                    {DOMAINS[d].fr} ({DOMAINS[d].en})
                  </h3>
                  <span className={`band band-${s.byDomain[d].band}`}>{BAND_LABEL[s.byDomain[d].band]}</span>
                  <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                    {s.byDomain[d].pct} % ({s.byDomain[d].correct}/{s.byDomain[d].total})
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>Par tâche de l'ECO</h2>
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Tâche</th>
                  <th scope="col" className="num">
                    Bonnes
                  </th>
                  <th scope="col" className="num">
                    %
                  </th>
                  <th scope="col">
                    <span className="sr-only">Barre</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {DOMAIN_IDS.flatMap((d) =>
                  DOMAINS[d].tasks
                    .filter((t) => s.byTask[taskKey(d, t.n)])
                    .map((t) => <Line key={taskKey(d, t.n)} label={`${DOMAINS[d].en} ${t.n} — ${t.fr}`} line={s.byTask[taskKey(d, t.n)]} />)
                )}
              </tbody>
            </table>
          </section>

          <div className="grid grid-2">
            <section className="card">
              <h2>Par approche</h2>
              <table className="data">
                <tbody>
                  {Object.entries(s.byApproach).map(([k, l]) => (
                    <Line key={k} label={APPROACH_LABEL[k]} line={l} />
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card">
              <h2>Par type de question</h2>
              <table className="data">
                <tbody>
                  {Object.entries(s.byType).map(([k, l]) => (
                    <Line key={k} label={TYPE_LABEL[k] ?? k} line={l} />
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card">
              <h2>Par difficulté</h2>
              <table className="data">
                <tbody>
                  {Object.entries(s.byDifficulty)
                    .sort()
                    .map(([k, l]) => (
                      <Line key={k} label={['', 'Facile', 'Moyenne', 'Difficile'][Number(k)]} line={l} />
                    ))}
                </tbody>
              </table>
            </section>
            <section className="card">
              <h2>Gestion du temps</h2>
              <p>
                Temps moyen par question : <strong>{formatDuration(s.timing.avgMs)}</strong> (repère : {formatDuration(s.timing.thresholdMs)}).
              </p>
              <p>
                {s.timing.slow.length === 0
                  ? 'Aucune question au-delà du repère.'
                  : `${s.timing.slow.length} question${s.timing.slow.length > 1 ? 's' : ''} au-delà du repère : ${s.timing.slow
                      .slice(0, 15)
                      .map((x) => `n° ${x.index + 1} (${formatDuration(x.ms)})`)
                      .join(', ')}${s.timing.slow.length > 15 ? '…' : ''}`}
              </p>
            </section>
          </div>

          {s.pretest.length > 0 && (
            <section className="card">
              <h2>Questions pretest (non notées)</h2>
              <p className="muted">
                Comme à l'examen officiel, {s.pretest.length} questions n'étaient pas comptées. Elles sont révélées ici :{' '}
                {s.items
                  .filter((i) => i.pretest)
                  .map((i) => `n° ${i.index + 1}${i.correct ? ' ✓' : ' ✗'}`)
                  .join(', ')}
                .
              </p>
            </section>
          )}
        </div>
      ) : (
        <Correction rec={rec} questions={questions} cases={cases} />
      )}
    </main>
  )
}

type CorrFilter = 'all' | 'wrong' | 'flagged' | 'slow'

function Correction({ rec, questions, cases }: { rec: ExamRecord; questions: Map<string, Question>; cases: Map<string, CaseStudy> }) {
  const [filter, setFilter] = useState<CorrFilter>('wrong')
  const [pos, setPos] = useState(0)
  const [flagging, setFlagging] = useState<string | null>(null)
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const s = rec.score!

  const list = useMemo(
    () =>
      s.items.filter((i) => {
        if (filter === 'wrong') return !i.correct
        if (filter === 'flagged') return i.flagged
        if (filter === 'slow') return i.timeMs > s.timing.thresholdMs
        return true
      }),
    [s, filter]
  )
  const cur = list[Math.min(pos, list.length - 1)]
  const item = cur ? rec.state.items[cur.index] : undefined
  const st = cur ? rec.state.states[cur.index] : undefined
  const q = item ? questions.get(item.qid) : undefined
  const c = item?.caseId ? cases.get(item.caseId) : undefined

  return (
    <div className="stack">
      <div className="row" role="radiogroup" aria-label="Filtrer la correction">
        {(
          [
            ['wrong', `Erreurs et sans réponse (${s.items.filter((i) => !i.correct).length})`],
            ['flagged', `Marquées (${s.items.filter((i) => i.flagged).length})`],
            ['slow', `Trop longues (${s.timing.slow.length})`],
            ['all', `Toutes (${s.items.length})`]
          ] as const
        ).map(([f, label]) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            aria-pressed={filter === f}
            className="btn btn-sm"
            onClick={() => {
              setFilter(f)
              setPos(0)
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {!cur || !item || !st ? (
        <p className="state-empty">Aucune question dans ce filtre.</p>
      ) : (
        <>
          <div className="row">
            <button type="button" className="btn" disabled={pos === 0} onClick={() => setPos((p) => p - 1)}>
              ◀ Précédente
            </button>
            <span>
              {pos + 1} / {list.length} — question n° {cur.index + 1}
              {cur.pretest && ' (pretest, non notée)'} · {cur.correct ? <strong style={{ color: 'var(--ok)' }}>juste</strong> : <strong style={{ color: 'var(--bad)' }}>{cur.answered ? 'fausse' : 'sans réponse'}</strong>} ·{' '}
              {formatDuration(cur.timeMs)}
            </span>
            <span className="spacer" />
            <button type="button" className="btn" disabled={pos >= list.length - 1} onClick={() => setPos((p) => p + 1)}>
              Suivante ▶
            </button>
          </div>
          {c && (
            <details className="card">
              <summary>
                <strong>Étude de cas : {c.title}</strong> (afficher le scénario)
              </summary>
              <CasePanel data={c} />
            </details>
          )}
          {!q ? (
            <p className="state-error">Question introuvable.</p>
          ) : (
            <section className="card">
              <div className="stem">{q.stem}</div>
              {q.chart && <Exhibit data={q.chart} />}
              {(q.interaction === 'single' || q.interaction === 'multiple') && (
                <OptionList question={q} order={item.optionOrder ?? q.options.map((o) => o.id)} response={st.response} reveal />
              )}
              <Explanation question={q} order={item.optionOrder} />
              <div className="row" style={{ marginTop: '1rem' }}>
                <span className="spacer" />
                {flagged.has(q.id) ? (
                  <span className="muted">Question signalée, merci.</span>
                ) : (
                  <button type="button" className="btn btn-sm" onClick={() => setFlagging(q.id)}>
                    Signaler cette question
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}
      {flagging && (
        <FlagDialog
          questionId={flagging}
          onClose={(sent) => {
            if (sent) setFlagged((f) => new Set(f).add(flagging))
            setFlagging(null)
          }}
        />
      )}
    </div>
  )
}
