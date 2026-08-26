/**
 * Platform-singleton module-table for the Vue shell. Keys come from
 * {@link ./platform.ts}; values stay shell-static imports so every bundle sees
 * the same instance.
 */
import * as Cordis from '@deepseek-ai/cordis'
import * as UiSlots from '@deepseek-ai/dsh-client-ui-slots'
import type { PlatformModule } from './platform.ts'

/**
 * Build the static table handed to the module loader at boot.
 * @returns module specifier → exported entity (one entry per platform word).
 */
export function getStaticModules(): Record<string, unknown> {
  return {
    '@deepseek-ai/cordis': Cordis,
    '@deepseek-ai/dsh-client-ui-slots': UiSlots,
  } satisfies Record<PlatformModule, unknown>
}
