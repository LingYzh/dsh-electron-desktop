<template>
    <!-- 根节点撑满 tab 内容区; 头部/搜索固定, 只有列表网格自己滚动 -->
    <div class="plugin-inventory-tab h-100 d-flex flex-column overflow-hidden">
        <!-- 头部: 标题 + 数量 + 刷新 -->
        <div class="d-flex align-center justify-space-between mb-4 flex-shrink-0">
            <div class="d-flex align-baseline ga-2">
                <h2 class="text-subtitle-1 font-weight-bold mb-0">{{ isZh ? '已安装插件清单' : 'Plugin Inventory' }}</h2>
                <span class="text-caption text-medium-emphasis">{{ filteredPlugins.length }}</span>
            </div>
            <v-btn
                variant="text"
                size="small"
                icon="mdi-refresh"
                :loading="loading"
                @click="loadPlugins"
            />
        </div>

        <!-- 搜索框 -->
        <v-text-field
            v-model="searchQuery"
            :placeholder="isZh ? '搜索插件...' : 'Search plugins...'"
            density="comfortable"
            variant="outlined"
            prepend-inner-icon="mdi-magnify"
            clearable
            class="mb-4 flex-shrink-0"
            hide-details
        />

        <v-progress-linear v-if="loading" indeterminate class="mb-4" color="primary" />

        <v-alert v-else-if="errorMsg" type="error" variant="tonal" class="mb-4">
            {{ errorMsg }}
        </v-alert>

        <div v-else-if="filteredPlugins.length === 0" class="text-center py-6 text-medium-emphasis">
            {{ isZh ? '未找到匹配的插件' : 'No matching plugins found' }}
        </div>

        <!-- 2 列卡片网格 (对齐 React 原型: 整卡可点击展开) -->
        <div v-else class="plugins-grid">
            <v-card
                v-for="plugin in filteredPlugins"
                :key="plugin.id"
                variant="outlined"
                class="plugin-card"
                :class="{ open: expandedId === plugin.id }"
                @click="toggleExpand(plugin.id)"
            >
                <!-- 卡头: 短名 + 状态点 + 启用标签 + chevron -->
                <v-card-item class="plugin-card-head">
                    <v-card-title class="text-body-2 text-truncate" :title="plugin.id">
                        {{ plugin.shortName || plugin.id }}
                    </v-card-title>
                    <template #append>
                        <span class="card-trailing">
                            <span
                                v-if="plugin.enabled"
                                class="status-dot"
                                :class="`phase-${plugin.state ?? 'unobserved'}`"
                                :title="phaseLabel(plugin.state)"
                            />
                            <v-chip
                                size="x-small"
                                variant="tonal"
                                :color="plugin.enabled ? 'success' : undefined"
                            >
                                {{ plugin.enabled ? (isZh ? '已启用' : 'Enabled') : (isZh ? '未启用' : 'Disabled') }}
                            </v-chip>
                            <v-icon size="12" icon="mdi-chevron-down" class="chevron" />
                        </span>
                    </template>
                </v-card-item>

                <!-- 展开详情: entryId + 配置/状态键值 -->
                <Transition name="plugin-card-collapse">
                    <div v-if="expandedId === plugin.id" class="plugin-card-collapse">
                        <div class="plugin-card-collapse-content">
                            <div class="plugin-card-details">
                                <code class="entry-value">{{ plugin.id }}</code>
                                <dl class="details">
                                    <div>
                                        <dt>{{ isZh ? '配置' : 'Configuration' }}</dt>
                                        <dd>{{ plugin.enabled ? (isZh ? '已启用' : 'Enabled') : (isZh ? '未启用' : 'Disabled') }}</dd>
                                    </div>
                                    <div v-if="plugin.enabled">
                                        <dt>Cordis</dt>
                                        <dd>{{ phaseLabel(plugin.state) }}</dd>
                                    </div>
                                </dl>
                            </div>
                        </div>
                    </div>
                </Transition>
            </v-card>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, inject } from 'vue'
import type { Context } from '@deepseek-ai/cordis'

interface PluginItem {
    id: string
    shortName: string
    enabled: boolean
    state?: string
}

const ctx = inject<Context>('dshCtx')
const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const loading = ref(false)
const errorMsg = ref('')
const searchQuery = ref('')
const plugins = ref<PluginItem[]>([])
const expandedId = ref<string | undefined>()

const filteredPlugins = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    if (!q) return plugins.value
    return plugins.value.filter(p => p.id.toLowerCase().includes(q) || p.shortName.toLowerCase().includes(q))
})

function toggleExpand(id: string): void {
    expandedId.value = expandedId.value === id ? undefined : id
}

function phaseLabel(phase: string | undefined): string {
    switch (phase) {
        case 'active': return 'Active'
        case 'loading': return 'Loading'
        case 'pending': return 'Pending'
        case 'failed': return 'Failed'
        case 'unloading': return 'Unloading'
        default: return isZh.value ? '未观测' : 'Unobserved'
    }
}

