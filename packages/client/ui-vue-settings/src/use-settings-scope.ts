/**
 * Bind a Host settings namespace into a Vue ref plus a write function.
 * `settingsScope` is provided by the allowlisted ui-settings plugin, so every
 * bound scope rides the shared describe mirror (reads never touch the wire).
 */
import { inject, onUnmounted, type Ref } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import { useSnapshot } from './use-snapshot.ts'

/** Minimal shape of one bound settings scope (runtime SettingsScope satisfies this). */
export interface SettingsScopeLike<T> {
  getSnapshot(): {
    status: 'loading' | 'ready' | 'unavailable'
    value: T | undefined
    writable: boolean
  }
  subscribe(fn: () => void): () => void
  set(field: string, value: unknown): Promise<void>
}

interface SettingsScopeBinderLike {
  bind<T>(spec: { namespace: string }): SettingsScopeLike<T>
}

/**
 * Bind one settings namespace for a Vue settings row.
 * @param namespace - Host settings namespace (e.g. 'permission').
 * @returns the live snapshot ref and a field writer, or undefined when the
 * settingsScope service is absent (non-loopback browser).
 */
export function useSettingsScope<T>(namespace: string): {
  snapshot: Ref<{ status: string; value: T | undefined; writable: boolean }>
  set: (field: string, value: unknown) => Promise<void>
} | undefined {
  const ctx = inject<Context>('dshCtx')
  const binder = ctx?.get('settingsScope') as SettingsScopeBinderLike | undefined
  if (binder?.bind === undefined) return undefined
  const scope = binder.bind<T>({ namespace })
  const snapshot = useSnapshot(scope)
  // bind 每次都新建 controller, 组件卸载时释放 (dispose 存在才调)
  const disposable = scope as SettingsScopeLike<T> & { dispose?: () => Promise<void> }
  if (typeof disposable.dispose === 'function') {
    onUnmounted(() => { void disposable.dispose?.() })
  }
  return { snapshot, set: (field, value) => scope.set(field, value) }
}
