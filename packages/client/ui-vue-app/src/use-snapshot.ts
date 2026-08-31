/**
 * Vue subscription over a snapshot source (`getSnapshot` / `subscribe`).
 * @module @deepseek-ai/dsh-client-ui-vue-app/src/use-snapshot
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue'

/** Minimal observable snapshot source. */
export interface SnapshotSource<T> {
  getSnapshot(): T
  subscribe(fn: () => void): () => void
}

/**
 * Keep a Vue ref aligned with an observable snapshot source.
 * @param store - snapshot source or undefined (returns initial fallback if undefined).
 * @param fallback - value to use when store is undefined.
 * @returns a reactive Ref updating on store changes.
 */
export function useSnapshot<T>(store: SnapshotSource<T> | undefined, fallback?: T): Ref<T> {
  const initial = store !== undefined ? store.getSnapshot() : (fallback as T)
  const state = ref(initial) as Ref<T>

  onMounted(() => {
    if (store === undefined) return
    const off = store.subscribe(() => {
      state.value = store.getSnapshot()
    })
    onUnmounted(off)
  })

  return state
}
