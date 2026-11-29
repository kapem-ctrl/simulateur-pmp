import { mkdirSync, mkdtempSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import { makeFixtureBank } from '../../src/shared/fixtureBank'

export const ROOT = resolve(__dirname, '..', '..')

/** Écrit une banque synthétique (questions factices) dans un dossier temporaire. */
export function makeFixtureContent(perTask = 10, caseCount = 10): string {
  const dir = mkdtempSync(join(tmpdir(), 'pmp-content-'))
  const bank = makeFixtureBank(perTask, caseCount)
  const byFile = new Map<string, { domain: string; task: number; questions: unknown[] }>()
  for (const q of bank.questions) {
    const key = `${q.domain}/t${String(q.task).padStart(2, '0')}.json`
    if (!byFile.has(key)) byFile.set(key, { domain: q.domain, task: q.task, questions: [] })
    byFile.get(key)!.questions.push(q)
  }
  for (const [key, data] of byFile) {
    const p = join(dir, 'questions', key)
    mkdirSync(join(p, '..'), { recursive: true })
    writeFileSync(p, JSON.stringify(data))
  }
  mkdirSync(join(dir, 'cases'), { recursive: true })
  for (const c of bank.cases) writeFileSync(join(dir, 'cases', `${c.id}.json`), JSON.stringify(c))
  copyFileSync(join(ROOT, 'content', 'bank.config.json'), join(dir, 'bank.config.json'))
  return dir
}

export function makeUserData(): string {
  return mkdtempSync(join(tmpdir(), 'pmp-userdata-'))
}

export async function launch(opts: { contentDir?: string; userData: string; timeScale?: number }): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: ['.'],
    cwd: ROOT,
    env: {
      ...process.env,
      PMP_USER_DATA: opts.userData,
      ...(opts.contentDir ? { PMP_CONTENT_DIR: opts.contentDir } : {}),
      PMP_TIME_SCALE: String(opts.timeScale ?? 1)
    }
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  return { app, page }
}
