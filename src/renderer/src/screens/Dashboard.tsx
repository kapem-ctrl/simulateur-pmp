import { useEffect, useState } from 'react'
import type { DashboardData, Tally } from '@shared/api'
import { readiness, READY_PCT, type ExamHistoryEntry } from '@shared/scoring'
import { useApp } from '../App'
import { api, formatDate, pct } from '../api'
import { ScoreChart } from '../charts/ScoreChart'
import { TaskHeatmap } from '../charts/TaskHeatmap'

const APPROACH_LABEL: Record<string, string> = { predictive: 'Prédictive', agile: 'Agile', hybrid: 'Hybride' }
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

const hours = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}

function Bars({ data, labels }: { data: Record<string, Tally>; labels: Record<string, string> }) {
  const keys = Object.keys(labels).filter((k) => data[k]?.total)
  if (!keys.length) return <p className="muted">Pas encore de réponse.</p>
  return (
    <table className="data">
      <tbody>
        {keys.map((k) => {
          const v = data[k]
          const rate = Math.round((v.correct / v.total) * 100)
          return (
            <tr key={k}>
              <th scope="row" style={{ fontWeight: 400 }}>
                {labels[k]}
              </th>
              <td className="num">{rate} %</td>
              <td className="num muted small">
                {v.total} vue{v.total > 1 ? 's' : ''}
              </td>
              <td style={{ width: '40%' }}>
                <div className="meter" aria-hidden="true">
                  <span style={{ width: `${rate}%` }} />
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function JournalExport() {
  const [days, setDays] = useState<number | null>(30)
  const [count, setCount] = useState<number | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    setCount(null)
    setMsg('')
    api.journal.markdown(days).then((r) => setCount(r.count))
  }, [days])

  const copy = async () => {
    const r = await api.journal.markdown(days)
    try {
      await navigator.clipboard.writeText(r.markdown)
      setMsg(`${r.count} ligne${r.count > 1 ? 's' : ''} copiée${r.count > 1 ? 's' : ''} dans le presse-papiers.`)
    } catch {
      setMsg('Copie impossible : utilisez « Enregistrer en .md ».')
    }
  }

  return (
    <section className="card stack">
      <h2>Journal d'erreurs</h2>
      <p className="muted">
        Votre dernière erreur sur chaque question, au format de votre journal (#, Date, Domaine/Thème, Question, Mon erreur, Bonne réponse & règle), à
        coller dans votre projet Claude.
      </p>
      <div className="row">
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
          Période
          <select value={days ?? ''} onChange={(e) => setDays(e.target.value ? Number(e.target.value) : null)}>
            <option value="7">7 derniers jours</option>
            <option value="30">30 derniers jours</option>
            <option value="">Tout l'historique</option>
          </select>
        </label>
        <span className="muted" aria-live="polite">
          {count === null ? '…' : `${count} erreur${count > 1 ? 's' : ''}`}
        </span>
        <span className="spacer" />
        <button type="button" className="btn" disabled={!count} onClick={copy}>
          Copier le tableau
        </button>
        <button
          type="button"
          className="btn"
          disabled={!count}
          onClick={async () => {
            const p = await api.journal.save(days)
            if (p) setMsg(`Enregistré dans ${p}`)
          }}
        >
          Enregistrer en .md
        </button>
      </div>
      {msg && (
        <p className="small" role="status" style={{ margin: 0 }}>
          {msg}
        </p>
      )}
    </section>
  )
}

export function Dashboard() {
  const { navigate } = useApp()
  const [data, setData] = useState<DashboardData | null>(null)
  const [history, setHistory] = useState<ExamHistoryEntry[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.stats.dashboard(), api.exam.history()])
      .then(([d, h]) => {
        setData(d)
        setHistory(h)
      })
      .catch((e) => setError(String(e)))
  }, [])

  if (error) return <p className="state-error">Erreur : {error}</p>
  if (!data) return <p className="state-loading" role="status">Chargement du tableau de bord…</p>

  const ready = readiness(history)
  const last = data.exams[data.exams.length - 1]

  return (
    <main className="page">
      <header className="page-header">
        <h1>Tableau de bord</h1>
        <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
          Accueil
        </button>
      </header>

      <div className="stack">
        <div className={`banner ${ready.ready ? 'banner-ok' : ''}`} role="status">
          <strong>{ready.ready ? "✓ Prêt pour l'examen" : 'Pas encore prêt'}</strong> — {ready.reason}
        </div>

        <div className="stat-tiles">
          <div className="stat">
            <div className="label">Dernier examen</div>
            <div className="value">{last ? pct(last.pct) : '—'}</div>
            <div className="sub">{last ? `${last.mode === 'full' ? 'Complet' : 'Mini'}, ${formatDate(last.finishedAt)}` : `Objectif ${READY_PCT} %`}</div>
          </div>
          <div className="stat">
            <div className="label">Questions vues</div>
            <div className="value">
              {data.seen} / {data.total}
            </div>
            <div className="sub">{data.total - data.seen} jamais vues</div>
          </div>
          <div className="stat">
            <div className="label">Série d'étude</div>
            <div className="value">
              {data.streak} jour{data.streak > 1 ? 's' : ''}
            </div>
            <div className="sub">
              {data.studyDays} jour{data.studyDays > 1 ? 's' : ''} d'étude au total
            </div>
          </div>
          <div className="stat">
            <div className="label">Temps d'étude cumulé</div>
            <div className="value">{hours(data.studySeconds)}</div>
            <div className="sub">{data.attempts} réponses enregistrées</div>
          </div>
          <div className="stat">
            <div className="label">Erreurs à réviser</div>
            <div className="value">{data.review.due}</div>
            <div className="sub">
              {data.review.inQueue} en file · {data.review.mastered} acquise{data.review.mastered > 1 ? 's' : ''}
            </div>
          </div>
        </div>

        <section className="card">
          <h2>Scores aux examens blancs</h2>
          <ScoreChart exams={data.exams} />
        </section>

        <section className="card">
          <h2>Réussite par tâche ECO</h2>
          <p className="muted small">
            Dernière tentative de chaque question vue (examens, entraînement et révisions). Cliquez sur une tâche pour vous entraîner dessus.
          </p>
          <TaskHeatmap byTask={data.byTask} onSelect={(domain, task) => navigate({ name: 'practice', filter: { domain, task, status: 'all' } })} />
        </section>

        <div className="grid grid-2">
          <section className="card">
            <h2>Par approche</h2>
            <Bars data={data.byApproach} labels={APPROACH_LABEL} />
          </section>
          <section className="card">
            <h2>Par type de question</h2>
            <Bars data={data.byType} labels={TYPE_LABEL} />
          </section>
        </div>

        <JournalExport />
      </div>
    </main>
  )
}
