/**
 * Vuetify instance factory shared by the Vite entry and jsdom tests.
 * @module @deepseek-ai/dsh-client-ui-vue-app/src/vuetify
 */
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'

/**
 * Build one Vuetify plugin instance with MDI icons and the full component set.
 * @returns a Vuetify plugin ready for `app.use`.
 */
export function createVueVuetify(): ReturnType<typeof createVuetify> {
  return createVuetify({
    components,
    directives,
    icons: {
      defaultSet: 'mdi',
      aliases,
      sets: { mdi },
    },
    theme: {
      defaultTheme: 'light',
    },
  })
}
