// Génère build/icon.png (512×512) à partir d'un SVG, avec le moteur de rendu d'Electron.
// Usage : npx electron scripts/make-icon.cjs
const { app, BrowserWindow } = require('electron')
const { writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="16" y="16" width="480" height="480" rx="96" fill="#1f3a68"/>
  <rect x="16" y="16" width="480" height="480" rx="96" fill="none" stroke="#7fb0ff" stroke-width="10"/>
  <text x="256" y="222" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="150" font-weight="800" fill="#ffffff">PMP</text>
  <path d="M170 350 l60 60 l120 -120" fill="none" stroke="#6fd18f" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } })
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`)}`)
  await new Promise((r) => setTimeout(r, 300))
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 })
  const out = join(__dirname, '..', 'build')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'icon.png'), img.resize({ width: 512, height: 512 }).toPNG())
  console.log('build/icon.png écrit')
  app.quit()
})
