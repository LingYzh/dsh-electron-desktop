/**
 * Package-owned invariant companion for `@deepseek-ai/dsh-client-web-vue`.
 * @module @deepseek-ai/dsh-client-web-vue/invariant
 */

/* jscpd:ignore-start */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-client-web-vue'

/** Cordis companion plugin name. */
export const name = 'client-web-vue-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: the vite entry shell — boot glue and module-table
 * seeding with no cordis events and no cross-plugin mutable state; the boot
 * chain is asserted by the Vue shell unit tests against a fake module facade.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
