import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import type { AppInfo, AppSettings, PracticeFilter } from '../shared/api'
import type { ExamMode } from '../shared/blueprint'
import type { ExamState } from '../shared/examEngine'
import type { Response } from '../shared/schema'
import type { DatabaseSync } from 'node:sqlite'
import { backupNow, dailyBackup, listBackups } from './backup'
import { openDatabase } from './db'
import { Store } from './store'

// Dossiers surchargeables pour les tests automatisés
if (process.env.PMP_USER_DATA) {
  mkdirSync(process.env.PMP_USER_DATA, { recursive: true })
  app.setPath('userData', process.env.PMP_USER_DATA)
}

function contentDir(): string {
  if (process.env.PMP_CONTENT_DIR) return process.env.PMP_CONTENT_DIR
  return app.isPackaged ? join(process.resourcesPath, 'content') : join(app.getAppPath(), 'content')
}

const timeScale = Math.max(1, Number(process.env.PMP_TIME_SCALE ?? 1) || 1)

let store: Store
let db: DatabaseSync
let pendingImport: string | null = null
const backupDir = () => join(app.getPath('userData'), 'backups')
const today = () => new Date().toISOString().slice(0, 10)
let win: BrowserWindow | null = null

function renderableKinds(dir: string): string[] {
  try {
    return JSON.parse(readFileSync(join(dir, 'bank.config.json'), 'utf-8')).renderableExhibitKinds
  } catch {
    return ['table', 'dashboard']
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: 'Simulateur PMP',
    backgroundColor: '#f6f7f9',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  })
  win.once('ready-to-show', () => win?.show())

  // Hors ligne : aucune navigation externe, aucune nouvelle fenêtre.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') && !url.startsWith(process.env.ELECTRON_RENDERER_URL ?? '\0')) e.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  win.on('closed', () => (win = null))
}

function registerIpc() {
  const handle = <A extends unknown[], R>(channel: string, fn: (...args: A) => R) =>
    ipcMain.handle(channel, (_e, ...args) => fn(...(args as A)))

  handle('app:info', (): AppInfo => ({ version: app.getVersion(), userData: app.getPath('userData'), timeScale, contentDir: contentDir() }))

  handle('bank:summary', () => store.summary())
  handle('bank:getQuestions', (ids: string[]) => store.getQuestions(ids))
  handle('bank:getCases', (ids: string[]) => store.getCases(ids))

  handle('exam:create', (mode: ExamMode) => store.createExam(mode))
  handle('exam:active', () => store.activeExam())
  handle('exam:save', (state: ExamState) => store.saveExam(state))
  ipcMain.on('exam:saveSync', (e, state: ExamState) => {
    try {
      store.saveExam(state)
    } finally {
      e.returnValue = true
    }
  })
  handle('exam:finish', (state: ExamState) => store.finishExam(state))
  handle('exam:abandon', (id: string) => store.abandonExam(id))
  handle('exam:get', (id: string) => store.getExam(id))
  handle('exam:list', () => store.listExams())
  handle('exam:history', () => store.history())

  handle('practice:count', (f: PracticeFilter) => store.practiceCount(f))
  handle('practice:next', (f: PracticeFilter, exclude: string[]) => store.practiceNext(f, exclude))
  handle('practice:record', (qid: string, r: Response, ok: boolean, ms: number) => store.recordPractice(qid, r, ok, ms))

  handle('flags:add', (qid: string, comment: string) => store.addFlag(qid, comment))
  handle('flags:list', () => store.listFlags())
  handle('flags:exportJson', async () => {
    const flags = store.listFlags()
    const questions = new Map(store.getQuestions([...new Set(flags.map((f) => f.questionId))]).map((q) => [q.id, q]))
    const payload = flags.map((f) => ({ ...f, question: questions.get(f.questionId) ?? null }))
    const target = win
      ? await dialog.showSaveDialog(win, {
          title: 'Exporter les signalements',
          defaultPath: join(app.getPath('documents'), `signalements-pmp-${new Date().toISOString().slice(0, 10)}.json`),
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })
      : { canceled: true, filePath: undefined }
    if (target.canceled || !target.filePath) return null
    writeFileSync(target.filePath, JSON.stringify(payload, null, 2), 'utf-8')
    shell.showItemInFolder(target.filePath)
    return target.filePath
  })

  handle('review:summary', () => store.reviewSummary())
  handle('review:next', (exclude: string[]) => store.reviewNext(exclude))
  handle('review:record', (qid: string, r: Response, ok: boolean, ms: number) => store.recordReview(qid, r, ok, ms))
  handle('stats:dashboard', () => store.dashboard())

  handle('journal:markdown', (days: number | null) => store.journal(days))
  handle('journal:save', async (days: number | null) => {
    const { markdown, count } = store.journal(days)
    if (!count || !win) return null
    const target = await dialog.showSaveDialog(win, {
      title: "Exporter le journal d'erreurs",
      defaultPath: join(app.getPath('documents'), `journal-erreurs-pmp-${today()}.md`),
      filters: [{ name: 'Markdown', extensions: ['md'] }]
    })
    if (target.canceled || !target.filePath) return null
    writeFileSync(target.filePath, markdown, 'utf-8')
    return target.filePath
  })

  handle('data:backups', () => listBackups(backupDir()))
  handle('data:backupNow', () => backupNow(db, backupDir()))
  handle('data:openBackupFolder', async () => {
    mkdirSync(backupDir(), { recursive: true })
    await shell.openPath(backupDir())
  })
  handle('data:exportJson', async () => {
    if (!win) return null
    const target = await dialog.showSaveDialog(win, {
      title: 'Exporter mes données',
      defaultPath: join(app.getPath('documents'), `simulateur-pmp-donnees-${today()}.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (target.canceled || !target.filePath) return null
    writeFileSync(target.filePath, store.exportData(app.getVersion()), 'utf-8')
    return target.filePath
  })
  handle('data:pickImport', async () => {
    if (!win) return null
    const pick = await dialog.showOpenDialog(win, { title: 'Importer des données', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (pick.canceled || !pick.filePaths[0]) return null
    const path = pick.filePaths[0]
    const preview = store.previewImport(readFileSync(path, 'utf-8'))
    pendingImport = preview.ok ? path : null
    return { ...preview, path }
  })
  handle('data:applyImport', async (path: string) => {
    // N'accepte que le fichier choisi et vérifié juste avant via la boîte de dialogue
    if (!pendingImport || path !== pendingImport) throw new Error('Import non confirmé')
    await backupNow(db, backupDir())
    store.importData(readFileSync(path, 'utf-8'))
    pendingImport = null
  })

  handle('settings:get', () => store.getSettings())
  handle('settings:set', (patch: Partial<AppSettings>) => store.setSettings(patch))
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  db = openDatabase(join(dir, 'pmp.db'))
  store = new Store(db)
  const content = contentDir()
  const report = store.importBank(content, renderableKinds(content))
  if (report.errors.length) console.warn(`[banque] ${report.errors.length} question(s) écartée(s) à l'import`, report.errors.slice(0, 5))
  registerIpc()
  createWindow()
  dailyBackup(db, backupDir()).catch((e) => console.warn('[sauvegarde] échec de la copie quotidienne', e))
})

app.on('window-all-closed', () => app.quit())
