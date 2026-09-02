import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'

/** Minimal observable snapshot contract shared by client runtime services. */
export interface SnapshotSource<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/**
 * Subscribe to a stable observable source for the current Vue scope.
 * @param source - Observable snapshot source.
 * @param fallback - Value exposed before the first source read.
 * @returns reactive snapshot released with the current Vue scope.
 */
export function useSnapshot<T>(source: SnapshotSource<T>, fallback: T): Ref<T> {
  const value = shallowRef<T>(fallback) as Ref<T>
  value.value = source.getSnapshot()
  const dispose = source.subscribe(() => {
    value.value = source.getSnapshot()
  })
  onScopeDispose(dispose)
  return value
}

/**
 * Subscribe to an observable source that changes when session selection changes.
 * @param source - Reactive source selected by the current session.
 * @param fallback - Value exposed while no source is selected.
 * @returns reactive snapshot that follows the selected source.
 */
export function useDynamicSnapshot<T>(source: Ref<SnapshotSource<T> | undefined>, fallback: T): Ref<T> {
  const value = shallowRef<T>(fallback) as Ref<T>
  let unsubscribe: (() => void) | undefined
  watch(source, (next) => {
    unsubscribe?.()
    if (next === undefined) {
      value.value = fallback
      unsubscribe = undefined
      return
    }
    value.value = next.getSnapshot()
    unsubscribe = next.subscribe(() => {
      value.value = next.getSnapshot()
    })
  }, { immediate: true })
  onScopeDispose(() => { unsubscribe?.() })
  return value
}
