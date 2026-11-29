import { useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { regionFor } from '@shared/chartLayout'
import { makeRng, seedFrom, shuffle } from '@shared/rng'
import type { EnhancedMatchingQuestion, HotspotQuestion, Response } from '@shared/schema'
import { isSvgExhibit, QuestionChart } from '../charts/QuestionChart'

const activate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }
}

function svgPoint(e: MouseEvent<SVGElement>): { x: number; y: number } | null {
  const svg = (e.currentTarget as SVGElement).ownerSVGElement
  const m = svg?.getScreenCTM()
  if (!svg || !m) return null
  const p = svg.createSVGPoint()
  p.x = e.clientX
  p.y = e.clientY
  const r = p.matrixTransform(m.inverse())
  return { x: r.x, y: r.y }
}

/* ------------------------------------------------------------------ */
/* Pointer-cliquer                                                     */
/* ------------------------------------------------------------------ */

export function HotspotInput({
  question: q,
  response,
  onChange,
  reveal
}: {
  question: HotspotQuestion
  response?: Response
  onChange?: (r: Response | undefined) => void
  reveal?: boolean
}) {
  const [marks, setMarks] = useState<Record<string, { x: number; y: number }>>({})
  const chosen = response?.kind === 'hotspot' ? response.zones : []
  const need = q.correct.length
  const chart = q.chart
  if (!chart || !isSvgExhibit(chart)) return <p className="state-error">Graphique manquant.</p>

  const toggle = (zoneId: string, at?: { x: number; y: number }) => {
    if (!onChange || reveal) return
    let next: string[]
    if (chosen.includes(zoneId)) next = chosen.filter((z) => z !== zoneId)
    // au-delà du nombre demandé, le choix le plus ancien est remplacé
    else next = need === 1 ? [zoneId] : [...chosen, zoneId].slice(-need)
    if (at) setMarks((m) => ({ ...m, [zoneId]: at }))
    onChange(next.length ? { kind: 'hotspot', zones: next } : undefined)
  }

  const overlay = (
    <g>
      {q.zones.map((z) => {
        const r = regionFor(chart, z.ref)
        if (!r) return null
        const isChosen = chosen.includes(z.id)
        const isCorrect = q.correct.includes(z.id)
        const cls = reveal ? (isCorrect ? 'zone-correct' : isChosen ? 'zone-wrong' : 'hit') : 'hit'
        const mark = marks[z.id] ?? { x: r.x + r.w / 2, y: r.y + r.h / 2 }
        return (
          <g key={z.id}>
            <rect
              className={cls}
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              tabIndex={reveal ? -1 : 0}
              role="button"
              aria-pressed={isChosen}
              aria-label={`Zone ${z.label}${reveal && isCorrect ? ' (bonne zone)' : ''}`}
              onClick={(e) => toggle(z.id, svgPoint(e) ?? undefined)}
              onKeyDown={activate(() => toggle(z.id))}
            />
            {isChosen && (
              <g pointerEvents="none">
                <circle cx={mark.x} cy={mark.y} r={11} fill="none" stroke="var(--text)" strokeWidth={2.5} />
                <path d={`M${mark.x - 7},${mark.y} H${mark.x + 7} M${mark.x},${mark.y - 7} V${mark.y + 7}`} stroke="var(--text)" strokeWidth={2.5} />
              </g>
            )}
          </g>
        )
      })}
    </g>
  )

  return (
    <div>
      <p className="instruction">
        {need === 1 ? 'Cliquez sur la bonne zone du graphique.' : `Cliquez sur ${need} zones du graphique.`}{' '}
        <span className="muted small" style={{ fontWeight: 400 }}>
          (clavier : Tab jusqu'à la zone, puis Entrée)
        </span>
      </p>
      <QuestionChart data={chart} overlay={overlay} interactive />
      {reveal && (
        <p className="small">
          Bonne{need > 1 ? 's' : ''} zone{need > 1 ? 's' : ''} :{' '}
          <strong>
            {q.zones
              .filter((z) => q.correct.includes(z.id))
              .map((z) => z.label)
              .join(', ')}
          </strong>
          {chosen.length > 0 && (
            <>
              {' '}
              · votre choix :{' '}
              {q.zones
                .filter((z) => chosen.includes(z.id))
                .map((z) => z.label)
                .join(', ')}
            </>
          )}
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Appariement amélioré (glisser sur le graphique)                     */
/* ------------------------------------------------------------------ */

export function EnhancedMatchingInput({
  question: q,
  response,
  onChange,
  reveal
}: {
  question: EnhancedMatchingQuestion
  response?: Response
  onChange?: (r: Response | undefined) => void
  reveal?: boolean
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const placements = response?.kind === 'enhanced_matching' ? response.placements : {}
  const tokenOrder = useMemo(() => shuffle(q.tokens, makeRng(seedFrom(`${q.id}-tokens`))), [q])
  const byToken = new Map(q.tokens.map((t) => [t.id, t]))
  const letterOf = (tokenId: string) => String.fromCharCode(65 + tokenOrder.findIndex((t) => t.id === tokenId))
  const chart = q.chart
  if (!chart || !isSvgExhibit(chart)) return <p className="state-error">Graphique manquant.</p>
  const disabled = !onChange || reveal
  const occupant = (targetId: string) => Object.keys(placements).find((t) => placements[t] === targetId)

  const commit = (next: Record<string, string>) => onChange?.(Object.keys(next).length ? { kind: 'enhanced_matching', placements: next } : undefined)
  const place = (tokenId: string, targetId: string) => {
    const next = { ...placements }
    const occ = occupant(targetId)
    if (occ) delete next[occ]
    next[tokenId] = targetId
    commit(next)
    setPicked(null)
  }
  const clickTarget = (targetId: string) => {
    if (disabled) return
    if (picked) return place(picked, targetId)
    const occ = occupant(targetId)
    if (occ) {
      const next = { ...placements }
      delete next[occ]
      commit(next)
    }
  }

  const overlay = (
    <g>
      {q.targets.map((t) => {
        const r = regionFor(chart, t.ref)
        if (!r) return null
        const occ = occupant(t.id)
        const expected = Object.keys(q.correct).find((k) => q.correct[k] === t.id)
        const state = reveal ? (occ === expected ? (occ ? 'ok' : '') : 'ko') : ''
        const pad = 3
        const label = occ ? `${letterOf(occ)} — ${byToken.get(occ)?.text ?? ''}` : ''
        return (
          <g key={t.id}>
            <rect
              className={`target ${occ ? 'filled' : ''} ${state}`}
              x={r.x + pad}
              y={r.y + pad}
              width={r.w - pad * 2}
              height={r.h - pad * 2}
              rx={6}
              tabIndex={disabled ? -1 : 0}
              role="button"
              aria-label={`Emplacement ${t.label} : ${occ ? label : 'vide'}`}
              onClick={() => clickTarget(t.id)}
              onKeyDown={activate(() => clickTarget(t.id))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const id = e.dataTransfer.getData('text/plain')
                if (id && byToken.has(id) && !disabled) place(id, t.id)
              }}
            />
            {occ && (
              <g pointerEvents="none">
                <circle cx={r.x + r.w / 2} cy={r.y + 22} r={14} fill={state === 'ko' ? 'var(--bad)' : state === 'ok' ? 'var(--ok)' : 'var(--accent)'} />
                <text x={r.x + r.w / 2} y={r.y + 27} textAnchor="middle" style={{ fill: 'var(--accent-contrast)', fontSize: 14, fontWeight: 800 }}>
                  {letterOf(occ)}
                </text>
              </g>
            )}
            {reveal && state === 'ko' && expected && (
              <text x={r.x + r.w / 2} y={r.y + 56} textAnchor="middle" style={{ fill: 'var(--ok)', fontSize: 13, fontWeight: 800 }}>
                {`→ ${letterOf(expected)}`}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )

  return (
    <div>
      <p className="instruction">
        Glissez chaque étiquette sur le bon emplacement du graphique (ou cliquez l'étiquette, puis l'emplacement).
      </p>
      <div className="tokens" role="group" aria-label="Étiquettes à placer">
        {tokenOrder.map((t, k) => {
          const placed = placements[t.id] !== undefined
          return (
            <button
              key={t.id}
              type="button"
              className={`token ${placed ? 'placed' : ''}`}
              draggable={!disabled}
              disabled={disabled}
              aria-pressed={picked === t.id}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', t.id)
                setPicked(t.id)
              }}
              onClick={() => setPicked((p) => (p === t.id ? null : t.id))}
            >
              <strong>{String.fromCharCode(65 + k)}</strong> — {t.text}
              {placed && <span className="sr-only"> (déjà placée)</span>}
            </button>
          )
        })}
      </div>
      {!reveal && (
        <p className="sr-only" aria-live="polite">
          {picked ? `${byToken.get(picked)?.text} sélectionnée. Choisissez un emplacement du graphique.` : ''}
        </p>
      )}
      <QuestionChart data={chart} overlay={overlay} interactive />
    </div>
  )
}
