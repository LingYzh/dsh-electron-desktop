/**
 * Vue web shell library entry. The shell's product is {@link AppVueEntry} —
 * apps/web-vue's Vite entry runs it against #app with a Vuetify mount seam.
 * @module @deepseek-ai/dsh-client-web-vue
 */

export { AppVueEntry, type BootSeams, type VueMountApp } from './boot.ts'
export { getStaticModules } from './seed.ts'
export { PLATFORM_MODULES, PRELOADED_CLIENT_EXTERNALS, type PlatformModule } from './platform.ts'
export { VUE_CLIENT_ALLOWLIST, filterVueClientPlugins } from './allowlist.ts'
