import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import type { AppInfo, AppSettings, PracticeFilter } from '../shared/api'
import type { ExamMode } from '../shared/blueprint'
import type { ExamState } from '../shared/examEngine'
import type { Response } from '../shared/schema'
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

  handle('settings:get', () => store.getSettings())
  handle('settings:set', (patch: Partial<AppSettings>) => store.setSettings(patch))
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const db = openDatabase(join(dir, 'pmp.db'))
  store = new Store(db)
  const content = contentDir()
  const report = store.importBank(content, renderableKinds(content))
  if (report.errors.length) console.warn(`[banque] ${report.errors.length} question(s) écartée(s) à l'import`, report.errors.slice(0, 5))
  registerIpc()
  createWindow()
})

app.on('window-all-closed', () => app.quit())
