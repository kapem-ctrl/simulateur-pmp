import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { backup, type DatabaseSync } from 'node:sqlite'
import type { BackupInfo } from '../shared/api'
import { localDay } from '../shared/stats'

export const KEEP_BACKUPS = 7
const RE = /^pmp-(\d{4}-\d{2}-\d{2})(?:-(\d{6}))?\.db$/

export function listBackups(dir: string): BackupInfo[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => RE.test(f))
    .map((f) => {
      const st = statSync(join(dir, f))
      return { file: f, path: join(dir, f), date: st.mtime.toISOString(), size: st.size }
    })
    .sort((a, b) => b.file.localeCompare(a.file))
}

/** Garde la copie la plus récente de chacun des 7 derniers jours. */
function prune(dir: string) {
  const keptDays = new Set<string>()
  const remove: BackupInfo[] = []
  for (const b of listBackups(dir)) {
    const day = RE.exec(b.file)![1]
    if (keptDays.has(day) || keptDays.size >= KEEP_BACKUPS) remove.push(b)
    else keptDays.add(day)
  }
  for (const b of remove) {
    try {
      unlinkSync(b.path)
    } catch {
      // fichier verrouillé : on réessaiera au prochain démarrage
    }
  }
}

/** Copie de la base, cohérente même pendant l'écriture (API de sauvegarde de SQLite). */
export async function backupNow(db: DatabaseSync, dir: string, label?: string): Promise<BackupInfo> {
  mkdirSync(dir, { recursive: true })
  const d = new Date()
  const time = label ?? `${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`
  const file = `pmp-${localDay(d)}-${time}.db`
  await backup(db, join(dir, file))
  prune(dir)
  return listBackups(dir).find((b) => b.file === file)!
}

/** Une copie par jour au démarrage, les 7 dernières sont conservées. */
export async function dailyBackup(db: DatabaseSync, dir: string): Promise<BackupInfo | null> {
  const today = localDay(new Date())
  if (listBackups(dir).some((b) => b.file.startsWith(`pmp-${today}`))) return null
  return backupNow(db, dir)
}
