import { useState } from 'react'
import { api } from '../api'
import { Dialog } from './Dialog'

/** Signaler une question douteuse : elle sort du tirage d'examen jusqu'à révision. */
export function FlagDialog({ questionId, onClose }: { questionId: string; onClose: (sent: boolean) => void }) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const send = async () => {
    setBusy(true)
    try {
      await api.flags.add(questionId, comment)
      onClose(true)
    } catch (e) {
      setError(`Échec de l'enregistrement : ${(e as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Signaler cette question"
      onClose={() => onClose(false)}
      actions={
        <>
          <button type="button" className="btn" onClick={() => onClose(false)}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={send} disabled={busy || comment.trim().length < 3}>
            Signaler
          </button>
        </>
      }
    >
      <p className="muted">
        La question {questionId} ne sera plus tirée en examen blanc tant qu'elle n'aura pas été revue. Les signalements s'exportent depuis les
        Réglages.
      </p>
      <label className="field">
        Ce qui vous semble faux ou ambigu
        <textarea data-autofocus value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      {error && <p className="state-error">{error}</p>}
    </Dialog>
  )
}
