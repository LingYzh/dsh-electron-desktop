/**
 * Client plugin ids the Vue shell may activate. Anything else in the Host
 * graph is a React slot plugin and would try to `require('react')` or claim
 * the mount point.
 * @module @deepseek-ai/dsh-client-web-vue/src/allowlist
 */

/** Allowlisted `dsh.client` package ids, in graph-safe creation order. */
export const VUE_CLIENT_ALLOWLIST = [
  '@deepseek-ai/dsh-client-modules',
  '@deepseek-ai/dsh-client-connection',
  '@deepseek-ai/dsh-typert-registry',
  '@deepseek-ai/dsh-api-gateway',
  '@deepseek-ai/dsh-api-remotes',
  '@deepseek-ai/dsh-client-runtime',
  '@deepseek-ai/dsh-client-conversation',
  '@deepseek-ai/dsh-client-ui-settings',
] as const

/** One allowlisted client plugin id. */
export type VueClientPluginId = (typeof VUE_CLIENT_ALLOWLIST)[number]

const ALLOWED = new Set<string>(VUE_CLIENT_ALLOWLIST)

/**
 * Keep Host graph rows that the Vue shell can activate.
 * @param ids - plugin ids from the boot manifest, Host order preserved.
 * @returns the allowlisted subset in the same relative order.
 */
export function filterVueClientPlugins(ids: readonly string[]): string[] {
  return ids.filter(id => ALLOWED.has(id))
}
