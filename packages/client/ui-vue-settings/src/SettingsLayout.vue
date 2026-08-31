<template>
    <v-container class="py-6" max-width="880">
        <div class="d-flex align-center justify-space-between mb-2">
            <v-tabs :model-value="tab" color="primary" @update:model-value="onTab">
                <v-tab value="general">{{ isZh ? '通用' : 'General' }}</v-tab>
                <v-tab value="models">{{ modelsNav }}</v-tab>
                <v-tab value="plugins">{{ pluginsNav }}</v-tab>
                <v-tab value="presets">{{ isZh ? 'Agent 预设' : 'Agent presets' }}</v-tab>
            </v-tabs>
        </div>
        <v-divider class="mb-4 border-opacity-25"/>
        <v-alert v-if="pageError !== undefined" type="error" class="mb-4">{{ pageError }}</v-alert>
        <router-view v-else/>
    </v-container>
</template>

<script setup lang="ts">
import {computed, onErrorCaptured, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {translateModels, translatePlugins} from './i18n.ts'

const route = useRoute()
const router = useRouter()

const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const modelsNav = computed(() => translateModels('nav'))
const pluginsNav = computed(() => translatePlugins('nav'))

const tab = computed(() => {
    if (route.path.includes('/plugins')) return 'plugins'
    if (route.path.includes('/presets')) return 'presets'
    if (route.path.includes('/general')) return 'general'
    return 'models'
})

const pageError = ref<string | undefined>()
onErrorCaptured((error) => {
    pageError.value = error instanceof Error ? error.message : String(error)
    return false
})

function onTab(value: unknown): void {
    if (value === 'general' || value === 'models' || value === 'plugins' || value === 'presets') {
        void router.push(`/settings/${value}`)
    }
}
</script>
