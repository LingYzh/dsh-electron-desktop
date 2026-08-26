/**
 * Shared Vue-shell platform modules. Seeding consumes this list so Cordis and
 * the slot registry share one module-table identity with every allowlisted
 * dynamic bundle. React stays off this table.
 * @module @deepseek-ai/dsh-client-web-vue/src/platform
 */

/** The module specifiers the Vue shell shares into the frozen module table. */
export const PLATFORM_MODULES = [
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-ui-slots',
] as const

/** Client-bundle specifiers whose factories the parser preloads before the shell starts. */
export const PRELOADED_CLIENT_EXTERNALS = [
  '@deepseek-ai/dsh-client-runtime/client',
] as const

/** One platform module specifier (a seed-table key). */
export type PlatformModule = (typeof PLATFORM_MODULES)[number]
