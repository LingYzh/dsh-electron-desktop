/**
 * Vuetify application factory for the parallel Vue shell. The Vite entry
 * supplies the root component and router so tsdown never sees `.vue` files.
 * @module @deepseek-ai/dsh-client-ui-vue-app
 */
import type { Context } from '@deepseek-ai/cordis'
import { createApp, type App, type Component } from 'vue'
import type { Router } from 'vue-router'
import { createVueVuetify } from './vuetify.ts'

/** The Vue root application plus the disposer that unmounts it. */
export interface MountedVueShell {
  /** Live Vue application. */
  readonly app: App
  /** Unmount and drop provides. */
  readonly unmount: () => void
}

/**
 * Create and mount the Vuetify shell over a settled client context.
 * @param container - DOM node that previously held the boot page.
 * @param ctx - allowlisted Cordis client context.
 * @param options - root component and router compiled by Vite.
 * @returns the mounted app and an unmount callback.
 */
export function mountVueShell(
  container: HTMLElement,
  ctx: Context,
  options: { root: Component; router: Router },
): MountedVueShell {
  const app = createApp(options.root)
  app.use(createVueVuetify())
  app.use(options.router)
  app.provide('dshCtx', ctx)
  app.mount(container)
  return {
    app,
    unmount: () => { app.unmount() },
  }
}

export { createVueVuetify } from './vuetify.ts'
export { VUE_HISTORY_BASE } from './history.ts'
