<template>
  <div>
    <h1 class="text-h5 mb-2">{{ t('title') }}</h1>
    <p class="text-body-2 mb-4">{{ t('intro') }}</p>
    <PluginCard
      :title="t('bashTitle')"
      :description="t('bashDescription')"
      :face="bash"
      :fields="bashFields"
    />
    <PluginCard
      :title="t('agentLoopTitle')"
      :description="t('agentLoopDescription')"
      :face="agentLoop"
      :fields="agentLoopFields"
    />
    <PluginCard
      :title="t('webSearchTitle')"
      :description="t('webSearchDescription')"
      :face="webSearch"
      :fields="webSearchFields"
      :secret-hint="webSearchHint"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import PluginCard, { type PluginField } from './PluginCard.vue'
import { translatePlugins } from './i18n.ts'
import { useSnapshot } from './use-snapshot.ts'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const plugins = ctx.get('pluginsSettings') as Context['pluginsSettings'] | undefined
if (plugins === undefined) throw new Error('vue settings: pluginsSettings is missing')

const t = (key: Parameters<typeof translatePlugins>[0]): string => translatePlugins(key)
const bash = plugins.bash.inject()
const agentLoop = plugins.agentLoop.inject()
const webSearch = plugins.webSearch.inject()
const webSearchState = useSnapshot(webSearch.hooks.webSearchCard)

const bashFields = computed((): PluginField[] => [
  { field: 'timeoutMs', label: t('bashTimeoutMs'), hint: t('bashTimeoutMsHint') },
  { field: 'maxOutputBytes', label: t('bashMaxOutputBytes'), hint: t('bashMaxOutputBytesHint') },
])
const agentLoopFields = computed((): PluginField[] => [
  { field: 'maxParallelToolCalls', label: t('agentLoopMaxParallel'), hint: t('agentLoopMaxParallelHint') },
])
const webSearchFields = computed((): PluginField[] => [
  { field: 'apiKey', label: t('webSearchApiKey'), hint: t('webSearchApiKeyHint'), secret: true },
  { field: 'baseURL', label: t('webSearchBaseUrl'), hint: t('webSearchBaseUrlHint') },
  { field: 'maxUses', label: t('webSearchMaxUses'), hint: t('webSearchMaxUsesHint') },
])
const webSearchHint = computed(() => (
  webSearchState.value.apiKeyConfigured ? t('webSearchApiKeySet') : t('webSearchApiKeyUnset')
))
</script>
