import { useEffect, useState } from 'react'
import type { QuestionFlag, Theme } from '@shared/api'
import type { Layout } from '@shared/blueprint'
import { useApp } from '../App'
import { api, formatDate } from '../api'
import { DataSection } from '../components/DataSection'

export function Settings() {
  const { navigate, settings, updateSettings, info } = useApp()
  const [flags, setFlags] = useState<QuestionFlag[] | null>(null)
  const [exported, setExported] = useState('')
  const [bands, setBands] = useState(settings.bands)

  // Les réglages peuvent arriver après l'ouverture de l'écran
  const savedBands = JSON.stringify(settings.bands)
  useEffect(() => setBands(JSON.parse(savedBands)), [savedBands])

  useEffect(() => {
    api.flags.list().then(setFlags)
  }, [])

  const bandsValid = bands.above > bands.target && bands.target > bands.below && bands.below > 0 && bands.above <= 100

  return (
    <main className="page" style={{ maxWidth: 860 }}>
      <header className="page-header">
        <h1>Réglages</h1>
        <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
          Accueil
        </button>
      </header>

      <div className="stack">
        <section className="card stack">
          <h2>Affichage</h2>
          <div className="grid grid-2">
            <label className="field">
              Thème
              <select value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as Theme })}>
                <option value="system">Comme le système</option>
                <option value="light">Clair</option>
                <option value="dark">Sombre</option>
              </select>
            </label>
            <label className="field">
              Taille du texte ({settings.fontSize} px)
              <input
                type="range"
                min={16}
                max={26}
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                aria-valuetext={`${settings.fontSize} pixels`}
              />
            </label>
          </div>
          <label className="row" style={{ gap: '0.5rem' }}>
            <input type="checkbox" checked={settings.showTimer} onChange={(e) => updateSettings({ showTimer: e.target.checked })} />
            Afficher le chrono au début de chaque examen
          </label>
        </section>

        <section className="card stack">
          <h2>Format de l'examen complet</h2>
          <p className="estimate">
            PMI ne publie ni le nombre de questions d'études de cas ni la place exacte des pauses. Ces réglages sont des estimations que vous pouvez ajuster.
          </p>
          <div className="grid grid-2">
            <label className="field">
              Disposition des sections
              <select value={settings.examLayout} onChange={(e) => updateSettings({ examLayout: e.target.value as Layout })}>
                <option value="cases-first">Études de cas en section 1, puis 2 sections de questions indépendantes</option>
                <option value="even">3 sections égales de 60 questions, cas répartis</option>
              </select>
            </label>
            <label className="field">
              Questions d'études de cas visées
              <input
                type="number"
                min={0}
                max={40}
                value={settings.casesTarget}
                onChange={(e) => updateSettings({ casesTarget: Math.max(0, Math.min(40, Number(e.target.value) || 0)) })}
              />
            </label>
          </div>
        </section>

        <section className="card stack">
          <h2>Seuils des bandes de performance</h2>
          <p className="estimate">Estimations : PMI ne publie pas de note de passage ni de seuils par domaine.</p>
          <div className="grid grid-3">
            {(
              [
                ['above', 'Above Target à partir de (%)'],
                ['target', 'Target à partir de (%)'],
                ['below', 'Below Target à partir de (%)']
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="field">
                {label}
                <input type="number" min={1} max={100} value={bands[k]} onChange={(e) => setBands((b) => ({ ...b, [k]: Number(e.target.value) }))} />
              </label>
            ))}
          </div>
          {!bandsValid && <p className="state-error" style={{ padding: 0, textAlign: 'left' }}>Les seuils doivent être décroissants et compris entre 1 et 100.</p>}
          <div className="row">
            <button type="button" className="btn btn-primary" disabled={!bandsValid} onClick={() => updateSettings({ bands })}>
              Enregistrer les seuils
            </button>
            <span className="muted small">S'appliquent aux prochains examens.</span>
          </div>
        </section>

        <section className="card stack">
          <h2>Questions signalées</h2>
          {!flags ? (
            <p className="state-loading" role="status">Chargement…</p>
          ) : flags.length === 0 ? (
            <p className="muted">Aucune question signalée.</p>
          ) : (
            <ul>
              {flags.map((f) => (
                <li key={f.id}>
                  <strong>{f.questionId}</strong> — {f.comment} <span className="muted small">({formatDate(f.createdAt)})</span>
                </li>
              ))}
            </ul>
          )}
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={!flags?.length}
              onClick={async () => {
                const p = await api.flags.exportJson()
                setExported(p ? `Exporté dans ${p}` : '')
              }}
            >
              Exporter les signalements (JSON)
            </button>
            <span className="muted small" aria-live="polite">
              {exported}
            </span>
          </div>
        </section>

        <DataSection />

        {info && (
          <section className="card">
            <h2>À propos</h2>
            <p className="small muted" style={{ marginBottom: 0 }}>
              Version {info.version} · Données : {info.userData} · 100 % hors ligne, aucune donnée envoyée.
            </p>
          </section>
        )}
      </div>
    </main>
  )
}
