/**
 * Keyless browser snapshot of the real Vue Models route. The local endpoint
 * only advertises candidates; the scenario proves its response stays outside
 * the catalog until the user chooses the endpoint source for bulk addition.
 */
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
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

const SNAPSHOT_DIR = fileURLToPath(new URL('./snapshots/vue-models-settings', import.meta.url))
const CATALOG_EXPECTED = join(SNAPSHOT_DIR, 'catalog.expected.md')
const MODE = webSnapshotMode()
const LOCAL_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

interface ModelsEndpoint {
  readonly url: string
  readonly requests: string[]
  close(): Promise<void>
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

/** Start the deterministic `GET /models` endpoint used by the Vue form. */
async function modelsEndpoint(): Promise<ModelsEndpoint> {
  const requests: string[] = []
  const server: Server = createServer((request, response) => {
    requests.push(request.url ?? '')
    if (request.method !== 'GET' || request.url !== '/v1/models') {
      response.writeHead(404)
      response.end()
      return
    }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({
      data: [
        { id: 'endpoint-one', name: 'Endpoint One', context_length: 32_768, max_tokens: 4_096 },
        { id: 'endpoint-two', name: 'Endpoint Two' },
      ],
    }))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('Vue model test endpoint did not bind a TCP port')
  return {
    url: `http://127.0.0.1:${String(address.port)}/v1`,
    requests,
    close: () => new Promise((resolve, reject) => server.close(error => error === undefined ? resolve() : reject(error))),
  }
}

describe('web e2e: Vue Models endpoint catalog', () => {
  let scaffold: WebScaffold
  let endpoint: ModelsEndpoint
  let browser: Browser
  let page: Page
  let tripwire: ReturnType<typeof watchConsole>

  beforeAll(async () => {
    endpoint = await modelsEndpoint()
    scaffold = await launchWebScaffold({})
    browser = await launchSnapshotBrowser()
    page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'en-US' })
    tripwire = watchConsole(page)
    await page.goto(`${scaffold.baseUrl}/vue/settings/models`, { waitUntil: 'load' })
    await page.getByRole('heading', { name: 'Models', exact: true }).waitFor({ timeout: 30_000 })
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
    await scaffold?.close()
    await endpoint?.close()
  })

  it('caches endpoint candidates before the user adds them to the custom directory', async () => {
    onTestFailed(() => saveFailureShot(page, 'web-e2e-vue-models-catalog'))
    // The fresh fixture has no configured providers. Adding the first
    // built-in provider gives the test a deterministic catalog without
    // making a real credential or endpoint request.
    await page.getByRole('button', { name: 'Add provider', exact: true }).click()
    const card = page.locator('.add-card').first()
    await card.waitFor({ state: 'visible', timeout: 10_000 })
    await card.getByText('Customized settings', { exact: true }).click()
    const baseURL = card.getByPlaceholder('https://...', { exact: true })
    await baseURL.fill(endpoint.url)
    await card.getByRole('button', { name: 'Get endpoint models', exact: true }).click()
    await card.getByText('2 endpoint candidates are cached; none were added to the catalog.', { exact: true })
      .waitFor({ timeout: 10_000 })

    expect(endpoint.requests).toEqual(['/v1/models'])
    expect(await card.getByText('endpoint-one', { exact: true }).count()).toBe(0)
    const snapshot = await captureStableAria(page, '.model-discovery-status', scaffold.workspaceCwd)
    await compareOrRefreshGolden(CATALOG_EXPECTED, snapshot, MODE)

    await card.getByRole('button', { name: 'Add models in bulk', exact: true }).click()
    await page.getByText('Add endpoint list', { exact: true }).click()
    await card.getByText('endpoint-one', { exact: true }).first().waitFor({ timeout: 10_000 })
    await card.getByRole('button', { name: 'Apply', exact: true }).click()
    await expect.poll(
      async () => readFile(join(scaffold.harnessHome, 'settings.yaml'), 'utf8'),
      { timeout: 10_000 },
    ).toContain('endpoint-one')
    expect(tripwire.pageErrors).toEqual([])
  }, 60_000)

  it.skipIf(MODE === 'record')('keeps the Vue catalog snapshot inventory closed', async () => {
    await assertFixtureInventory(SNAPSHOT_DIR, ['catalog.expected.md'])
  })
})
