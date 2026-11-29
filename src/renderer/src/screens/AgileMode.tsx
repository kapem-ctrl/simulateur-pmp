import { useCallback, useEffect, useState } from 'react'
import type { Question, Response } from '@shared/schema'
import { useApp } from '../App'
import { api } from '../api'
import { Drill } from '../components/Drill'

const SHEET: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Responsabilités Scrum',
    rows: [
      ['Product Owner', 'Le QUOI et le POURQUOI : objectif de produit, ordre du backlog produit, maximiser la valeur, accepter selon les critères d\'acceptation et la Definition of Done. Ce n\'est pas un testeur QA.'],
      ['Developers', 'Le COMMENT et le COMBIEN : plan du sprint (sprint backlog), estimation, capacité, qualité via la Definition of Done.'],
      ['Scrum Master', 'Le PROCESSUS : fait appliquer Scrum, coache, facilite, aide à lever les obstacles, protège l\'équipe. Leader-serviteur, pas chef.'],
      ['Chef de projet (hybride)', 'Coordonne avec la gouvernance, les contrats, le budget et les parties prenantes externes, sans se substituer au PO ni au SM.']
    ]
  },
  {
    title: 'Événements',
    rows: [
      ['Sprint', 'Conteneur fixe d\'au plus un mois ; l\'objectif de sprint ne change pas en cours de route.'],
      ['Sprint Planning', 'Pourquoi (objectif de sprint), quoi (éléments choisis) et comment (plan) ; les Developers choisissent la quantité.'],
      ['Daily Scrum', '15 minutes, pour et par les Developers : inspecter l\'avancement vers l\'objectif, adapter le plan. Pas un reporting au manager.'],
      ['Sprint Review', 'Inspecter l\'incrément avec les parties prenantes et adapter le backlog produit.'],
      ['Rétrospective', 'Améliorer la façon de travailler de l\'équipe (personnes, interactions, outils, Definition of Done).']
    ]
  },
  {
    title: 'Artefacts et engagements',
    rows: [
      ['Backlog produit → objectif de produit', 'Liste ordonnée par le PO, affinée en continu (refinement).'],
      ['Sprint backlog → objectif de sprint', 'Appartient aux Developers.'],
      ['Incrément → Definition of Done', 'Un élément qui ne respecte pas la DoD n\'est pas « terminé » : il retourne au backlog produit.']
    ]
  },
  {
    title: 'Kanban et métriques',
    rows: [
      ['Limite de WIP', 'Limiter le travail en cours pour fluidifier ; un dépassement signale un goulot.'],
      ['Temps de cycle / délai de traversée', 'Cycle : début du travail → fin. Délai : demande → livraison.'],
      ['Diagramme de flux cumulé (CFD)', 'Une bande qui s\'élargit = file d\'attente qui grossit à cette étape.'],
      ['Vélocité', 'Sert à l\'équipe pour prévoir, jamais à comparer des équipes ni à les évaluer.'],
      ['Burndown / burnup', 'Burnup : sépare l\'avancement (terminé) du périmètre (total) et rend visible la dérive.']
    ]
  },
  {
    title: 'Hybride et à l\'échelle',
    rows: [
      ['Hybride', 'Par exemple, phases et jalons prédictifs (gouvernance, contrats) avec un développement itératif à l\'intérieur.'],
      ['SAFe (bases)', 'Planification par incrément de programme (PI Planning), trains de release (ART), synchronisation de plusieurs équipes.'],
      ['Tailoring', 'Adapter l\'approche au contexte : incertitude des exigences, réglementation, culture, taille de l\'équipe.']
    ]
  }
]

export function AgileMode() {
  const { navigate } = useApp()
  const [count, setCount] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [score, setScore] = useState({ done: 0, ok: 0 })

  useEffect(() => {
    api.practice.count({ agileFocus: true }).then(setCount)
  }, [])

  const fetchNext = useCallback((exclude: string[]) => api.practice.next({ agileFocus: true }, exclude), [])
  const record = useCallback(async (q: Question, r: Response, ok: boolean, ms: number) => {
    await api.practice.record(q.id, r, ok, ms)
  }, [])

  return (
    <main className="page" style={{ maxWidth: running ? 1300 : 980 }}>
      <header className="page-header">
        <h1>Mode Scrum et agile</h1>
        <div className="row">
          {running && (
            <>
              <span aria-live="polite">
                {score.done} répondue{score.done > 1 ? 's' : ''} · {score.done ? Math.round((score.ok / score.done) * 100) : 0} %
              </span>
              <button type="button" className="btn" onClick={() => setRunning(false)}>
                Revoir la fiche
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
            Accueil
          </button>
        </div>
      </header>

      {running ? (
        <Drill
          fetchNext={fetchNext}
          record={record}
          onScore={setScore}
          emptyState={
            <>
              <p>Vous avez fait toutes les questions agiles et hybrides de cette série.</p>
              <button type="button" className="btn btn-primary" onClick={() => setRunning(false)}>
                Retour à la fiche
              </button>
            </>
          }
        />
      ) : (
        <div className="stack">
          <div className="row">
            <p className="muted" style={{ margin: 0 }}>
              Fiche mémo, puis entraînement sur les {count ?? '…'} questions agiles et hybrides (rôles Scrum, Kanban, métriques, backlog) avec
              correction immédiate.
            </p>
            <span className="spacer" />
            <button type="button" className="btn btn-primary" disabled={!count} onClick={() => setRunning(true)}>
              S'entraîner
            </button>
          </div>
          <div className="grid grid-2">
            {SHEET.map((block) => (
              <section key={block.title} className="card">
                <h2>{block.title}</h2>
                <table className="data small">
                  <tbody>
                    {block.rows.map(([k, v]) => (
                      <tr key={k}>
                        <th scope="row" style={{ width: '34%' }}>
                          {k}
                        </th>
                        <td>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
