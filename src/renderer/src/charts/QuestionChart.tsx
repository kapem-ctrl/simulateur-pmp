import { useId, type ReactNode } from 'react'
import { ganttLayout, isSeries, kanbanLayout, piLayout, seriesLayout, viewBoxHeight, VB_W } from '@shared/chartLayout'
import type { Exhibit } from '@shared/schema'

type SvgExhibit = Exclude<Exhibit, { kind: 'table' } | { kind: 'dashboard' }>

const COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)']
const fmt = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

/** Coupe un texte trop long pour une largeur donnée (approximation 6,4 px par caractère à 12 px). */
function fit(text: string, width: number, px = 6.4): string {
  const max = Math.max(3, Math.floor(width / px))
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export function isSvgExhibit(c: Exhibit): c is SvgExhibit {
  return c.kind !== 'table' && c.kind !== 'dashboard'
}

/* ----------------------------- séries ------------------------------ */

function SeriesChart({ c }: { c: Extract<SvgExhibit, { series: unknown }> }) {
  const L = seriesLayout(c)
  const { plot } = L
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * L.yMax)
  const everyX = c.x.length > 10 ? 2 : 1
  return (
    <g>
      {/* légende */}
      <g transform="translate(60, 14)">
        {c.series.map((s, k) => {
          const x = c.series.slice(0, k).reduce((acc, p) => acc + 34 + p.name.length * 6.6, 0)
          return (
            <g key={s.name} transform={`translate(${x}, 0)`}>
              {c.kind === 'cfd' || c.kind === 'bar' ? (
                <rect x={0} y={-6} width={14} height={12} rx={2} fill={COLORS[k % COLORS.length]} />
              ) : (
                <line x1={0} x2={18} y1={0} y2={0} stroke={COLORS[k % COLORS.length]} strokeWidth={3} strokeDasharray={s.style === 'dashed' ? '5 3' : undefined} />
              )}
              <text x={24} y={4}>
                {s.name}
              </text>
            </g>
          )
        })}
      </g>
      {/* grille et axe Y */}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={plot.x} x2={plot.x + plot.w} y1={L.yAt(t)} y2={L.yAt(t)} stroke="var(--grid)" />
          <text x={plot.x - 8} y={L.yAt(t) + 4} textAnchor="end">
            {fmt(t)}
          </text>
        </g>
      ))}
      <text transform={`translate(14, ${plot.y + plot.h / 2}) rotate(-90)`} textAnchor="middle">
        {c.yLabel}
      </text>
      {/* axe X */}
      <line x1={plot.x} x2={plot.x + plot.w} y1={plot.y + plot.h} y2={plot.y + plot.h} stroke="var(--axis)" />
      {c.x.map((label, i) =>
        i % everyX === 0 ? (
          <text key={i} x={L.xAt(i)} y={plot.y + plot.h + 18} textAnchor="middle">
            {fit(String(label), L.step * everyX)}
          </text>
        ) : null
      )}
      <text x={plot.x + plot.w / 2} y={plot.y + plot.h + 40} textAnchor="middle">
        {c.xLabel}
      </text>

      {c.kind === 'cfd' && <CfdAreas c={c} />}
      {c.kind === 'bar' && <Bars c={c} />}
      {c.kind !== 'cfd' &&
        c.kind !== 'bar' &&
        c.series.map((s, k) => {
          const pts = s.values.map((v, i) => (v === null ? null : { x: L.xAt(i), y: L.yAt(v), v })).filter((p): p is { x: number; y: number; v: number } => !!p)
          const d = pts.map((p, j) => `${j ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
          const last = pts[pts.length - 1]
          const color = COLORS[k % COLORS.length]
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={color} strokeWidth={2} strokeDasharray={s.style === 'dashed' ? '6 4' : undefined} strokeLinejoin="round" />
              {s.style !== 'dashed' &&
                pts.map((p, j) => <circle key={j} cx={p.x} cy={p.y} r={3.5} fill={color} stroke="var(--surface)" strokeWidth={1.5} />)}
              {last && c.series.length <= 4 && (
                <text className="t-strong" x={Math.min(last.x + 6, VB_W - 4)} y={last.y - 6} textAnchor={last.x > VB_W - 60 ? 'end' : 'start'} style={{ fontSize: 11 }}>
                  {fmt(last.v)}
                </text>
              )}
            </g>
          )
        })}
    </g>
  )
}

function Bars({ c }: { c: Extract<SvgExhibit, { series: unknown }> }) {
  const L = seriesLayout(c)
  const groupW = L.step * 0.7
  const barW = groupW / c.series.length
  return (
    <g>
      {c.series.map((s, k) =>
        s.values.map((v, i) => {
          if (v === null) return null
          const x = L.xAt(i) - groupW / 2 + k * barW
          const y = L.yAt(v)
          return (
            <g key={`${k}-${i}`}>
              <rect x={x + 1} y={y} width={Math.max(2, barW - 2)} height={L.plot.y + L.plot.h - y} rx={2} fill={COLORS[k % COLORS.length]} />
              {c.series.length === 1 && (
                <text className="t-strong" x={x + barW / 2} y={y - 5} textAnchor="middle" style={{ fontSize: 11 }}>
                  {fmt(v)}
                </text>
              )}
            </g>
          )
        })
      )}
    </g>
  )
}

function CfdAreas({ c }: { c: Extract<SvgExhibit, { series: unknown }> }) {
  const L = seriesLayout(c)
  const n = c.x.length
  const base = new Array(n).fill(0)
  return (
    <g>
      {c.series.map((s, k) => {
        const lower = [...base]
        const upper = lower.map((b, i) => b + (s.values[i] ?? 0))
        upper.forEach((u, i) => (base[i] = u))
        const top = upper.map((u, i) => `${i ? 'L' : 'M'}${L.xAt(i)},${L.yAt(u)}`).join(' ')
        const bottom = lower
          .map((b, i) => [i, b] as const)
          .reverse()
          .map(([i, b]) => `L${L.xAt(i)},${L.yAt(b)}`)
          .join(' ')
        return <path key={s.name} d={`${top} ${bottom} Z`} fill={COLORS[k % COLORS.length]} fillOpacity={0.85} stroke="var(--surface)" strokeWidth={1.5} />
      })}
    </g>
  )
}

/* ------------------------------ matrice ----------------------------- */

function Matrix({ c }: { c: Extract<SvgExhibit, { kind: 'pi_matrix' }> }) {
  const L = piLayout(c)
  const P = c.probabilities.length
  const I = c.impacts.length
  return (
    <g>
      {c.probabilities.map((_, p) =>
        c.impacts.map((__, i) => {
          const r = L.cell(p, i)
          const level = Math.min(5, Math.max(1, Math.round(((p + 1) / P + (i + 1) / I) * 2.5)))
          return <rect key={`${p}-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={`var(--seq-${level})`} fillOpacity={0.45} stroke="var(--surface)" strokeWidth={2} />
        })
      )}
      {c.probabilities.map((label, p) => {
        const r = L.cell(p, 0)
        return (
          <text key={label} x={L.grid.x - 8} y={r.y + r.h / 2 + 4} textAnchor="end">
            {fit(label, 80)}
          </text>
        )
      })}
      {c.impacts.map((label, i) => {
        const r = L.cell(0, i)
        return (
          <text key={label} x={r.x + r.w / 2} y={L.grid.y + L.grid.h + 18} textAnchor="middle">
            {fit(label, L.cw)}
          </text>
        )
      })}
      <text transform={`translate(14, ${L.grid.y + L.grid.h / 2}) rotate(-90)`} textAnchor="middle" className="t-strong">
        {c.pAxis ?? 'Probabilité'}
      </text>
      <text x={L.grid.x + L.grid.w / 2} y={L.vbH - 8} textAnchor="middle" className="t-strong">
        {c.iAxis ?? 'Impact'}
      </text>
      {c.probabilities.map((_, p) =>
        c.impacts.map((__, i) => {
          const items = c.items.filter((it) => it.p === p && it.i === i)
          const r = L.cell(p, i)
          return items.slice(0, 3).map((it, k) => (
            <g key={`${p}-${i}-${k}`}>
              <rect x={r.x + 4} y={r.y + 4 + k * 20} width={r.w - 8} height={17} rx={8} fill="var(--surface)" stroke="var(--border-strong)" />
              <text className="chip-text" x={r.x + r.w / 2} y={r.y + 16 + k * 20} textAnchor="middle">
                {fit(it.label, r.w - 14, 5.9)}
              </text>
              <title>{it.label}</title>
            </g>
          ))
        })
      )}
    </g>
  )
}

