import { useEffect, useState } from 'react'
import type { ExamListItem } from '@shared/api'
import { useApp } from '../App'
import { api, formatDate, pct } from '../api'

export function History() {
  const { navigate } = useApp()
  const [items, setItems] = useState<ExamListItem[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.exam.list().then(setItems).catch((e) => setError(String(e)))
  }, [])

  return (
    <main className="page" style={{ maxWidth: 900 }}>
      <header className="page-header">
        <h1>Historique des examens</h1>
        <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
          Accueil
        </button>
      </header>
      {error && <p className="state-error">{error}</p>}
      {!items && !error && <p className="state-loading" role="status">Chargement…</p>}
      {items && items.length === 0 && (
        <div className="card state-empty">
          <p>Aucun examen pour le moment. Lancez un mini-examen depuis l'accueil.</p>
        </div>
      )}
      {items && items.length > 0 && (
        <div className="card">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Format</th>
                <th scope="col">Statut</th>
                <th scope="col" className="num">
                  Score
                </th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>{formatDate(it.finishedAt ?? it.createdAt)}</td>
                  <td>{it.mode === 'full' ? 'Examen complet' : 'Mini-examen'}</td>
                  <td>{it.status === 'finished' ? 'Terminé' : 'En cours'}</td>
                  <td className="num">{it.pct !== undefined ? pct(it.pct) : '—'}</td>
                  <td>
                    {it.status === 'finished' && (
                      <div className="row" style={{ gap: '0.4rem' }}>
                        <button type="button" className="btn btn-sm" onClick={() => navigate({ name: 'report', id: it.id })}>
                          Résultats
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => navigate({ name: 'report', id: it.id, tab: 'correction' })}>
                          Correction
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
