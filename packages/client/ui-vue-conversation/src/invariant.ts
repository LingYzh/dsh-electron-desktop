/** Package-owned invariant companion for the Vue conversation presentation. */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-client-ui-vue-conversation'

/** Cordis companion plugin name. */
export const name = 'client-ui-vue-conversation-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: the package renders existing client snapshots and
 * delegates every mutation to the owning Host service.
 */
const install: InvariantInstaller = () => {}

/** Register the package invariant ownership record. */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
