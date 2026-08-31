import {
  app,
  BrowserWindow,
  dialog,
  Tray,
  Menu,
  nativeImage,
  shell,
  ipcMain,
  Notification,
  type NativeImage,
} from 'electron'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, appendFileSync } from 'node:fs'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import type {} from '@deepseek-ai/dsh-agent-presets'
import { startDshHost, type DshDesktopHost } from './dsh-core.ts'
import { revealUserAgentPreset } from './reveal-agent-preset.ts'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const logFile = join(resolveDshHome(), 'desktop-app.log')

function appendLogLine(line: string): void {
  try {
    appendFileSync(logFile, line)
  } catch {
    // The log file can be unwritable before the home directory exists.
  }
}

/**
 * Ignore EPIPE on a stdio stream. Packaged Electron often has a closed
 * stdout/stderr pipe, and `console.log` then becomes an uncaught exception.
 * @param stream - stdout or stderr of this process.
 * @returns nothing; registers a listener on `stream`.
 */
function ignoreBrokenPipe(stream: NodeJS.WriteStream): void {
  stream.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EPIPE') return
    logError('stdio error:', error)
  })
}

function logInfo(...args: unknown[]): void {
  appendLogLine(`[${new Date().toISOString()}] [Desktop] ` + args.map(a => (typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a))).join(' ') + '\n')
  console.log(...args)
}

function logError(...args: unknown[]): void {
  appendLogLine(`[${new Date().toISOString()}] [Desktop ERROR] ` + args.map((a) => {
    if (a instanceof Error) return a.stack || a.message
    if (typeof a === 'object') return JSON.stringify(a, null, 2)
    return String(a)
  }).join(' ') + '\n')
  console.error(...args)
}

ignoreBrokenPipe(process.stdout)
ignoreBrokenPipe(process.stderr)

process.on('uncaughtException', (err) => {
  logError('Uncaught Exception:', err)
})

function inspectUnknown(value: unknown, depth = 0): string {
  if (value == null) return 'null'
  const indent = '  '.repeat(depth)
  if (typeof value !== 'object') return indent + String(value)
  const record = value as { stack?: unknown; message?: unknown; errors?: unknown; cause?: unknown }
  const headline = typeof record.stack === 'string'
    ? record.stack
    : typeof record.message === 'string' ? record.message : String(value)
  let msg = indent + headline
  if (Array.isArray(record.errors)) {
    msg += `\n${indent}Nested errors (${String(record.errors.length)}):`
    for (const sub of record.errors) {
      msg += `\n${inspectUnknown(sub, depth + 1)}`
    }
  }
  if (record.cause !== undefined && record.cause !== null) {
    msg += `\n${indent}Cause:\n${inspectUnknown(record.cause, depth + 1)}`
  }
  return msg
}

process.on('unhandledRejection', (reason) => {
  logError('Unhandled Rejection detailed:\n' + inspectUnknown(reason))
})

logInfo('=== DeepSeek Harness Desktop Starting ===')
logInfo('App Path:', app.getAppPath())
logInfo('Exec Path:', process.execPath)
logInfo('DSH Home:', resolveDshHome())

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let dshHost: DshDesktopHost | null = null
let isQuitting = false

const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  logInfo('Another instance is already running; quitting this instance.')
  app.quit()
} else {
  app.on('second-instance', () => {
    logInfo('Second instance attempted; focusing existing window.')
    if (mainWindow === null) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    if (!mainWindow.isVisible()) mainWindow.show()
    mainWindow.focus()
  })
}

function resolveAssetPath(relPath: string): string {
  const candidate1 = join(__dirname, '../../assets', relPath)
  if (existsSync(candidate1)) return candidate1
  const candidate2 = join(__dirname, '../assets', relPath)
  if (existsSync(candidate2)) return candidate2
  return candidate1
}

function getAppIcon(): NativeImage {
  const iconPng = resolveAssetPath('icon.png')
  if (existsSync(iconPng)) {
    return nativeImage.createFromPath(iconPng)
  }
  return nativeImage.createEmpty()
}

