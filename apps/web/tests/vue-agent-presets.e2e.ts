/** Keyless browser snapshot of the Vue preset-location action with the Electron bridge. */
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright'
import { chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it, onTestFailed } from 'vitest'
import {
  assertFixtureInventory, captureStableAria, compareOrRefreshGolden,
  launchWebScaffold, watchConsole, webSnapshotMode, type WebScaffold,
} from './scaffold.ts'
import { saveFailureShot } from './support.ts'

const SNAPSHOT_DIR = fileURLToPath(new URL('./snapshots/vue-agent-presets', import.meta.url))
const REVEAL_EXPECTED = join(SNAPSHOT_DIR, 'desktop-reveal.expected.md')
const SHIPPED_MINIMAL = fileURLToPath(new URL('../../cli/config/agent-presets/minimal/agent.cordis.yml', import.meta.url))
const SHIPPED_PRESETS = fileURLToPath(new URL('../../cli/config/agent-presets', import.meta.url))
const MODE = webSnapshotMode()
const LOCAL_CHROME = 'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe'

interface DesktopBridgeWindow extends Window {
  dshDesktop?: {
    isDesktop: true
    revealAgentPreset: (agentPreset: string) => Promise<void>
  }
  revealedAgentPresetIds?: string[]
}

/** Prefer Playwright's pinned browser, with a local-development fallback on Windows. */
async function launchSnapshotBrowser(): Promise<Browser> {
  try {
    return await chromium.launch()
  } catch (error: unknown) {
    if (!existsSync(LOCAL_CHROME)) throw error
    return await chromium.launch({ executablePath: LOCAL_CHROME })
  }
}

describe('web e2e: Vue Agent preset location', () => {
  let scaffold: WebScaffold
  let browser: Browser
  let page: Page
  let tripwire: ReturnType<typeof watchConsole>
  let userRoot: string

  beforeAll(async () => {
    userRoot = await mkdtemp(join(tmpdir(), 'dsh-vue-preset-location-'))
    await mkdir(join(userRoot, 'mine'))
    await writeFile(join(userRoot, 'mine', 'agent.cordis.yml'), await readFile(SHIPPED_MINIMAL))
    scaffold = await launchWebScaffold({
      agentPresets: {
        roots: [
          { path: SHIPPED_PRESETS, trust: 'system' },
          { path: userRoot, trust: 'user' },
        ],
        default: 'standard',
      },
    })
    browser = await launchSnapshotBrowser()
    page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'en-US' })
    await page.addInitScript(() => {
      const desktopWindow = window as DesktopBridgeWindow
      desktopWindow.revealedAgentPresetIds = []
      desktopWindow.dshDesktop = {
        isDesktop: true,
        revealAgentPreset: async (agentPreset) => {
          desktopWindow.revealedAgentPresetIds?.push(agentPreset)
        },
      }
    })
    tripwire = watchConsole(page)
    await page.goto(`${scaffold.baseUrl}/vue/settings/presets`, { waitUntil: 'load' })
    await page.getByRole('heading', { name: 'Agent presets', exact: true }).waitFor({ timeout: 30_000 })
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
    await scaffold?.close()
    if (userRoot !== undefined && existsSync(userRoot)) {
      await rm(userRoot, { recursive: true, force: true })
    }
  })

  it('reveals a custom preset through the Electron bridge without using the Host opener', async () => {
    onTestFailed(() => saveFailureShot(page, 'web-e2e-vue-preset-location'))
    await page.getByRole('button', { name: 'Open folder', exact: true }).click()
    await page.getByText('Opened in the file manager (its window may be behind this one).', { exact: true })
      .waitFor({ timeout: 10_000 })

    expect(await page.evaluate(() => (window as DesktopBridgeWindow).revealedAgentPresetIds)).toEqual(['mine'])
    const snapshot = await captureStableAria(page, '.agent-presets-page', scaffold.workspaceCwd)
    await compareOrRefreshGolden(REVEAL_EXPECTED, snapshot, MODE)
    expect(snapshot).toContain('Opened in the file manager')
    expect(tripwire.pageErrors).toEqual([])
  }, 60_000)

  it.skipIf(MODE === 'record')('keeps the Vue preset location snapshot inventory closed', async () => {
    await assertFixtureInventory(SNAPSHOT_DIR, ['desktop-reveal.expected.md'])
  })
})
