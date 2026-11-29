import { useEffect, useState } from 'react'
import type { BackupInfo, ImportPreview } from '@shared/api'
import { api, formatDate } from '../api'
import { Dialog } from './Dialog'

const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`)

/** Sauvegardes quotidiennes, export et import des données personnelles. */
export function DataSection() {
  const [backups, setBackups] = useState<BackupInfo[] | null>(null)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)

  const load = () => api.data.backups().then(setBackups).catch((e) => setError(String(e)))
  useEffect(() => {
    load()
  }, [])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await fn()
    } catch (e) {
      setError(String(e).replace(/^Error: (Error invoking remote method '[^']+': )?(Error: )?/, ''))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card stack">
      <h2>Données et sauvegardes</h2>
      <p className="muted" style={{ margin: 0 }}>
        Une copie de sécurité est faite automatiquement chaque jour au démarrage ; les 7 dernières sont conservées. Pour changer de PC, exportez vos
        données puis importez le fichier sur l'autre PC.
      </p>

      <div>
        <h3>Copies de sécurité</h3>
        {!backups ? (
          <p className="state-loading" role="status">Chargement…</p>
        ) : backups.length === 0 ? (
          <p className="muted">Aucune copie pour l'instant.</p>
        ) : (
          <ul style={{ margin: '0 0 0.5rem', paddingLeft: '1.2rem' }}>
            {backups.map((b) => (
              <li key={b.file}>
                {formatDate(b.date)} <span className="muted small">({size(b.size)})</span>
              </li>
            ))}
          </ul>
        )}
        <div className="row">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api.data.backupNow()
                await load()
                setMsg('Copie de sécurité créée.')
              })
            }
          >
            Sauvegarder maintenant
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => api.data.openBackupFolder()}>
            Ouvrir le dossier des copies
          </button>
        </div>
      </div>

      <div>
        <h3>Changer de PC</h3>
        <div className="row">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const p = await api.data.exportJson()
                if (p) setMsg(`Données exportées dans ${p}`)
              })
            }
          >
            Exporter mes données (JSON)
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const p = await api.data.pickImport()
                if (!p) return
                if (!p.ok) setError(p.message)
                else setPreview(p)
              })
            }
          >
            Importer des données…
          </button>
        </div>
      </div>

      {msg && (
        <p className="small" role="status" style={{ margin: 0 }}>
          {msg}
        </p>
      )}
      {error && (
        <p className="banner banner-bad small" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      {preview && (
        <Dialog
          title="Remplacer vos données ?"
          onClose={() => setPreview(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setPreview(null)} data-autofocus>
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.data.applyImport(preview.path!)
                    setPreview(null)
                    window.location.reload()
                  })
                }
              >
                Remplacer mes données
              </button>
            </>
          }
        >
          <p>
            Le fichier exporté le {formatDate(preview.exportedAt)} contient {preview.exams} examen{(preview.exams ?? 0) > 1 ? 's' : ''} terminé
            {(preview.exams ?? 0) > 1 ? 's' : ''} et {preview.attempts} réponse{(preview.attempts ?? 0) > 1 ? 's' : ''}.
          </p>
          <p>
            <strong>Il remplacera toutes vos données actuelles</strong> (examens, réponses, révisions, réglages, signalements). Une copie de sécurité est
            faite juste avant : vous pourrez la retrouver dans le dossier des copies.
          </p>
        </Dialog>
      )}
    </section>
  )
}
