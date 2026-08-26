<template>
  <v-container class="py-6">
    <v-tabs :model-value="tab" @update:model-value="onTab">
      <v-tab value="models">{{ modelsNav }}</v-tab>
      <v-tab value="plugins">{{ pluginsNav }}</v-tab>
    </v-tabs>
    <v-divider class="mb-4" />
    <v-alert v-if="pageError !== undefined" type="error" class="mb-4">{{ pageError }}</v-alert>
    <router-view v-else />
  </v-container>
</template>

<script setup lang="ts">
import { computed, onErrorCaptured, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { translateModels, translatePlugins } from './i18n.ts'

const route = useRoute()
const router = useRouter()
const modelsNav = computed(() => translateModels('nav'))
const pluginsNav = computed(() => translatePlugins('nav'))
const tab = computed(() => (route.path.includes('/plugins') ? 'plugins' : 'models'))
const pageError = ref<string | undefined>()
onErrorCaptured((error) => {
  pageError.value = error instanceof Error ? error.message : String(error)
  return false
})

function onTab(value: unknown): void {
  if (value === 'models' || value === 'plugins') {
    void router.push(`/settings/${value}`)
  }
}
</script>
