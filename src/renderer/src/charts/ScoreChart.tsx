import { useState } from 'react'
import type { DashboardData } from '@shared/api'
import { READY_PCT } from '@shared/scoring'
import { formatDate, formatDay, pct } from '../api'

type Exam = DashboardData['exams'][number]

const W = 720
const H = 260
const M = { top: 16, right: 64, bottom: 30, left: 40 }
const SERIES = [
  { mode: 'full' as const, label: 'Examen complet', color: 'var(--series-1)' },
  { mode: 'mini' as const, label: 'Mini-examen', color: 'var(--series-2)' }
]

/** Courbe des scores aux examens blancs, avec la ligne d'objectif à 75 %. */
export function ScoreChart({ exams }: { exams: Exam[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)

  if (exams.length === 0) {
    return <p className="state-empty">Aucun examen terminé. La courbe apparaîtra après votre premier examen blanc.</p>
  }

  const iw = W - M.left - M.right
  const ih = H - M.top - M.bottom
  const x = (i: number) => M.left + (exams.length === 1 ? iw / 2 : (i / (exams.length - 1)) * iw)
  const y = (pct: number) => M.top + ih - (pct / 100) * ih
  const present = SERIES.filter((s) => exams.some((e) => e.mode === s.mode))
  const step = exams.length > 1 ? iw / (exams.length - 1) : iw

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="legend" aria-hidden="true">
          {present.map((s) => (
            <span key={s.mode}>
              <span className="swatch" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
          <span>
            <span className="swatch dashed" />
            Objectif {READY_PCT} %
          </span>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setTable((t) => !t)} aria-pressed={table}>
          {table ? 'Voir le graphique' : 'Voir le tableau'}
        </button>
      </div>

      {table ? (
        <table className="data">
          <caption className="sr-only">Scores aux examens blancs</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Format</th>
              <th scope="col" className="num">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {exams.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.finishedAt)}</td>
                <td>{e.mode === 'full' ? 'Examen complet' : 'Mini-examen'}</td>
                <td className="num">{pct(e.pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Scores aux ${exams.length} examens blancs ; objectif ${READY_PCT} %`}>
            {[0, 25, 50, 100].map((v) => (
              <g key={v}>
                <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="var(--grid)" strokeWidth={1} />
                <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            <line x1={M.left} x2={W - M.right} y1={y(READY_PCT)} y2={y(READY_PCT)} stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={W - M.right + 6} y={y(READY_PCT) + 4} textAnchor="start">
              {READY_PCT} %
            </text>

            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} stroke="var(--axis)" strokeWidth={1} />}

            {present.map((s) => {
              const pts = exams.map((e, i) => ({ e, i })).filter((p) => p.e.mode === s.mode)
              const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.e.pct)}`).join(' ')
              const last = pts[pts.length - 1]
              return (
                <g key={s.mode}>
                  {pts.length > 1 && <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
                  <text className="value-label" x={x(last.i) + 10} y={y(last.e.pct) + 4} textAnchor="start">
                    {pct(last.e.pct)}
                  </text>
                </g>
              )
            })}

            {/* Zones de survol plus larges que les marques */}
            {exams.map((e, i) => (
              <rect
                key={`hit-${e.id}`}
                x={x(i) - Math.max(step, 24) / 2}
                y={M.top}
                width={Math.max(step, 24)}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
              />
            ))}

            {exams.map((e, i) => {
              const s = SERIES.find((z) => z.mode === e.mode)!
              return (
                <g
                  key={e.id}
                  className="point"
                  tabIndex={0}
                  role="img"
                  aria-label={`${formatDate(e.finishedAt)}, ${s.label} : ${pct(e.pct)}`}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onMouseEnter={() => setHover(i)}
                >
                  <circle cx={x(i)} cy={y(e.pct)} r={5} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
                </g>
              )
            })}

            <text x={x(0)} y={H - 6} textAnchor={exams.length === 1 ? 'middle' : 'start'}>
              {formatDay(exams[0].finishedAt)}
            </text>
            {exams.length > 1 && (
              <text x={x(exams.length - 1)} y={H - 6} textAnchor="end">
                {formatDay(exams[exams.length - 1].finishedAt)}
              </text>
            )}
          </svg>
          {hover !== null && (
            <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(exams[hover].pct) / H) * 100}%` }} role="presentation">
              <strong>{pct(exams[hover].pct)}</strong> · {exams[hover].mode === 'full' ? 'Examen complet' : 'Mini-examen'}
              <br />
              <span className="muted">{formatDate(exams[hover].finishedAt)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
