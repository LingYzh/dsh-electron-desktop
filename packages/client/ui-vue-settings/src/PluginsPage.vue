<template>
    <!-- 根节点撑满弹窗内容 pane (pane 对 plugins 页不滚), 由 tab 内容区自己滚动 -->
    <div class="h-100 d-flex flex-column overflow-hidden">
        <div class="d-flex align-center justify-space-between mb-2 flex-shrink-0">
            <h1 class="text-h5 font-weight-medium mb-0">{{ t('title') }}</h1>
            <v-tabs v-model="subTab" color="primary" density="compact">
                <v-tab value="cards" class="text-none">{{ isZh ? '插件配置' : 'Configuration' }}</v-tab>
                <v-tab value="inventory" class="text-none">{{ isZh ? '已加载清单' : 'Inventory' }}</v-tab>
            </v-tabs>
        </div>
        <p class="text-body-2 text-medium-emphasis mb-4 flex-shrink-0">{{ t('intro') }}</p>

        <!-- v-tabs-window 提供 tab 切换过渡动画 -->
        <v-tabs-window v-model="subTab" class="flex-1-1 overflow-hidden">
            <v-tabs-window-item value="cards" class="h-100 overflow-y-auto">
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
            </v-tabs-window-item>

            <v-tabs-window-item value="inventory" class="h-100 overflow-hidden">
                <PluginInventoryTab/>
            </v-tabs-window-item>
        </v-tabs-window>
    </div>
</template>

<script setup lang="ts">
import {ref, computed, inject} from 'vue'
import type {Context} from '@deepseek-ai/cordis'
import PluginCard, {type PluginField} from './PluginCard.vue'
import PluginInventoryTab from './PluginInventoryTab.vue'
import {translatePlugins} from './i18n.ts'
import {useSnapshot} from './use-snapshot.ts'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const plugins = ctx.get('pluginsSettings') as Context['pluginsSettings'] | undefined
if (plugins === undefined) throw new Error('vue settings: pluginsSettings is missing')

const subTab = ref<'cards' | 'inventory'>('cards')
const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const t = (key: Parameters<typeof translatePlugins>[0]): string => translatePlugins(key)
const bash = plugins.bash.inject()
const agentLoop = plugins.agentLoop.inject()
const webSearch = plugins.webSearch.inject()
const webSearchState = useSnapshot(webSearch.hooks.webSearchCard)

const bashFields = computed((): PluginField[] => [
    {field: 'timeoutMs', label: t('bashTimeoutMs'), hint: t('bashTimeoutMsHint')},
    {field: 'maxOutputBytes', label: t('bashMaxOutputBytes'), hint: t('bashMaxOutputBytesHint')},
])
const agentLoopFields = computed((): PluginField[] => [
    {field: 'maxParallelToolCalls', label: t('agentLoopMaxParallel'), hint: t('agentLoopMaxParallelHint')},
])
const webSearchFields = computed((): PluginField[] => [
    {field: 'apiKey', label: t('webSearchApiKey'), hint: t('webSearchApiKeyHint'), secret: true},
    {field: 'baseURL', label: t('webSearchBaseUrl'), hint: t('webSearchBaseUrlHint')},
    {field: 'maxUses', label: t('webSearchMaxUses'), hint: t('webSearchMaxUsesHint')},
])
const webSearchHint = computed(() => (
    webSearchState.value.apiKeyConfigured ? t('webSearchApiKeySet') : t('webSearchApiKeyUnset')
))
</script>

<style scoped>
/* v-window__container 默认 height: inherit —— inherit 继承的是父级 height 属性的
   计算值 (auto), 而非 flex 解析出的 used size, 会让 h-100 链断裂导致内容被裁且
   无法滚动; 覆盖为 100% 让百分比沿 flex 确定尺寸正常解析 */
:deep(.v-window__container) {
    height: 100%;
}
</style>
