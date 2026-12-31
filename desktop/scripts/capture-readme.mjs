// Capture README screenshots from the built renderer with fixture data.
// Usage: npm run build && npx electron scripts/capture-readme.mjs
import { app, BrowserWindow, nativeTheme } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const desktop = join(here, '..')
const assets = join(desktop, '..', 'assets')
const renderer = join(desktop, 'out', 'renderer', 'index.html')
const preload = join(here, 'screenshots-preload.cjs')

app.commandLine.appendSwitch('force-device-scale-factor', '1.5')
// Windows: destroying one capture window must not quit the app before the next shot.
app.on('window-all-closed', () => {})

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const SHOTS = [
  { file: 'wispx-app-onboarding.png', kind: 'popover', shot: 'onboarding', theme: 'light', width: 420, height: 640 },
  { file: 'wispx-app-electron.png', kind: 'popover', shot: 'chat', theme: 'dark', width: 420, height: 640 },
  { file: 'wispx-app-chat.png', kind: 'chat', shot: 'approve', theme: 'dark', width: 1120, height: 800 },
  { file: 'wispx-app-paused.png', kind: 'chat', shot: 'paused', theme: 'light', width: 1120, height: 800 },
  { file: 'wispx-app-theme-dark.png', kind: 'chat', shot: 'chat', theme: 'dark', width: 1120, height: 800 },
  { file: 'wispx-app-theme-light.png', kind: 'chat', shot: 'chat', theme: 'light', width: 1120, height: 800 },
  { file: 'wispx-app-dryrun.png', kind: 'chat', shot: 'dryrun', theme: 'light', width: 1120, height: 800 },
  { file: 'wispx-app-designer.png', kind: 'chat', shot: 'designer', theme: 'dark', width: 1120, height: 880, steps: ['routines', 'designer'] },
  { file: 'wispx-app-templates.png', kind: 'chat', shot: 'templates', theme: 'light', width: 1120, height: 880, steps: ['routines', 'templates'] },
  { file: 'wispx-app-community.png', kind: 'chat', shot: 'community', theme: 'dark', width: 1120, height: 820, steps: ['routines', 'community'] },
  { file: 'wispx-app-scheduled.png', kind: 'chat', shot: 'scheduled', theme: 'light', width: 1120, height: 820, steps: ['routines', 'scheduled'] },
  { file: 'wispx-app-share.png', kind: 'chat', shot: 'share', theme: 'dark', width: 1120, height: 820, steps: ['routines', 'share'] }
]

async function clickText(win, text) {
  const ok = await win.webContents.executeJavaScript(`(() => {
    const nodes = [...document.querySelectorAll('button, [role="tab"], [role="radio"], [role="menuitem"]')];
    const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
    const el = nodes.find((n) => norm(n.textContent) === ${JSON.stringify(text)})
      || nodes.find((n) => norm(n.textContent).startsWith(${JSON.stringify(text)}));
    if (el) { el.click(); return true }
    return false
  })()`)
  if (!ok) console.warn('  could not find text:', text)
  return ok
}

async function clickLabel(win, label) {
  const ok = await win.webContents.executeJavaScript(`(() => {
    const el = document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)});
    if (el) { el.click(); return true }
    return false
  })()`)
  if (!ok) console.warn('  could not find label:', label)
  return ok
}

async function runSteps(win, steps) {
  for (const step of steps || []) {
    let ok = false
    if (step === 'routines') {
      ok = await clickText(win, 'Routines')
      await wait(650)
    } else if (step === 'templates') {
      ok = await clickText(win, 'Templates')
      await wait(900)
    } else if (step === 'community') {
      ok = await clickText(win, 'Community')
      await wait(900)
    } else if (step === 'scheduled') {
      ok = await clickText(win, 'Scheduled')
      await wait(800)
    } else if (step === 'designer') {
      ok = await clickText(win, 'Create with AI')
      await wait(1000)
    } else if (step === 'share') {
      ok = await clickLabel(win, 'More actions for Post on LinkedIn')
      await wait(300)
      ok = (await clickText(win, 'Share…')) || ok
      await wait(700)
    }
    const where = await win.webContents.executeJavaScript(
      "JSON.stringify({ title: (document.querySelector('.page-head h1, .section-head h2')?.textContent || '').trim(), seg: [...document.querySelectorAll('.seg-item.is-on')].map(e => e.textContent), grid: !!document.querySelector('.card-grid'), bodyCls: document.querySelector('.page-body')?.firstElementChild?.className || document.querySelector('.page-body')?.firstElementChild?.tagName })"
    )
    console.log(`  step ${step}: ${ok} -> ${where}`)
  }
}

async function capture(cfg) {
  nativeTheme.themeSource = cfg.theme === 'light' ? 'light' : 'dark'
  const win = new BrowserWindow({
    width: cfg.width,
    height: cfg.height,
    show: false,
    frame: false,
    backgroundColor: cfg.theme === 'light' ? '#eef2fb' : '#0a0f22',
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      additionalArguments: [`--shot=${cfg.shot}`, `--window-kind=${cfg.kind}`, `--theme=${cfg.theme}`]
    }
  })
  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2) console.warn('  renderer:', message)
  })
  await win.loadFile(renderer)
  await win.webContents.insertCSS('*{animation-duration:0s !important; transition:none !important; caret-color:transparent !important}')
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)').catch(() => undefined)
  await wait(500)
  // Hidden windows do not repaint after DOM changes; paint it without stealing focus.
  win.showInactive()
  await wait(450)
  await runSteps(win, cfg.steps)
  await wait(400)
  let image = await win.webContents.capturePage()
  if (image.isEmpty()) {
    win.showInactive()
    await wait(600)
    image = await win.webContents.capturePage()
  }
  const png = image.toPNG()
  writeFileSync(join(assets, cfg.file), png)
  console.log(`${cfg.file}  ${image.getSize().width}x${image.getSize().height}  ${Math.round(png.length / 1024)} KB`)
  win.destroy()
  await wait(250)
}

app.whenReady().then(async () => {
  mkdirSync(assets, { recursive: true })
  const filterArg = process.argv.find((a) => a.startsWith('--filter='))
  const only = process.env.SHOT_FILTER || (filterArg ? filterArg.split('=')[1] : '')
  for (const cfg of SHOTS) {
    if (only && !cfg.file.includes(only)) continue
    try {
      await capture(cfg)
    } catch (err) {
      console.error('failed', cfg.file, err)
    }
  }
  app.quit()
})
