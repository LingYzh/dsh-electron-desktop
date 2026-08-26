/**
 * Vite-owned Vuetify mount seam. The boot kernel never imports Vue.
 */
import type { Context } from '@deepseek-ai/cordis'
import { mountVueShell } from '@deepseek-ai/dsh-client-ui-vue-app'
import App from '@deepseek-ai/dsh-client-ui-vue-app/src/App.vue'
import { createVueRouter } from './router.ts'

/**
 * Mount the Vuetify shell after the allowlisted client graph is ACTIVE.
 * @param container - Application mount point.
 * @param ctx - Settled client context.
 * @returns a disposer that unmounts the Vue app.
 */
export function mountVueApp(container: HTMLElement, ctx: Context): () => void {
  const { unmount } = mountVueShell(container, ctx, {
    root: App,
    router: createVueRouter(),
  })
  return unmount
}
