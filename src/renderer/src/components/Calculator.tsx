import { useEffect, useRef, useState } from 'react'

/** Évalue une expression arithmétique simple sans eval (+ − × ÷ %, parenthèses, √). */
export function evaluate(expr: string): number {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '')
  let i = 0
  const peek = () => src[i]
  const parseNumber = (): number => {
    const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(src.slice(i))
    if (!m) throw new Error('nombre attendu')
    i += m[0].length
    return parseFloat(m[0])
  }
  const parseFactor = (): number => {
    if (peek() === '-') {
      i++
      return -parseFactor()
    }
    if (peek() === '+') {
      i++
      return parseFactor()
    }
    if (peek() === '√') {
      i++
      return Math.sqrt(parseFactor())
    }
    let v: number
    if (peek() === '(') {
      i++
      v = parseExpr()
      if (peek() !== ')') throw new Error('parenthèse manquante')
      i++
    } else v = parseNumber()
    while (peek() === '%') {
      i++
      v = v / 100
    }
    return v
  }
  const parseTerm = (): number => {
    let v = parseFactor()
    while (peek() === '*' || peek() === '/') {
      const op = src[i++]
      const r = parseFactor()
      v = op === '*' ? v * r : v / r
    }
    return v
  }
  const parseExpr = (): number => {
    let v = parseTerm()
    while (peek() === '+' || peek() === '-') {
      const op = src[i++]
      const r = parseTerm()
      v = op === '+' ? v + r : v - r
    }
    return v
  }
  const v = parseExpr()
  if (i !== src.length) throw new Error('expression invalide')
  return v
}

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '%', '+', '(', ')', '√', '=']

export function Calculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => input.current?.focus(), [])

  const compute = () => {
    try {
      const v = evaluate(expr)
      const out = Number.isFinite(v) ? String(Math.round(v * 1e8) / 1e8).replace('.', ',') : 'Erreur'
      setResult(out)
      if (out !== 'Erreur') setExpr(out)
    } catch {
      setResult('Erreur')
    }
  }

  const press = (k: string) => {
    if (k === '=') return compute()
    setExpr((e) => e + k)
    input.current?.focus()
  }

  return (
    <div className="calculator" role="dialog" aria-label="Calculatrice" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row" style={{ marginBottom: '0.4rem' }}>
        <strong>Calculatrice</strong>
        <span className="spacer" />
        <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Fermer la calculatrice">
          ✕
        </button>
      </div>
      <input
        ref={input}
        className="display"
        type="text"
        inputMode="decimal"
        aria-label="Expression"
        value={expr}
        onChange={(e) => setExpr(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === '=') {
            e.preventDefault()
            compute()
          }
          e.stopPropagation()
        }}
      />
      <div className="result" aria-live="polite">
        {result && `= ${result}`}
      </div>
      <div className="keys">
        {KEYS.map((k) => (
          <button key={k} type="button" className={`btn ${k === '=' ? 'btn-primary' : ''}`} onClick={() => press(k)}>
            {k}
          </button>
        ))}
        <button type="button" className="btn" onClick={() => setExpr((e) => e.slice(0, -1))} aria-label="Effacer le dernier caractère">
          ⌫
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setExpr('')
            setResult('')
          }}
          style={{ gridColumn: 'span 3' }}
        >
          Effacer
        </button>
      </div>
    </div>
  )
}
