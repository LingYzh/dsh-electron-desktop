import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const appRoot = join(__dirname, '../..')

console.log('[Desktop Dev] Building main process...')
const buildChild = spawn('npm', ['run', 'build:main'], {
  cwd: appRoot,
  stdio: 'inherit',
  shell: true,
})

buildChild.on('close', async (code) => {
  if (code !== 0) {
    console.error('[Desktop Dev] Build failed with exit code', code)
    process.exit(code ?? 1)
  }

  console.log('[Desktop Dev] Launching Electron...')
  const electronModule = await import('electron')
  const electronPath = electronModule.default as unknown as string

  const child = spawn(electronPath, ['lib/main/index.js'], {
    cwd: appRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'development',
    },
  })

  child.on('close', (exitCode) => {
    process.exit(exitCode ?? 0)
  })
})
