<template>
    <v-dialog
        v-model="modelValue"
        max-width="900"
        transition="dialog-transition"
        class="claude-settings-dialog"
    >
        <v-card class="settings-card rounded-xl overflow-hidden d-flex flex-column" height="75vh">
            <!-- 弹窗顶栏: 纯文本标题 + 关闭 (打开配置文件在 General 页, 此处不重复) -->
            <div class="settings-modal-header d-flex align-center justify-space-between px-6 py-4 border-b flex-shrink-0">
                <span class="text-h6 font-weight-medium">{{ isZh ? '设置' : 'Settings' }}</span>
                <v-btn
                    icon="mdi-close"
                    variant="text"
                    size="small"
                    density="comfortable"
                    @click="modelValue = false"
                />
            </div>

            <!-- 弹窗主体分栏：左侧垂直导航 + 右侧设置内容 -->
            <div class="settings-modal-body d-flex flex-grow-1 overflow-hidden">
                <!-- 左侧导航：justify-start 确保按钮紧凑排列在顶部，不被拉伸 -->
                <div class="settings-nav-pane border-e pa-4 d-flex flex-column justify-start ga-2 flex-shrink-0" style="width: 190px;">
                    <v-btn
                        v-for="tab in tabs"
                        :key="tab.id"
                        block
                        variant="text"
                        rounded="lg"
                        height="40"
                        class="nav-tab-btn justify-start text-none px-3 font-weight-medium flex-grow-0"
                        :class="{ 'active-tab': activeTab === tab.id }"
                        :prepend-icon="tab.icon"
                        @click="activeTab = tab.id"
                    >
                        {{ tab.label }}
                    </v-btn>
                </div>

                <!-- 右侧内容滚动区: plugins 页由内部列表自滚, pane 不滚 (避免嵌套双滚动条) -->
                <div
                    class="settings-content-pane flex-grow-1 pa-6"
                    :class="activeTab === 'plugins' ? 'overflow-hidden' : 'overflow-y-auto'"
                >
                    <GeneralSettings v-if="activeTab === 'general'" />
                    <ModelsPage v-else-if="activeTab === 'models'" />
                    <PluginsPage v-else-if="activeTab === 'plugins'" />
                    <AgentPresetsPage v-else-if="activeTab === 'presets'" />
                </div>
            </div>
        </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import GeneralSettings from '@deepseek-ai/dsh-client-ui-vue-settings/src/GeneralSettings.vue'
import ModelsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/ModelsPage.vue'
import PluginsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/PluginsPage.vue'
import AgentPresetsPage from '@deepseek-ai/dsh-client-ui-vue-settings/src/AgentPresetsPage.vue'

const modelValue = defineModel<boolean>({ default: false })

const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const activeTab = ref<'general' | 'models' | 'plugins' | 'presets'>('general')

const tabs = computed(() => [
    { id: 'general' as const, label: isZh.value ? '通用' : 'General', icon: 'mdi-tune-variant' },
    { id: 'models' as const, label: isZh.value ? '模型' : 'Models', icon: 'mdi-cube-outline' },
    { id: 'plugins' as const, label: isZh.value ? '插件' : 'Plugins', icon: 'mdi-puzzle-outline' },
    { id: 'presets' as const, label: isZh.value ? 'Agent 预设' : 'Agent presets', icon: 'mdi-robot-outline' },
])
</script>

<style scoped>
.settings-card {
    background: rgb(var(--v-theme-surface)) !important;
    border: 1px solid rgba(var(--v-theme-border), 0.5) !important;
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.4) !important;
}

.settings-modal-header {
    border-bottom-color: rgba(var(--v-theme-border), 0.3) !important;
}

.settings-nav-pane {
    background: rgba(var(--v-theme-surface-variant), 0.35);
    border-right-color: rgba(var(--v-theme-border), 0.3) !important;
}

.nav-tab-btn {
    height: 40px !important;
    min-height: 40px !important;
    max-height: 40px !important;
}

.active-tab {
    background: rgba(var(--v-theme-primary), 0.12) !important;
    color: rgb(var(--v-theme-primary)) !important;
}
</style>
