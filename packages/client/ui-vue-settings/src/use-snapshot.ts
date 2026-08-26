/**
 * Vue subscription over a snapshot source (`getSnapshot` / `subscribe`).
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue'

/** Minimal observable snapshot source (runtime SnapshotStore satisfies this). */
export interface SnapshotSource<T> {
  getSnapshot(): T
  subscribe(fn: () => void): () => void
}

/**
 * Keep a Vue ref aligned with a snapshot store.
 * @param store - runtime snapshot source.
 * @returns a ref that updates on every store notification.
 */
export function useSnapshot<T>(store: SnapshotSource<T>): Ref<T> {
  const state = ref(store.getSnapshot()) as Ref<T>
  onMounted(() => {
    const off = store.subscribe(() => {
      state.value = store.getSnapshot()
    })
    onUnmounted(off)
  })
  return state
}
