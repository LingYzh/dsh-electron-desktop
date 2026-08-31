<template>
    <div class="models-section">
        <!-- 头部标题与说明 (对齐 docs 截图: 无右上角按钮) -->
        <h1 class="text-h6 font-weight-medium mb-1">{{ t('title') }}</h1>
        <p class="text-body-2 text-medium-emphasis mb-4">{{ t('intro') }}</p>

        <!-- 只读提示 -->
        <v-alert
            v-if="!state.writable && state.status === 'ready'"
            type="info"
            variant="tonal"
            density="compact"
            class="mb-3"
        >
            {{ t('readOnly') }}
        </v-alert>

        <!-- 错误与重试 -->
        <v-alert v-if="state.status === 'error'" type="error" variant="tonal" class="mb-4">
            {{ state.error ?? t('loadFailed') }}
            <template #append>
                <v-btn variant="text" size="small" @click="reload">{{ t('retry') }}</v-btn>
            </template>
        </v-alert>

        <!-- 保存成功反馈提示 -->
        <v-alert
            v-if="savedNotice"
            type="success"
            variant="tonal"
            density="compact"
            class="mb-3"
            closable
            @click:close="savedNotice = ''"
        >
            {{ savedNotice }}
        </v-alert>

        <!-- 仅首次加载 (还没有任何行) 时用进度条替换内容; 重载期间保持已渲染列表, 避免 Apply 后整页闪烁 -->
        <v-progress-linear
            v-if="(state.status === 'loading' || state.status === 'idle') && configuredRows.length === 0"
            indeterminate
            class="mb-4"
            color="primary"
        />

        <template v-else>
            <!-- 已配置提供商卡片列表: 一律折叠渲染 (含首启的 DeepSeek 行), 点铅笔展开 -->
            <div class="provider-cards-list d-flex flex-column ga-3">
                <div
                    v-for="row in configuredRows"
                    :key="row.entry.provider"
                    class="provider-row-card rounded-lg border overflow-hidden"
                    :class="{ 'card-expanded': editingProvider === row.entry.provider }"
                >
                    <!-- 卡片头部: 名称 + 灰色 route id + 描边 Custom 标签 + 凭据点 -->
                    <div class="row-head pa-3 d-flex align-center justify-space-between">
                        <div class="d-flex align-center ga-2 overflow-hidden">
                            <span
                                class="credential-dot flex-shrink-0"
                                :class="row.credential?.configured === true ? 'dot-configured' : 'dot-missing'"
                                :title="row.credential?.configured === true ? t('credentialConfigured') : t('credentialMissing')"
                            />
                            <span class="text-body-2 font-weight-medium">{{ row.entry.displayName }}</span>
                            <span class="text-caption text-medium-emphasis text-truncate">{{ row.entry.provider }}</span>
                            <span v-if="row.removable || row.entry.declared" class="custom-tag flex-shrink-0">
                                {{ isZh ? '自定义' : 'Custom' }}
                            </span>
                        </div>

                        <!-- 展开后隐藏 Edit 铅笔 (原型展开后仍显示, 此处优化) -->
                        <div class="d-flex align-center ga-1 flex-shrink-0">
                            <v-btn
                                v-if="editingProvider !== row.entry.provider"
                                icon="mdi-pencil-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                class="text-medium-emphasis"
                                :aria-label="t('edit')"
                                @click="toggleEdit(row)"
                            />
                            <v-btn
                                v-if="row.removable"
                                icon="mdi-delete-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                color="error"
                                :aria-label="t('remove')"
                                :disabled="!state.writable"
                                @click="openDelete(row)"
                            />
                        </div>
                    </div>

                    <Transition name="provider-collapse">
                        <div v-if="editingProvider === row.entry.provider" class="provider-collapse">
                            <div class="provider-collapse-content">
                                <div class="row-editor-body pa-4 border-t">
                                    <ProviderEditorCard
                                        :row="row"
                                        hide-title
                                        :writable="state.writable"
                                        @close="(changed) => closeEditor(changed)"
                                    />
                                </div>
                            </div>
                        </div>
                    </Transition>
                </div>
            </div>

            <!-- 底部添加区: 两种 add 卡互斥, 且与行编辑互斥 (对齐 React addBlock) -->
            <div class="mt-4">
                <!-- Add provider: 下拉选休眠 provider + 内联编辑器 -->
                <div v-if="addingProvider !== undefined" class="add-card pa-4 rounded-lg">
                    <div class="form-field mb-4">
                        <span class="field-label">{{ isZh ? '提供商' : 'Provider' }}</span>
                        <v-select
                            :model-value="addingProvider"
                            :items="addableRows"
                            item-title="entry.displayName"
                            item-value="entry.provider"
                            density="comfortable"
                            variant="outlined"
                            hide-details
                            @update:model-value="(v: string) => addingProvider = v"
                        />
                    </div>
                    <ProviderEditorCard
                        v-if="addingRow !== undefined"
                        :key="addingRow.entry.provider"
                        :row="addingRow"
                        hide-title
                        :writable="state.writable"
                        @close="(changed) => closeAdd(changed)"
                    />
                </div>

                <!-- Add a custom provider: 内联自定义表单 (对齐 custom-form 截图) -->
                <form v-else-if="addingCustom" class="add-card pa-4 rounded-lg" @submit.prevent="createCustomProvider">
                    <div class="d-flex align-center justify-space-between mb-3">
                        <span class="text-subtitle-1 font-weight-medium">{{ isZh ? '自定义提供商' : 'Custom provider' }}</span>
                        <v-btn icon="mdi-close" variant="text" size="x-small" type="button" @click="addingCustom = false" />
                    </div>

                    <div class="d-flex flex-column ga-4">
                        <div class="form-field">
                            <span class="field-label">Provider ID</span>
                            <v-text-field
                                v-model="newProviderId"
                                placeholder="acme-gateway"
                                density="comfortable"
                                variant="outlined"
                                :error-messages="newProviderIdError"
                                hide-details="auto"
                            />
                            <span class="field-hint">
                                {{ isZh ? '小写标识符, 在请求和凭据名中唯一标识该提供商。' : 'Lowercase identifier that uniquely names this provider in requests and as its credential name.' }}
                            </span>
                        </div>
                        <div class="form-field">
                            <span class="field-label">{{ isZh ? '显示名称' : 'Display name' }}</span>
                            <v-text-field
                                v-model="newDisplayName"
                                :placeholder="isZh ? '显示名称' : 'Display name'"
                                density="comfortable"
                                variant="outlined"
                                hide-details="auto"
                            />
                        </div>
                        <div class="form-field">
                            <span class="field-label">Base URL</span>
                            <v-text-field
                                v-model="newBaseURL"
                                placeholder="https://gateway.example/v1"
                                density="comfortable"
                                variant="outlined"
                                hide-details="auto"
                            />
                        </div>
                        <div class="form-field">
                            <span class="field-label">{{ isZh ? 'API 协议' : 'API protocol' }}</span>
                            <v-select
                                v-model="newProtocol"
                                :items="protocolChoices"
                                density="comfortable"
                                variant="outlined"
                                hide-details="auto"
                            />
                        </div>
                        <div class="form-field">
                            <span class="field-label">API key</span>
                            <v-text-field
                                v-model="newApiKey"
                                :placeholder="isZh ? '输入你的 API key' : 'Enter your API key'"
                                type="password"
                                density="comfortable"
                                variant="outlined"
                                hide-details="auto"
                            />
                        </div>
                    </div>

                    <div class="d-flex align-center justify-end ga-3 mt-4">
                        <v-btn variant="text" size="small" class="text-none" type="button" @click="addingCustom = false">
                            {{ t('cancel') }}
                        </v-btn>
                        <v-btn
                            color="primary"
                            size="small"
                            class="text-none"
                            type="submit"
                            :loading="creatingCustom"
                            :disabled="!canCreateCustom"
                        >
                            {{ isZh ? '创建并应用' : 'Create' }}
                        </v-btn>
                    </div>
                </form>

                <!-- 两个等宽添加按钮: 布局参考原型, 样式用 vuetify 原生 tonal -->
                <div v-else class="d-flex flex-wrap ga-3">
                    <v-btn
                        variant="tonal"
                        height="44"
                        class="flex-1-1 text-none"
                        prepend-icon="mdi-plus"
                        :disabled="addableRows.length === 0 || !state.writable"
                        @click="startAddProvider"
                    >
                        {{ isZh ? '添加提供商' : 'Add provider' }}
                    </v-btn>
                    <v-btn
                        variant="tonal"
                        height="44"
                        class="flex-1-1 text-none"
                        prepend-icon="mdi-plus"
                        :disabled="!state.writable"
                        @click="startAddCustom"
                    >
                        {{ isZh ? '添加自定义提供商' : 'Add a custom provider' }}
                    </v-btn>
                </div>
            </div>
        </template>

        <!-- 删除确认弹窗 -->
        <v-dialog v-model="deleteOpen" max-width="480">
            <v-card v-if="deleteTarget !== undefined" class="pa-4 rounded-lg">
                <v-card-title class="text-h6 px-0 pt-0">
                    {{ interpolate(t('deleteTitle'), { provider: deleteTarget.entry.displayName }) }}
                </v-card-title>
                <v-card-text class="px-0 py-2">
                    {{ interpolate(t('deleteDescriptionWithCredential'), { provider: deleteTarget.entry.displayName }) }}
                </v-card-text>
                <v-card-actions class="px-0 pb-0 pt-3">
                    <v-spacer />
                    <v-btn variant="text" size="small" class="text-none" @click="deleteOpen = false">
                        {{ t('cancel') }}
                    </v-btn>
                    <v-btn color="error" size="small" class="text-none" :loading="deleting" @click="confirmDelete">
                        {{ interpolate(t('deleteConfirm'), { provider: deleteTarget.entry.displayName }) }}
                    </v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, inject, onMounted } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import { interpolate } from './copy.ts'
