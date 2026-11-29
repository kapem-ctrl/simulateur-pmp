import type { Exhibit as ExhibitData } from '@shared/schema'

const STATUS_LABEL = { ok: 'conforme', warn: 'à surveiller', bad: 'critique' } as const

/** Pièce jointe d'une question ou d'une étude de cas (tableau, tableau de bord). */
export function Exhibit({ data }: { data: ExhibitData }) {
  return (
    <figure className="exhibit" style={{ margin: '1rem 0' }}>
      <figcaption className="exhibit-title">{data.title}</figcaption>
      <div className="exhibit-body">
        {data.kind === 'table' && (
          <table className="data">
            <thead>
              <tr>
                {data.columns.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j} className={typeof cell === 'number' ? 'num' : undefined}>
                      {typeof cell === 'number' ? cell.toLocaleString('fr-FR') : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data.kind === 'dashboard' && (
          <div className="tiles">
            {data.tiles.map((t, i) => (
              <div key={i} className={`tile ${t.status ?? ''}`}>
                <div className="label">{t.label}</div>
                <div className="value">{t.value}</div>
                {t.status && <div className="small muted">{STATUS_LABEL[t.status]}</div>}
                {t.note && <div className="small">{t.note}</div>}
              </div>
            ))}
          </div>
        )}
        {data.kind !== 'table' && data.kind !== 'dashboard' && (
          <p className="muted">Ce type de graphique sera affiché à partir du lot 3.</p>
        )}
        {data.note && <p className="small muted" style={{ marginTop: '0.5rem' }}>{data.note}</p>}
      </div>
    </figure>
  )
}
