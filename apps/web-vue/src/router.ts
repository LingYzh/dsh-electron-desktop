/**
 * Vue Router for the parallel frontend. Settings is the default; Chat is a
 * placeholder until those surfaces are rewritten.
 */
import { createRouter, createWebHistory } from 'vue-router'
import { VUE_HISTORY_BASE } from '@deepseek-ai/dsh-client-ui-vue-app'
import ChatPlaceholder from '@deepseek-ai/dsh-client-ui-vue-app/src/ChatPlaceholder.vue'
import SettingsLayout from '@deepseek-ai/dsh-client-ui-vue-settings/src/SettingsLayout.vue'
import GeneralSettings from '@deepseek-ai/dsh-client-ui-vue-settings/src/GeneralSettings.vue'
import ModelsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/ModelsPage.vue'
import PluginsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/PluginsPage.vue'
import AgentPresetsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/AgentPresetsPage.vue'

/**
 * Create the Vue router with history base `/vue/`.
 * @returns a router whose default route is Settings → Models.
 */
export function createVueRouter(): ReturnType<typeof createRouter> {
  return createRouter({
    history: createWebHistory(VUE_HISTORY_BASE),
    routes: [
      { path: '/', redirect: '/chat' },
      {
        path: '/settings',
        component: SettingsLayout,
        redirect: '/settings/general',
        children: [
          { path: 'general', component: GeneralSettings },
          { path: 'models', component: ModelsPage },
          { path: 'plugins', component: PluginsPage },
          { path: 'presets', component: AgentPresetsPage },
        ],
      },
      { path: '/chat', component: ChatPlaceholder },
    ],
  })
}
