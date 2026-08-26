// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import * as modulesClient from '@deepseek-ai/dsh-client-modules/client'
import type {
  ClientBundleRegistration, ClientModuleCreateOptions, ClientModuleLoaderTarget, DshWindow,
  WebBootEntry,
} from '@deepseek-ai/dsh-client-modules/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppVueEntry } from '../src/boot.ts'

const MODULES_ID = '@deepseek-ai/dsh-client-modules'
const CONNECTION_ID = '@deepseek-ai/dsh-client-connection'
const win = globalThis as DshWindow
const moduleFace = modulesClient as unknown as Record<string, unknown>

afterEach(() => {
  vi.restoreAllMocks()
  delete win.__DSH_BOOT__
  delete win.__ModuleLoader__
  delete (globalThis as { __DSH_TRANSPORT__?: unknown }).__DSH_TRANSPORT__
  document.body.innerHTML = ''
})

/** Install the stable facade shape that the Host injects before AppVueEntry runs. */
function installFacade(
  create?: (options: ClientModuleCreateOptions) => modulesClient.ClientModuleSystem,
): ClientModuleLoaderTarget {
  const pendingQueue: ClientBundleRegistration[] = []
  const target: ClientModuleLoaderTarget = {
    mode: 'queue',
    pendingQueue,
    load: (registration) => { pendingQueue.push(registration) },
    create: create ?? (options => modulesClient.createClientModuleSystem(target, {
      id: MODULES_ID,
      exports: moduleFace,
    }, options)),
  }
  win.__ModuleLoader__ = target
  return target
}

async function expectBootFailure(setup: () => void, message: string): Promise<void> {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const container = document.createElement('div')
  document.body.append(container)
  setup()
  const entry = new AppVueEntry(container, { mountApp: () => () => {} })
  await entry.run()
  expect(container.textContent).toContain(message)
  expect(error).toHaveBeenCalledOnce()
  await entry.dispose()
}

describe('bootstrap failure rendering', () => {
  it('renders a missing bootstrap facade', async () => {
    await expectBootFailure(
      () => { delete win.__ModuleLoader__ },
      'window.__ModuleLoader__ bootstrap facade is missing',
    )
  })

  it('renders a create failure owned by the facade', async () => {
    await expectBootFailure(() => {
      installFacade(() => { throw new Error('facade create failed') })
    }, 'facade create failed')
  })

  it('renders a malformed boot manifest', async () => {
    await expectBootFailure(() => {
      installFacade()
      delete win.__DSH_BOOT__
    }, 'window.__DSH_BOOT__ is missing or not an object')
  })

  it('renders a module-system construction failure', async () => {
    await expectBootFailure(() => {
      installFacade()
      const duplicate = { id: 'duplicate', url: '/duplicate/client.js', rev: '1' }
      win.__DSH_BOOT__ = { rev: 'graph', entries: [duplicate, duplicate] }
    }, 'duplicate graph entry "duplicate"')
  })
})

describe('plugin activation', () => {
  it('activates only allowlisted rows and hands the mount point to the Vue seam', async () => {
    const events: string[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const entries: WebBootEntry[] = [
      { id: MODULES_ID, url: '/modules.js', rev: '1' },
      { id: '@deepseek-ai/dsh-client-ui-layout', url: '/layout.js', rev: '1' },
    ]
    win.__DSH_BOOT__ = { rev: 'graph', entries }
    const registrations = new Map<string, ClientBundleRegistration>([
      ['/modules.js', {
        id: MODULES_ID,
        factory: () => ({
          apply: () => { events.push('modules') },
        }),
      }],
      ['/layout.js', {
        id: '@deepseek-ai/dsh-client-ui-layout',
        factory: () => ({
          apply: () => { events.push('layout') },
        }),
      }],
    ])
    const entry = new AppVueEntry(container, {
      mountApp: (element, ctx) => {
        events.push('mount')
        expect(ctx).toBeDefined()
        element.textContent = 'mounted'
        return () => { events.push('unmount') }
      },
      seams: {
        loadBundle: async (url) => {
          const registration = registrations.get(url)
          if (registration === undefined) throw new Error(`missing fixture registration ${url}`)
          target.load(registration)
        },
      },
    })

    await entry.run()

    expect(target.mode).toBe('live')
    expect(events).not.toContain('layout')
    expect(events).toContain('mount')
    expect(container.textContent).toBe('mounted')
    await entry.dispose()
    expect(events.at(-1)).toBe('unmount')
  })

  it('reports an allowlisted row that stays pending on a missing service', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const entries: WebBootEntry[] = [
      { id: CONNECTION_ID, url: '/connection.js', rev: '1' },
    ]
    win.__DSH_BOOT__ = { rev: 'graph', entries }
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const entry = new AppVueEntry(container, {
      mountApp: () => () => {},
      seams: {
        loadBundle: async (url) => {
          if (url !== '/connection.js') throw new Error(`unexpected bundle ${url}`)
          target.load({
            id: CONNECTION_ID,
            factory: () => ({
              inject: ['missing-service'],
              apply: (_ctx: Context) => {},
            }),
          })
        },
      },
    })
    await entry.run()
    expect(container.textContent).toContain('pending (waiting for service: missing-service)')
    expect(error).toHaveBeenCalledOnce()
    await entry.dispose()
  })

  it('skips HTTP prefetch when a page transport supplies loadBundle', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    win.__DSH_BOOT__ = { rev: 'graph', entries: [] }
    const loadBundle = vi.fn(async () => {
      throw new Error('transport loadBundle must not run when the graph is empty')
    })
    ;(globalThis as { __DSH_TRANSPORT__?: { loadBundle: typeof loadBundle } }).__DSH_TRANSPORT__ = { loadBundle }
    const mountApp = vi.fn((element: HTMLElement) => {
      element.textContent = 'mounted'
      return () => {}
    })
    const entry = new AppVueEntry(container, { mountApp })
    await entry.run()
    expect(loadBundle).not.toHaveBeenCalled()
    expect(mountApp).toHaveBeenCalledOnce()
    expect(container.textContent).toBe('mounted')
    expect(target.mode).toBe('live')
    await entry.dispose()
  })
})
