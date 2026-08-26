/**
 * Vue settings presentation helpers. Page components live beside this entry
 * as `.vue` files compiled by Vite; tsdown never imports them.
 * @module @deepseek-ai/dsh-client-ui-vue-settings
 */

export { translateModels, translatePlugins, isZh, type ModelsCopyKey, type PluginsCopyKey } from './i18n.ts'
export { useSnapshot, type SnapshotSource } from './use-snapshot.ts'
export { interpolate } from './copy.ts'
export { credentialRefOf } from './provider-key.ts'