/* ------------------------------- Gantt ------------------------------ */

function Gantt({ c, markerId }: { c: Extract<SvgExhibit, { kind: 'gantt' }>; markerId: string }) {
  const L = ganttLayout(c)
  const step = L.maxT > 24 ? Math.ceil(L.maxT / 12) : L.maxT > 12 ? 2 : 1
  const ticks = Array.from({ length: Math.floor(L.maxT / step) + 1 }, (_, k) => k * step)
  const indexOf = (id: string) => c.tasks.findIndex((t) => t.id === id)
  return (
    <g>
      <text x={8} y={18} className="t-strong">
        {c.unit}
      </text>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L.xAt(t)} x2={L.xAt(t)} y1={28} y2={L.vbH - 24} stroke="var(--grid)" />
          <text x={L.xAt(t)} y={22} textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      {c.tasks.map((t, k) => {
        const row = L.row(k)
        const x = L.xAt(t.start)
        const w = Math.max(2, L.xAt(t.start + t.duration) - x)
        const y = row.y + 7
        const h = row.h - 14
        const color = t.critical ? 'var(--series-2)' : 'var(--series-1)'
        return (
          <g key={t.id}>
            <text x={8} y={row.y + row.h / 2 + 4} className={t.critical ? 't-strong' : undefined}>
              {fit(`${t.id} ${t.name}${t.critical ? ' ★' : ''}`, L.labelW - 14)}
            </text>
            {t.milestone ? (
              <path d={`M${x},${y} l${h / 2},${h / 2} l${-h / 2},${h / 2} l${-h / 2},${-h / 2} Z`} fill={color} />
            ) : (
              <>
                <rect x={x} y={y} width={w} height={h} rx={3} fill={color} fillOpacity={0.35} stroke={color} />
                {t.progress !== undefined && <rect x={x} y={y} width={(w * t.progress) / 100} height={h} rx={3} fill={color} />}
                {t.progress !== undefined && (
                  <text x={x + w + 4} y={y + h / 2 + 4} style={{ fontSize: 11 }}>
                    {t.progress} %
                  </text>
                )}
              </>
            )}
            {(t.deps ?? []).map((d) => {
              const j = indexOf(d)
              if (j < 0) return null
              const p = c.tasks[j]
              const px = L.xAt(p.start + p.duration)
              const py = L.row(j).y + L.row(j).h / 2
              return <path key={d} d={`M${px},${py} H${px + 6} V${row.y + row.h / 2} H${x - 2}`} fill="none" stroke="var(--axis)" strokeWidth={1} markerEnd={`url(#${markerId})`} />
            })}
          </g>
        )
      })}
      {c.today !== undefined && (
        <g>
          <line x1={L.xAt(c.today)} x2={L.xAt(c.today)} y1={28} y2={L.vbH - 20} stroke="var(--bad)" strokeWidth={1.5} strokeDasharray="4 3" />
          <text x={L.xAt(c.today)} y={L.vbH - 6} textAnchor="middle" style={{ fill: 'var(--bad)' }}>
            Aujourd'hui
          </text>
        </g>
      )}
      {c.tasks.some((t) => t.critical) && (
        <text x={VB_W - 8} y={18} textAnchor="end">
          ★ chemin critique
        </text>
      )}
    </g>
  )
}