import { translateModels } from './i18n.ts'
import { deriveKeyRef } from './provider-key.ts'
import { useSnapshot } from './use-snapshot.ts'
import ProviderEditorCard from './ProviderEditorCard.vue'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const models = ctx.get('modelsSettings') as Context['modelsSettings'] | undefined
if (models === undefined) throw new Error('vue settings: modelsSettings is missing')

const state = useSnapshot(models.store)
const t = (key: Parameters<typeof translateModels>[0]): string => translateModels(key)

const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

type ProviderRow = (typeof state.value.rows)[number]

const protocolChoices = [
    { value: 'openai-completions', title: 'OpenAI Chat' },
    { value: 'openai-responses', title: 'OpenAI Responses' },
    { value: 'anthropic-messages', title: 'Anthropic Messages' },
]

// ---- 行列表 (对齐 React ModelsSection: 只渲染 configured 行) ----

const configuredRows = computed(() => state.value.rows.filter(row => row.configured))

// ---- 行编辑 (一次只开一张卡) ----

const editingProvider = ref<string | undefined>()
const savedNotice = ref('')

function toggleEdit(row: ProviderRow): void {
    if (editingProvider.value === row.entry.provider) {
        editingProvider.value = undefined
        return
    }
    editingProvider.value = row.entry.provider
    addingProvider.value = undefined
    addingCustom.value = false
}

