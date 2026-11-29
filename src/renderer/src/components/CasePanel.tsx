import type { CaseStudy } from '@shared/schema'
import { Exhibit } from './Exhibit'

/** Volet gauche d'une étude de cas : scénario et pièces jointes. */
export function CasePanel({ data, position }: { data: CaseStudy; position?: string }) {
  return (
    <section aria-label={`Étude de cas : ${data.title}`}>
      <p className="small muted" style={{ marginBottom: '0.25rem' }}>
        Étude de cas{position ? ` — ${position}` : ''}
      </p>
      <h2>{data.title}</h2>
      <div className="scenario-text">
        {data.scenario.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {data.exhibits.map((ex, i) => (
        <Exhibit key={i} data={ex} />
      ))}
    </section>
  )
}
