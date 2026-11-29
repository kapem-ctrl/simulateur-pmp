import { forwardRef, useImperativeHandle, useRef } from 'react'

export type Ranges = [number, number][]

export interface HighlightHandle {
  /** Ajoute la sélection courante aux passages surlignés et renvoie la nouvelle liste (ou null si rien n'est sélectionné). */
  captureSelection(current: Ranges): Ranges | null
}

function merge(ranges: Ranges): Ranges {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const out: Ranges = []
  for (const r of sorted) {
    const last = out[out.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else out.push([r[0], r[1]])
  }
  return out
}

/** Texte avec passages surlignés (marqueurs <mark>), dont les positions sont exprimées en caractères. */
export const HighlightText = forwardRef<HighlightHandle, { text: string; ranges: Ranges; className?: string; id?: string }>(
  function HighlightText({ text, ranges, className, id }, ref) {
    const el = useRef<HTMLDivElement>(null)

    useImperativeHandle(ref, () => ({
      captureSelection(current) {
        const sel = window.getSelection()
        const root = el.current
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !root) return null
        const range = sel.getRangeAt(0)
        if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null
        const pre = document.createRange()
        pre.selectNodeContents(root)
        pre.setEnd(range.startContainer, range.startOffset)
        const start = pre.toString().length
        const end = start + range.toString().length
        sel.removeAllRanges()
        if (end <= start) return null
        return merge([...current, [start, end]])
      }
    }))

    const parts: { t: string; m: boolean }[] = []
    let pos = 0
    for (const [s, e] of merge(ranges)) {
      if (s > pos) parts.push({ t: text.slice(pos, s), m: false })
      parts.push({ t: text.slice(Math.max(s, pos), e), m: true })
      pos = Math.max(pos, e)
    }
    if (pos < text.length) parts.push({ t: text.slice(pos), m: false })

    return (
      <div ref={el} className={className} id={id}>
        {parts.map((p, i) => (p.m ? <mark key={i}>{p.t}</mark> : <span key={i}>{p.t}</span>))}
      </div>
    )
  }
)
