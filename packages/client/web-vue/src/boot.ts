/**
 * Vue web boot kernel. It owns the module system, an allowlisted Cordis
 * loader, and a framework-free boot page. The Vite entry supplies the Vuetify
 * mount seam so this package never imports Vue.
 * @module @deepseek-ai/dsh-client-web-vue/src/boot
 */
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import type {
  BootManifest, ClientModuleCreateOptions, ClientModuleSystem, DshWindow,
} from '@deepseek-ai/dsh-client-modules/client'
import { filterVueClientPlugins } from './allowlist.ts'
import { BootPage } from './boot-page.ts'
import { getStaticModules } from './seed.ts'
import { STATE_LABELS } from './loader-status.ts'
import './base.css'

/** Module transport hook replaced by jsdom tests. */
export type BootSeams = Pick<ClientModuleCreateOptions, 'loadBundle'>

/**
 * Mount the Vue shell after the allowlisted client graph is ACTIVE.
 * @param container - Application mount point (the boot page is removed first).
 * @param ctx - Settled client context carrying settings services.
 * @returns a disposer that unmounts the Vue app.
 */
export type VueMountApp = (container: HTMLElement, ctx: Context) => () => void

/** Options consumed by {@link AppVueEntry}. */
export interface AppVueEntryOptions {
  /** Vite-owned Vuetify mount. */
  readonly mountApp: VueMountApp
  /** Optional module transport replacement. */
  readonly seams?: BootSeams
}

/* jscpd:ignore-start */
/** Browser boot entry consumed by `apps/web-vue`. */
export class AppVueEntry {
  private readonly container: HTMLElement
  private readonly mountAppSeam: VueMountApp
  private readonly seams: BootSeams | undefined
  private readonly page: BootPage
  private ctx: Context | undefined
  private unmount: (() => void) | undefined
  private modules!: ClientModuleSystem
  private manifest!: BootManifest

  /**
   * Draw the boot page; {@link run} starts the loader.
   * @param container - Application mount point.
   * @param options - Vue mount seam and optional module transport replacement.
   */
  constructor(container: HTMLElement, options: AppVueEntryOptions) {
    this.container = container
    this.mountAppSeam = options.mountApp
    this.seams = options.seams
    this.page = new BootPage(container)
  }

  /**
   * Load and activate the allowlisted client entries, then hand the mount
   * point to the Vue shell. Plugin failures remain visible on the boot page.
   * @returns Resolves after application mount or failure rendering.
   */
  async run(): Promise<void> {
    try {
      const win = globalThis as DshWindow
      const moduleLoader = win.__ModuleLoader__
      if (moduleLoader === undefined) {
        throw new Error('vue boot: window.__ModuleLoader__ bootstrap facade is missing')
      }
      const transport = (globalThis as {
        __DSH_TRANSPORT__?: { loadBundle?: ClientModuleCreateOptions['loadBundle'] }
      }).__DSH_TRANSPORT__
      this.modules = moduleLoader.create({
        boot: win.__DSH_BOOT__,
        staticModules: getStaticModules(),
        ...transport?.loadBundle === undefined ? {} : { loadBundle: transport.loadBundle },
        ...this.seams,
      })
      this.manifest = this.modules.manifest

      const prefetching = this.prefetchImmediateTier()
      const ctx = new Context()
      this.ctx = ctx
      await this.runPluginBoot(ctx, prefetching)
      this.mountApp(ctx)
    } catch (reason) {
      console.error(reason)
      this.page.fail(reason instanceof Error ? reason.message : String(reason))
    }
  }

  /** Dispose the client plugin tree and whichever page owns the mount point. */
  async dispose(): Promise<void> {
    const unmount = this.unmount
    this.unmount = undefined
    unmount?.()
    const ctx = this.ctx
    this.ctx = undefined
    if (ctx !== undefined) await ctx.fiber.dispose()
    this.page.dispose()
  }

  /** Replace the boot page with the Vue shell. */
  private mountApp(ctx: Context): void {
    this.page.dispose()
    this.unmount = this.mountAppSeam(this.container, ctx)
  }

  /** Prefetch stage-one allowlisted bundles; their import path owns any eventual failure. */
  private async prefetchImmediateTier(): Promise<void> {
    const transport = (globalThis as {
      __DSH_TRANSPORT__?: { loadBundle?: unknown }
    }).__DSH_TRANSPORT__
    if (transport?.loadBundle !== undefined) return
    const allowed = new Set(filterVueClientPlugins(this.manifest.plugins.map(row => row.id)))
    await Promise.all(this.manifest.plugins
      .filter(row => row.immediately && allowed.has(row.id))
      .map(row => this.modules.prefetch(row.id).catch((_prefetchError: unknown) => {
        // Prefetch only starts transport early; the Loader import retries and reports this bundle failure.
      })))
  }

  /** Mount the Loader, create allowlisted graph entries, await quiescence, and audit activation. */
  private async runPluginBoot(ctx: Context, prefetching: Promise<void>): Promise<void> {
    await ctx.plugin(Loader)
    const loader = ctx.loader
    loader.internal = this.modules as never

    ctx.on('internal/status', (fiber) => {
      const entry = fiber.entry
      if (entry === undefined || entry.fiber === undefined) return
      this.page.setState(entry.options.name, STATE_LABELS[entry.fiber.state])
    })

    const rows = filterVueClientPlugins(this.manifest.plugins.map(row => row.id))
    this.page.setTotal(rows.length)
    await prefetching
    await Promise.all(rows.map(async (name) => {
      this.page.setState(name, 'loading')
      const id = await loader.create({ name })
      if (loader.resolve(id).fiber === undefined) this.page.setState(name, 'failed')
    }))

    await loader.await()
    this.assertEntriesActive(ctx)
  }

  /** Reject entries that failed import/apply or still wait on missing services. */
  private assertEntriesActive(ctx: Context): void {
    const failures: string[] = []
    for (const entry of ctx.loader.entries()) {
      const name = entry.options.name
      if (entry.fiber === undefined) {
        failures.push(`${name}: import failed (see console for the import error)`)
        continue
      }
      const state = STATE_LABELS[entry.fiber.state]
      if (state === 'active') continue
      if (state === 'pending') {
        const missing = Object.keys(entry.fiber.inject).filter(service => ctx.get(service) === undefined)
        failures.push(`${name}: pending (waiting for service${missing.length === 1 ? '' : 's'}: ${missing.join(', ') || 'unknown'})`)
      } else {
        failures.push(`${name}: ${state}`)
      }
    }
    if (failures.length > 0) {
      throw new Error(`vue boot: ${String(failures.length)} entr${failures.length === 1 ? 'y' : 'ies'} did not activate\n${failures.join('\n')}`)
    }
  }
}
/* jscpd:ignore-end */