function createMainWindow(url: string): BrowserWindow {
  const preloadPath = join(__dirname, '../preload/index.js')
  logInfo('Creating main window. Preload path:', preloadPath)

  const win = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    title: 'DeepSeek Harness',
    icon: getAppIcon(),
    show: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  logInfo('Loading URL in main window:', url)
  win.loadURL(url)

  win.once('ready-to-show', () => {
    logInfo('Main window ready-to-show; displaying window.')
    win.show()
    win.focus()
  })

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logError('WebContents failed to load:', { errorCode, errorDescription, validatedURL })
  })

  // Prevent closing when user clicks X; minimize to tray instead
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      win.hide()
      logInfo('Window hidden to tray.')
      if (process.platform === 'win32' && tray) {
        tray.displayBalloon?.({
          title: 'DeepSeek Harness',
          content: '应用已最小化到系统托盘，后台任务将继续运行。',
        })
      }
    }
  })

  win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (targetUrl.startsWith('http:') || targetUrl.startsWith('https:')) {
      void shell.openExternal(targetUrl)
    }
    return { action: 'deny' }
  })

  return win
}

function createTray(): Tray {
  const icon = getAppIcon()
  const appTray = new Tray(icon)
  appTray.setToolTip('DeepSeek Harness (后台运行中)')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开主界面',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
    { type: 'separator' },
    {
      label: '状态: 后台运行中',
      enabled: false,
    },
    {
      label: '打开配置目录',
      click: () => {
        void shell.openPath(resolveDshHome())
      },
    },
    { type: 'separator' },
    {
      label: '退出 DeepSeek Harness',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])

  appTray.setContextMenu(contextMenu)
  appTray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus()
      } else {
        mainWindow.show()
        mainWindow.focus()
      }
    }
  })

  return appTray
}

// IPC handlers
ipcMain.handle('dsh:openExternal', async (_event, targetUrl: string) => {
  await shell.openExternal(targetUrl)
})

ipcMain.handle('dsh:openConfigDirectory', async () => {
  await shell.openPath(resolveDshHome())
})

ipcMain.handle('dsh:revealAgentPreset', async (_event, agentPreset: unknown) => {
  const host = dshHost
  if (host === null) throw new Error('DSH host is not ready')
  await revealUserAgentPreset(host.ctx.get('agentPresets'), agentPreset, (path) => {
    shell.showItemInFolder(path)
  })
})

ipcMain.on('dsh:notify', (_event, { title, body }: { title: string; body: string }) => {
  if (Notification.isSupported()) {
    new Notification({ title, body, icon: getAppIcon() }).show()
  }
})

if (gotTheLock) {
  app.whenReady().then(async () => {
    try {
      logInfo('Booting DSH host engine...')
      dshHost = await startDshHost(0)
      logInfo(`DSH host engine ready at ${dshHost.url}`)

      tray = createTray()
      const uiUrl = process.env.DSH_CLIENT_UI === 'vue'
        ? `${dshHost.url.replace(/\/$/, '')}/vue/`
        : dshHost.url
      mainWindow = createMainWindow(uiUrl)
    } catch (error) {
      const errStr = error instanceof Error ? (error.stack || error.message) : String(error)
      logError('Failed to start desktop application:', errStr)
      dialog.showErrorBox('DeepSeek Harness 启动失败', '引擎启动失败，详细错误信息如下：\n\n' + errStr + '\n\n日志文件位于：' + logFile)
      app.quit()
    }
  })
}

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
})

app.on('before-quit', async (event) => {
  isQuitting = true
  if (dshHost) {
    const host = dshHost
    dshHost = null
    event.preventDefault()
    try {
      logInfo('Stopping DSH host engine...')
      await host.stop()
    } catch (err) {
      logError('Error stopping host:', err)
    } finally {
      app.exit(0)
    }
  }
})