function closeEditor(changed: boolean): void {
    editingProvider.value = undefined
    if (changed) {
        savedNotice.value = isZh.value ? '已保存' : 'Saved'
    }
}

// ---- Add provider (下拉选休眠 provider + 内联编辑器) ----

const addingProvider = ref<string | undefined>()

const addableRows = computed(() => {
    // 默认提供商 (configured && !removable, 如 deepseek-official) 已存在时,
    // 同名 catalog 休眠项 (如 pi-ai 的 deepseek) 不再可选 —— 修复原型只判 !configured 的重复添加 bug
    const taken = new Set(
        state.value.rows
            .filter(row => row.configured && !row.removable)
            .flatMap(row => [row.entry.provider.toLowerCase(), row.entry.displayName.toLowerCase()]),
    )
    return state.value.rows.filter(row =>
        !row.configured
        && row.entry.settingsNs !== ''
        && !taken.has(row.entry.provider.toLowerCase())
        && !taken.has(row.entry.displayName.toLowerCase()))
})

const addingRow = computed(() => addableRows.value.find(row => row.entry.provider === addingProvider.value))

function startAddProvider(): void {
    const first = addableRows.value[0]
    if (first === undefined) return
    editingProvider.value = undefined
    addingCustom.value = false
    addingProvider.value = first.entry.provider
}

function closeAdd(changed: boolean): void {
    addingProvider.value = undefined
    if (changed) {
        savedNotice.value = isZh.value ? '已成功添加提供商' : 'Provider added'
    }
}

// ---- Add a custom provider (内联自定义表单) ----

const addingCustom = ref(false)
const newProviderId = ref('')
const newDisplayName = ref('')
const newBaseURL = ref('')
const newProtocol = ref('openai-completions')
const newApiKey = ref('')
const creatingCustom = ref(false)

const newProviderIdError = computed(() => {
    if (!newProviderId.value) return ''
    if (!/^[a-z][a-z0-9-_]*$/.test(newProviderId.value)) {
        return isZh.value ? '必须以小写字母开头，只含字母数字短横线' : 'Must start with lowercase letter'
    }
    return ''
})

const canCreateCustom = computed(() => {
    return newProviderId.value.length > 0 && newProviderIdError.value === '' && newBaseURL.value.length > 0
})

function startAddCustom(): void {
    editingProvider.value = undefined
    addingProvider.value = undefined
    addingCustom.value = true
}

