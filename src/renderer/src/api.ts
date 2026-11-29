import type { PmpApi } from '@shared/api'

declare global {
  interface Window {
    pmp: PmpApi
  }
}

export const api: PmpApi = window.pmp

export const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export const formatDate = (iso?: string): string =>
  iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''

/** Pourcentage au format français : 16,5 %. */
export const pct = (n: number): string => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`

/** Date courte : 29 nov. */
export const formatDay = (iso?: string): string => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '')

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
