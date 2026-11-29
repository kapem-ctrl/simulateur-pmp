import { useState } from 'react'
import type { Tally } from '@shared/api'
import { DOMAINS, DOMAIN_IDS, type DomainId } from '@shared/eco'

/** Paliers de la rampe séquentielle (une seule teinte, du clair au foncé). */
const STEPS = [
  { min: 0, label: '< 50 %' },
  { min: 50, label: '50–64 %' },
  { min: 65, label: '65–74 %' },
  { min: 75, label: '75–84 %' },
  { min: 85, label: '≥ 85 %' }
]
export const MIN_DATA = 3

const stepOf = (pct: number) => STEPS.reduce((acc, s, i) => (pct >= s.min ? i : acc), 0)

/** Carte de chaleur des 26 tâches ECO : réussite à la dernière tentative de chaque question vue. */
export function TaskHeatmap({ byTask, onSelect }: { byTask: Record<string, Tally>; onSelect: (domain: DomainId, task: number) => void }) {
  const [table, setTable] = useState(false)

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="legend" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.label}>
              <span className="swatch box" style={{ background: `var(--seq-${i + 1})` }} />
              {s.label}
            </span>
          ))}
          <span>
            <span className="swatch box" style={{ background: 'var(--surface-2)', outline: '1px dashed var(--border-strong)' }} />
            Moins de {MIN_DATA} questions vues
          </span>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setTable((t) => !t)} aria-pressed={table}>
          {table ? 'Voir la carte' : 'Voir le tableau'}
        </button>
      </div>

      {table ? (
        <table className="data">
          <caption className="sr-only">Réussite par tâche ECO</caption>
          <thead>
            <tr>
              <th scope="col">Tâche</th>
              <th scope="col" className="num">
                Vues
              </th>
              <th scope="col" className="num">
                Réussite
              </th>
            </tr>
          </thead>
          <tbody>
            {DOMAIN_IDS.flatMap((d) =>
              DOMAINS[d].tasks.map((t) => {
                const v = byTask[`${d}-${t.n}`]
                return (
                  <tr key={`${d}-${t.n}`}>
                    <td>
                      {DOMAINS[d].fr} {t.n} — {t.fr}
                    </td>
                    <td className="num">{v?.total ?? 0}</td>
                    <td className="num">{v?.total ? `${Math.round((v.correct / v.total) * 100)} %` : '—'}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      ) : (
        <div className="heatmap">
          {DOMAIN_IDS.map((d) => (
            <div key={d} className="heatmap-row">
              <div className="domain">
                {DOMAINS[d].fr}
                <div className="small muted" style={{ fontWeight: 400 }}>
                  {DOMAINS[d].en}
                </div>
              </div>
              {DOMAINS[d].tasks.map((t) => {
                const v = byTask[`${d}-${t.n}`]
                const pct = v?.total ? Math.round((v.correct / v.total) * 100) : null
                const enough = (v?.total ?? 0) >= MIN_DATA
                const step = pct !== null ? stepOf(pct) + 1 : 0
                const label = `${DOMAINS[d].fr}, tâche ${t.n} : ${t.fr}. ${v?.total ? `${pct} % de réussite sur ${v.total} question${v.total > 1 ? 's' : ''} vue${v.total > 1 ? 's' : ''}` : 'aucune question vue'}. S'entraîner sur cette tâche.`
                return (
                  <button
                    key={t.n}
                    type="button"
                    className={`heat-cell ${enough ? '' : 'nodata'}`}
                    style={enough ? { background: `var(--seq-${step})`, color: `var(--seq-text-${step})` } : undefined}
                    title={label}
                    aria-label={label}
                    onClick={() => onSelect(d, t.n)}
                  >
                    <span className="t">T{t.n}</span>
                    <span className="p">{pct === null ? '—' : `${pct} %`}</span>
                    <span className="t">{v?.total ?? 0} vue{(v?.total ?? 0) > 1 ? 's' : ''}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