/* ------------------------------ Kanban ------------------------------ */

function Kanban({ c }: { c: Extract<SvgExhibit, { kind: 'kanban' }> }) {
  const L = kanbanLayout(c)
  return (
    <g>
      {c.columns.map((col, k) => {
        const r = L.column(k)
        const over = col.wip !== undefined && col.cards.length > col.wip
        return (
          <g key={col.name}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={6} fill="var(--surface-2)" stroke={over ? 'var(--bad)' : 'var(--border)'} strokeWidth={over ? 2 : 1} />
            <text x={r.x + 8} y={r.y + 20} className="t-strong">
              {fit(col.name, r.w - 16)}
            </text>
            <text x={r.x + 8} y={r.y + 38} style={over ? { fill: 'var(--bad)', fontWeight: 700 } : undefined}>
              {col.cards.length} carte{col.cards.length > 1 ? 's' : ''}
              {col.wip !== undefined ? ` · WIP ${col.wip}${over ? ' dépassé' : ''}` : ''}
            </text>
            {col.cards.map((card, j) => {
              const cr = L.card(k, j)
              return (
                <g key={j}>
                  <rect x={cr.x} y={cr.y} width={cr.w} height={cr.h} rx={4} fill="var(--surface)" stroke="var(--border-strong)" />
                  <text className="chip-text" x={cr.x + 6} y={cr.y + cr.h / 2 + 4}>
                    {fit(card, cr.w - 12, 5.9)}
                  </text>
                  <title>{card}</title>
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

/* --------------------------- données en texte ----------------------- */

/** Données du graphique sous forme de tableau (lecteurs d'écran, vérification). */
export function ChartDataTable({ c }: { c: SvgExhibit }) {
  if (isSeries(c)) {
    return (
      <table className="data">
        <thead>
          <tr>
            <th scope="col">{c.xLabel}</th>
            {c.series.map((s) => (
              <th key={s.name} scope="col" className="num">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {c.x.map((x, i) => (
            <tr key={i}>
              <th scope="row" style={{ fontWeight: 400 }}>
                {x}
              </th>
              {c.series.map((s) => (
                <td key={s.name} className="num">
                  {s.values[i] === null ? '—' : fmt(s.values[i] as number)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  }
  if (c.kind === 'pi_matrix') {
    return (
      <ul>
        {c.items.map((it) => (
          <li key={it.label}>
            {it.label} : {c.pAxis ?? 'probabilité'} {c.probabilities[it.p]}, {c.iAxis ?? 'impact'} {c.impacts[it.i]}
          </li>
        ))}
      </ul>
    )
  }
  if (c.kind === 'gantt') {
    return (
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Tâche</th>
            <th scope="col" className="num">
              Début
            </th>
            <th scope="col" className="num">
              Durée
            </th>
            <th scope="col">Prédécesseurs</th>
            <th scope="col" className="num">
              Avancement
            </th>
          </tr>
        </thead>
        <tbody>
          {c.tasks.map((t) => (
            <tr key={t.id}>
              <td>
                {t.id} {t.name}
                {t.critical ? ' (critique)' : ''}
                {t.milestone ? ' (jalon)' : ''}
              </td>
              <td className="num">{t.start}</td>
              <td className="num">{t.duration}</td>
              <td>{(t.deps ?? []).join(', ') || '—'}</td>
              <td className="num">{t.progress !== undefined ? `${t.progress} %` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }
  return (
    <ul>
      {c.columns.map((col) => (
        <li key={col.name}>
          {col.name}
          {col.wip !== undefined ? ` (WIP ${col.wip})` : ''} : {col.cards.join(' ; ') || 'vide'}
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------- cadre ------------------------------ */

/**
 * Graphique SVG d'une question. `overlay` dessine par-dessus (zones cliquables, emplacements de dépôt)
 * dans le même repère que chartLayout.
 */
export function QuestionChart({ data, overlay, interactive }: { data: SvgExhibit; overlay?: ReactNode; interactive?: boolean }) {
  const titleId = useId()
  const markerId = `arrow-${useId().replace(/:/g, '')}`
  const h = viewBoxHeight(data)
  return (
    <figure className="exhibit" style={{ margin: '1rem 0' }}>
      <figcaption className="exhibit-title" id={titleId}>
        {data.title}
      </figcaption>
      <div className="exhibit-body qchart">
        <svg viewBox={`0 0 ${VB_W} ${h}`} role={interactive ? 'group' : 'img'} aria-labelledby={titleId}>
          <defs>
            <marker id={markerId} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--axis)" />
            </marker>
          </defs>
          {isSeries(data) && <SeriesChart c={data} />}
          {data.kind === 'pi_matrix' && <Matrix c={data} />}
          {data.kind === 'gantt' && <Gantt c={data} markerId={markerId} />}
          {data.kind === 'kanban' && <Kanban c={data} />}
          {overlay}
        </svg>
        {data.note && <p className="small muted" style={{ margin: '0.5rem 0 0' }}>{data.note}</p>}
        <details className="chart-data">
          <summary>Données du graphique</summary>
          <ChartDataTable c={data} />
        </details>
      </div>
    </figure>
  )
}