async function createCustomProvider(): Promise<void> {
    if (!canCreateCustom.value) return
    creatingCustom.value = true
    try {
        const connection = ctx?.get('connection') as {
            api?: { settings?: { mutate?: (p: unknown) => Promise<{ result: { ok: boolean; error?: { message: string } } }> } }
        } | undefined

        if (connection?.api?.settings?.mutate === undefined) {
            throw new Error(isZh.value ? '设置服务不可用' : 'Settings service unavailable')
        }

        const route = newProviderId.value.trim()
        const refName = deriveKeyRef(route)
        const profile = {
            displayName: newDisplayName.value.trim() || route,
            baseURL: newBaseURL.value.trim(),
            api: newProtocol.value,
            apiKeyEnv: refName,
        }

        const mutateRes = await connection.api.settings.mutate({
            ns: 'llm-pi-ai',
            ops: [{ op: 'set', path: ['providers', route], value: profile }],
        })

        if (!mutateRes.result.ok) {
            throw new Error(mutateRes.result.error?.message ?? 'Failed to mutate')
        }

        if (newApiKey.value.trim().length > 0 && models?.writeCredential) {
            await models.writeCredential(refName, newApiKey.value.trim())
        }

        addingCustom.value = false
        newProviderId.value = ''
        newDisplayName.value = ''
        newBaseURL.value = ''
        newApiKey.value = ''
        savedNotice.value = isZh.value ? `已成功添加并创建 ${route}` : `Successfully created ${route}`
        await models.load()
    } catch (err) {
        savedNotice.value = err instanceof Error ? err.message : String(err)
    } finally {
        creatingCustom.value = false
    }
}

// ---- 删除 ----

const deleteOpen = ref(false)
const deleteTarget = ref<ProviderRow | undefined>()
const deleting = ref(false)

function openDelete(row: ProviderRow): void {
    deleteTarget.value = row
    deleteOpen.value = true
}

async function confirmDelete(): Promise<void> {
    const row = deleteTarget.value
    if (row === undefined) return
    deleting.value = true
    const error = await models.removeProvider({
        settingsNs: row.entry.settingsNs,
        settingsPath: row.entry.settingsPath,
        ...row.apiKeyEnv !== undefined ? { credentialRef: row.apiKeyEnv } : {},
    })
    deleting.value = false
    if (error !== undefined) return
    deleteOpen.value = false
    // 删除后行直接从列表消失即为反馈, 不再显示横幅
}

onMounted(() => {
    if (state.value.status === 'idle') void models.load()
})

function reload(): void {
    void models.load()
}
</script>

<style scoped>
.models-section {
    max-width: 680px;
}

.provider-row-card {
    background-color: rgba(var(--v-theme-surface-variant), 0.2);
    border-color: rgba(var(--v-theme-border), 0.4) !important;
    transition: background-color 0.2s ease, border-color 0.2s ease;
}

.provider-row-card.card-expanded {
    background-color: rgba(var(--v-theme-surface-variant), 0.35);
    border-color: rgba(var(--v-theme-primary), 0.4) !important;
}

.add-card {
    background: rgba(var(--v-theme-surface-variant), 0.3);
}

.row-editor-body {
    border-top-color: rgba(var(--v-theme-border), 0.3) !important;
}

.provider-collapse {
    display: grid;
    grid-template-rows: 1fr;
}

.provider-collapse-content {
    min-height: 0;
    overflow: hidden;
}

.provider-collapse-enter-active,
.provider-collapse-leave-active {
    transition: grid-template-rows 180ms cubic-bezier(0.2, 0, 0, 1);
}

.provider-collapse-enter-from,
.provider-collapse-leave-to {
    grid-template-rows: 0fr;
}

.provider-collapse-enter-active .row-editor-body,
.provider-collapse-leave-active .row-editor-body {
    transition: opacity 120ms ease, transform 180ms cubic-bezier(0.2, 0, 0, 1);
}

.provider-collapse-enter-from .row-editor-body,
.provider-collapse-leave-to .row-editor-body {
    opacity: 0;
    transform: translateY(-4px);
}

/* 凭据状态点: 实心, 绿色已配置/红色缺失 */
.credential-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
}

.dot-configured {
    background-color: #3b873e;
}

.dot-missing {
    background-color: #e05757;
}

/* Custom 描边小标签 (照 React .rowTag) */
.custom-tag {
    padding: 1px 6px;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
    border-radius: 4px;
    font-size: 11px;
    line-height: 16px;
    color: rgba(var(--v-theme-on-surface), 0.65);
}

/* label 在输入框上方的表单字段 (对齐 custom-form 截图) */
.form-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.field-label {
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    color: rgba(var(--v-theme-on-surface), 0.75);
}

.field-hint {
    font-size: 12px;
    line-height: 18px;
    color: rgba(var(--v-theme-on-surface), 0.5);
}

</style>