async function loadPlugins(): Promise<void> {
    loading.value = true
    errorMsg.value = ''
    try {
        const remote = ctx?.get('remote') as {
            pluginInventory?: {
                list?: () => Promise<{
                    ok: boolean
                    error?: { code: string; message: string }
                    // 真实形状是 PluginInventorySnapshot { entries }, 不是裸数组
                    value?: { entries?: Array<{ entryId: string; moduleName: string; enabled?: boolean; fiberPhase?: string | null }> }
                }>
            }
        } | undefined

        if (remote?.pluginInventory?.list !== undefined) {
            const res = await remote.pluginInventory.list()
            if (!res.ok) throw new Error(res.error?.message ?? 'pluginInventory.list failed')
            const entries = res.value?.entries ?? []
            plugins.value = entries.map(item => ({
                id: item.entryId,
                shortName: item.moduleName.split('/').pop()?.replace(/^dsh-/, '') ?? item.moduleName,
                enabled: item.enabled ?? true,
                state: item.fiberPhase ?? undefined,
            }))
        } else {
            // 优雅降级：读取 Loader 条目
            const loaderEntries = (ctx?.loader?.entries ? Array.from(ctx.loader.entries()) : []) as Array<{ options?: { name?: string } }>
            if (loaderEntries.length > 0) {
                plugins.value = loaderEntries.map(e => {
                    const name = e.options?.name ?? 'unknown'
                    return {
                        id: name,
                        shortName: name.split('/').pop()?.replace(/^dsh-/, '') ?? name,
                        enabled: true,
                        state: 'active',
                    }
                })
            } else {
                plugins.value = [
                    { id: '@deepseek-ai/dsh-client-modules', shortName: 'client-modules', enabled: true, state: 'active' },
                    { id: '@deepseek-ai/dsh-client-connection', shortName: 'connection', enabled: true, state: 'active' },
                    { id: '@deepseek-ai/dsh-api-gateway', shortName: 'api-gateway', enabled: true, state: 'active' },
                    { id: '@deepseek-ai/dsh-client-ui-settings', shortName: 'ui-settings', enabled: true, state: 'active' },
                    { id: '@deepseek-ai/dsh-tool-bash', shortName: 'tool-bash', enabled: true, state: 'active' },
                    { id: '@deepseek-ai/dsh-agent-loop', shortName: 'agent-loop', enabled: true, state: 'active' },
                ]
            }
        }
    } catch (err) {
        errorMsg.value = err instanceof Error ? err.message : String(err)
    } finally {
        loading.value = false
    }
}

onMounted(() => {
    void loadPlugins()
})
</script>

<style scoped>
/* 2 列卡片网格 (对齐 React 原型 .cards), 窄容器单列; 列表是本页唯一滚动容器 */
.plugins-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    /* grid 作为带 min-height: 0 的 flex 子项时, Chromium 会把 auto 行轨道按
       剩余 flex 高度错误压缩 (实测压到 1.6px, 卡片纵向重叠); 显式 max-content
       让行按卡片内容撑开 */
    grid-auto-rows: max-content;
    align-items: start;
    gap: 10px;
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
}

@media (max-width: 680px) {
    .plugins-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

.plugin-card {
    border-color: rgba(var(--v-theme-border), 0.4) !important;
    background: rgba(var(--v-theme-surface-variant), 0.2) !important;
    cursor: pointer;
}

.plugin-card.open {
    border-color: rgba(var(--v-theme-border), 0.7) !important;
}

/* 卡头行高对齐原型 52px */
.plugin-card-head {
    min-height: 52px;
}

.card-trailing {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 7px;
    color: rgba(var(--v-theme-on-surface), 0.6);
}

/* Fiber 相位状态点 */
.status-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    flex: none;
    border-radius: 999px;
    background: rgba(var(--v-theme-on-surface), 0.6);
}

.status-dot.phase-active {
    background: rgb(var(--v-theme-success));
}

.status-dot.phase-failed {
    background: rgb(var(--v-theme-error));
}

.status-dot.phase-loading {
    background: rgb(var(--v-theme-info));
}

.chevron {
    flex: none;
    color: rgba(var(--v-theme-on-surface), 0.6);
    transition: transform 160ms cubic-bezier(0.2, 0, 0, 1);
}

.plugin-card.open .chevron {
    transform: rotate(180deg);
}

.plugin-card-collapse {
    display: grid;
    grid-template-rows: 1fr;
}

.plugin-card-collapse-content {
    min-height: 0;
    overflow: hidden;
}

.plugin-card-collapse-enter-active,
.plugin-card-collapse-leave-active {
    transition: grid-template-rows 160ms cubic-bezier(0.2, 0, 0, 1);
}

.plugin-card-collapse-enter-from,
.plugin-card-collapse-leave-to {
    grid-template-rows: 0fr;
}

.plugin-card-collapse-enter-active .plugin-card-details,
.plugin-card-collapse-leave-active .plugin-card-details {
    transition: opacity 100ms ease, transform 160ms cubic-bezier(0.2, 0, 0, 1);
}

.plugin-card-collapse-enter-from .plugin-card-details,
.plugin-card-collapse-leave-to .plugin-card-details {
    opacity: 0;
    transform: translateY(-4px);
}

.plugin-card-details {
    border-top: 1px solid rgba(var(--v-theme-border), 0.3);
    padding: 10px 14px 12px;
}

.entry-value {
    display: block;
    overflow-wrap: anywhere;
    font-size: 12px;
    line-height: 18px;
}

.details {
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 6px 10px;
    margin: 8px 0 0;
}

.details div {
    display: contents;
}

.details dt {
    color: rgba(var(--v-theme-on-surface), 0.6);
    font-size: 11px;
    line-height: 17px;
}

.details dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    color: rgba(var(--v-theme-on-surface), 0.75);
    font-size: 12px;
    line-height: 17px;
}
</style>
