<template>
    <section class="model-list-editor mt-4">
        <div class="d-flex flex-wrap align-start justify-space-between ga-3 mb-3">
            <div>
                <span class="text-caption font-weight-bold text-medium-emphasis text-uppercase tracking-wider">
                    {{ isZh ? '模型目录' : 'Models catalog' }}
                </span>
                <p class="text-caption text-medium-emphasis mb-0 mt-1">
                    {{ catalogHint }}
                </p>
            </div>
            <v-chip size="small" variant="tonal" color="secondary">
                {{ sourceLabel }}
            </v-chip>
        </div>

        <div class="model-discovery-status">
            <div class="model-action-groups mb-3">
                <div class="model-action-group">
                    <span class="model-action-label">{{ isZh ? '来源' : 'Sources' }}</span>
                    <v-btn
                        v-if="supportsEndpointDiscovery"
                        variant="tonal"
                        size="small"
                        color="secondary"
                        prepend-icon="mdi-cloud-search-outline"
                        :loading="fetchingEndpoint"
                        @click="discoverEndpointModels"
                    >
                        {{ isZh ? '获取端点模型' : 'Get endpoint models' }}
                    </v-btn>
                    <v-btn
                        v-if="supportsBuiltinCatalog"
                        variant="tonal"
                        size="small"
                        prepend-icon="mdi-backup-restore"
                        :disabled="usingDefaultModels"
                        @click="restoreBuiltinModels"
                    >
                        {{ isZh ? '恢复默认模型' : 'Restore default models' }}
                    </v-btn>
                </div>
                <div class="model-action-group">
                    <span class="model-action-label">{{ isZh ? '目录' : 'Catalog' }}</span>
                    <v-btn
                        variant="outlined"
                        size="small"
                        prepend-icon="mdi-plus"
                        @click="addBlankModel"
                    >
                        {{ isZh ? '添加模型' : 'Add model' }}
                    </v-btn>
                    <v-menu>
                        <template #activator="{ props: menuProps }">
                            <v-btn
                                v-bind="menuProps"
                                variant="outlined"
                                size="small"
                                prepend-icon="mdi-playlist-plus"
                            >
                                {{ isZh ? '批量添加模型' : 'Add models in bulk' }}
                            </v-btn>
                        </template>
                        <v-list density="compact">
                            <v-list-item
                                v-if="supportsBuiltinCatalog"
                                :title="isZh ? '从本地列表添加' : 'Add local list'"
                                prepend-icon="mdi-database-outline"
                                @click="addAllModels('builtin')"
                            />
                            <v-list-item
                                v-if="supportsEndpointDiscovery"
                                :title="isZh ? '从端点列表添加' : 'Add endpoint list'"
                                :disabled="endpointCandidates.length === 0"
                                prepend-icon="mdi-cloud-download-outline"
                                @click="addAllModels('endpoint')"
                            />
                        </v-list>
                    </v-menu>
                </div>
            </div>

            <p v-if="supportsEndpointDiscovery" class="text-caption text-medium-emphasis mb-3">
                {{ endpointHint }}
            </p>

            <v-alert
                v-if="fetchError"
                type="warning"
                variant="tonal"
                density="compact"
                class="mb-3"
                closable
                @click:close="fetchError = ''"
            >
                {{ fetchError }}
            </v-alert>
        </div>

        <div v-if="loadingBuiltin" class="empty-hint pa-4 text-center border rounded-lg">
            <span class="text-caption text-medium-emphasis">
                {{ isZh ? '正在读取本地内置目录…' : 'Loading the local built-in catalog…' }}
            </span>
        </div>

        <div v-else-if="activeModels.length === 0" class="empty-hint pa-4 text-center border rounded-lg">
            <span class="text-caption text-medium-emphasis">
                {{ emptyHint }}
            </span>
        </div>

        <div v-else class="d-flex flex-column ga-3">
            <div
                v-for="(model, index) in activeModels"
                :key="`${model.id}:${index}`"
                class="model-row-card pa-3 rounded-lg border"
            >
                <div class="d-flex align-center justify-space-between mb-2">
                    <span class="text-body-2 font-weight-bold">{{ model.id || (isZh ? '未定义模型 ID' : 'Unnamed model') }}</span>
                    <v-btn
                        icon="mdi-delete-outline"
                        variant="text"
                        size="x-small"
                        color="error"
                        :aria-label="isZh ? '删除模型' : 'Remove model'"
                        @click="removeModel(index)"
                    />
                </div>
                <v-row dense>
                    <v-col cols="12" sm="6">
                        <v-combobox
                            :items="modelChoices"
                            :label="isZh ? '模型 ID' : 'Model ID'"
                            :model-value="model.id"
                            :placeholder="isZh ? '输入或选择模型 ID' : 'Type or choose a model ID'"
                            item-title="title"
                            item-value="value"
                            density="compact"
                            variant="outlined"
                            hide-details
                            @update:model-value="selectModel(index, $event)"
                        />
                    </v-col>
                    <v-col cols="12" sm="6">
                        <v-text-field
                            :label="isZh ? '显示名称' : 'Display name'"
                            :model-value="model.name"
                            placeholder="e.g. DeepSeek V3"
                            density="compact"
                            variant="outlined"
                            hide-details
                            @update:model-value="updateModel(index, 'name', $event)"
                        />
                    </v-col>
                    <v-col cols="6">
                        <v-text-field
                            :label="isZh ? '上下文窗口' : 'Context window'"
                            :model-value="model.contextWindow"
                            placeholder="e.g. 64K, 128K, 1M"
                            density="compact"
                            variant="outlined"
                            hide-details
                            @update:model-value="updateModel(index, 'contextWindow', $event)"
                        />
                    </v-col>
                    <v-col cols="6">
                        <v-text-field
                            :label="isZh ? '最大输出 Token' : 'Max output tokens'"
                            :model-value="model.maxTokens"
                            placeholder="e.g. 8K"
                            density="compact"
                            variant="outlined"
                            hide-details
                            @update:model-value="updateModel(index, 'maxTokens', $event)"
                        />
                    </v-col>
                </v-row>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'

/** One editable model profile field. */
export interface ModelEntry {
    id: string
    name?: string
    contextWindow?: string | number
    maxTokens?: string | number
}

/** One candidate that a model discovery source returned. */
interface ModelCandidate {
    id: string
    name?: string
    contextWindow?: number
    maxTokens?: number
}

type CandidateSource = 'builtin' | 'endpoint'

const props = defineProps<{
    provider: string
    settingsNs: string
    baseURL?: string
    apiKey?: string
    apiProtocol?: string
    supportsBuiltinCatalog: boolean
    supportsEndpointDiscovery: boolean
}>()

const models = defineModel<ModelEntry[]>({ default: () => [] })
const usingDefaultModels = defineModel<boolean>('usingDefaultModels', { default: false })

const ctx = inject<Context>('dshCtx')
const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const builtinCandidates = ref<ModelCandidate[]>([])
const endpointCandidates = ref<ModelCandidate[]>([])
const loadingBuiltin = ref(false)
const fetchingEndpoint = ref(false)
const fetchError = ref('')

const activeModels = computed<ModelEntry[]>(() => {
    if (usingDefaultModels.value && builtinCandidates.value.length > 0) {
        return builtinCandidates.value.map(candidateToEntry)
    }
    return models.value
})

const modelChoices = computed(() => [
    ...builtinCandidates.value.length === 0 ? [] : [{ type: 'subheader', title: isZh.value ? '本地内置目录' : 'Local built-in catalog' }],
    ...builtinCandidates.value.map(candidate => ({
        title: candidate.name === undefined ? candidate.id : `${candidate.name} (${candidate.id})`,
        value: candidate.id,
    })),
    ...endpointCandidates.value.length === 0 ? [] : [{ type: 'subheader', title: isZh.value ? '已获取的端点模型' : 'Fetched endpoint models' }],
    ...endpointCandidates.value.map(candidate => ({
        title: candidate.name === undefined ? candidate.id : `${candidate.name} (${candidate.id})`,
        value: candidate.id,
    })),
])

const sourceLabel = computed(() => usingDefaultModels.value
    ? (isZh.value ? '当前目录：本地内置' : 'Current catalog: local built-in')
    : (isZh.value ? '当前目录：自定义草稿' : 'Current catalog: custom draft'))

const catalogHint = computed(() => usingDefaultModels.value
    ? (isZh.value
        ? '默认目录只在应用时读取；编辑目录会创建当前 Provider 的草稿。'
        : 'The default catalog is inherited until Apply; editing creates this provider’s draft.')
    : (isZh.value
        ? '此目录仅保存在当前草稿中，点击应用后才会写入设置。'
        : 'This catalog stays in the current draft until you click Apply.'))

const endpointHint = computed(() => endpointCandidates.value.length > 0
    ? (isZh.value
        ? `已缓存 ${endpointCandidates.value.length} 个端点候选；它们尚未加入模型目录。`
        : `${endpointCandidates.value.length} endpoint candidates are cached; none were added to the catalog.`)
    : (isZh.value
        ? '尚未获取端点列表；获取成功后可在模型选择器或批量添加中使用。'
        : 'No endpoint list has been fetched yet. Fetch it to use endpoint candidates in the selector or bulk add.'))

const emptyHint = computed(() => usingDefaultModels.value
    ? (isZh.value ? '本地内置目录没有可显示的模型。' : 'The local built-in catalog has no models to show.')
    : (isZh.value ? '自定义目录为空。添加模型，或从已获取的端点列表批量添加。' : 'The custom catalog is empty. Add a model or bulk-add fetched endpoint models.'))

/** Clone an advisory candidate into the editable provider configuration. */
function candidateToEntry(candidate: ModelCandidate): ModelEntry {
    return {
        id: candidate.id,
        ...candidate.name === undefined ? {} : { name: candidate.name },
        ...candidate.contextWindow === undefined ? {} : { contextWindow: candidate.contextWindow },
        ...candidate.maxTokens === undefined ? {} : { maxTokens: candidate.maxTokens },
    }
}

/** Copy a model directory before local edits may mutate it. */
function cloneModels(entries: readonly ModelEntry[]): ModelEntry[] {
    return entries.map(entry => ({ ...entry }))
}

/** Obtain the injected wire method without coupling this component to a transport implementation. */
function discoverMethod(): ((payload: {
    settingsNs: string
    source: CandidateSource
    provider: string
    baseURL?: string
    api?: string
    apiKey?: string
}) => Promise<{
    result: { ok: boolean; value?: { models: ModelCandidate[] }; error?: { message: string } }
}>) {
    const connection = ctx?.get('connection') as {
        api?: { llm?: { discoverModels?: (payload: {
            settingsNs: string
            source: CandidateSource
            provider: string
            baseURL?: string
            api?: string
            apiKey?: string
        }) => Promise<{
            result: { ok: boolean; value?: { models: ModelCandidate[] }; error?: { message: string } }
        }> } }
    } | undefined
    const discover = connection?.api?.llm?.discoverModels
    if (discover === undefined) {
        throw new Error(isZh.value ? '当前连接未提供模型发现服务' : 'The current connection does not provide model discovery')
    }
    return discover
}

/** Read one source and retain its candidates only in this editor instance. */
async function discover(source: CandidateSource): Promise<ModelCandidate[]> {
    const result = await discoverMethod()({
        settingsNs: props.settingsNs,
        source,
        provider: props.provider,
        ...source === 'endpoint' ? { baseURL: props.baseURL?.trim() } : {},
        ...props.apiProtocol === undefined || props.apiProtocol.length === 0 ? {} : { api: props.apiProtocol },
        ...props.apiKey === undefined || props.apiKey.length === 0 ? {} : { apiKey: props.apiKey },
    })
    if (!result.result.ok || result.result.value === undefined) {
        throw new Error(result.result.error?.message ?? 'Model discovery was rejected')
    }
    return result.result.value.models
}

/** Load the local catalog as a read-only default directory and selector source. */
async function loadBuiltinModels(): Promise<void> {
    if (!props.supportsBuiltinCatalog) return
    loadingBuiltin.value = true
    try {
        builtinCandidates.value = await discover('builtin')
    } catch (error: unknown) {
        fetchError.value = error instanceof Error ? error.message : String(error)
    } finally {
        loadingBuiltin.value = false
    }
}

/** Validate the user-entered endpoint before issuing a request. */
function endpointUrl(): string | undefined {
    const raw = props.baseURL?.trim()
    if (raw === undefined || raw.length === 0) return undefined
    try {
        const url = new URL(raw)
        return url.protocol === 'http:' || url.protocol === 'https:' ? raw : undefined
    } catch {
        return undefined
    }
}

/** Fetch endpoint candidates without modifying the provider model directory. */
async function discoverEndpointModels(): Promise<void> {
    if (endpointUrl() === undefined) {
        fetchError.value = isZh.value
            ? '请先填写有效的 Base URL（http 或 https）再获取端点模型。'
            : 'Enter a valid http or https Base URL before getting endpoint models.'
        return
    }
    fetchingEndpoint.value = true
    fetchError.value = ''
    try {
        endpointCandidates.value = await discover('endpoint')
        if (endpointCandidates.value.length === 0) {
            fetchError.value = isZh.value ? '端点未返回任何可用模型。' : 'The endpoint returned no available models.'
        }
    } catch (error: unknown) {
        fetchError.value = error instanceof Error ? error.message : String(error)
    } finally {
        fetchingEndpoint.value = false
    }
}

/** Start a custom draft while retaining every model the user is currently viewing. */
function beginCustomDraft(): void {
    if (!usingDefaultModels.value) return
    models.value = cloneModels(activeModels.value)
    usingDefaultModels.value = false
}

/** Restore adapter defaults in the editor; the parent persists this as `unset models`. */
function restoreBuiltinModels(): void {
    models.value = []
    usingDefaultModels.value = true
}

/** Add an empty model form to the custom draft. */
function addBlankModel(): void {
    beginCustomDraft()
    models.value = [...models.value, { id: '', name: '', contextWindow: '', maxTokens: '' }]
}

/** Remove one model after materializing the default catalog, if needed. */
function removeModel(index: number): void {
    beginCustomDraft()
    models.value = models.value.filter((_, current) => current !== index)
}

/** Update one field while preserving the rest of that model’s editable fields. */
function updateModel(index: number, field: keyof ModelEntry, value: unknown): void {
    beginCustomDraft()
    models.value = models.value.map((model, current) => current === index
        ? { ...model, [field]: typeof value === 'string' || typeof value === 'number' ? value : '' }
        : model)
}

/** Apply known catalog metadata when the user picks an option, while keeping the form editable. */
function selectModel(index: number, raw: unknown): void {
    const id = typeof raw === 'string'
        ? raw
        : typeof raw === 'object' && raw !== null && 'value' in raw && typeof raw.value === 'string'
            ? raw.value
            : ''
    beginCustomDraft()
    const candidate = [...builtinCandidates.value, ...endpointCandidates.value].find(entry => entry.id === id)
    models.value = models.value.map((model, current) => current !== index ? model : {
        ...model,
        id,
        ...candidate?.name === undefined ? {} : { name: candidate.name },
        ...candidate?.contextWindow === undefined ? {} : { contextWindow: candidate.contextWindow },
        ...candidate?.maxTokens === undefined ? {} : { maxTokens: candidate.maxTokens },
    })
}

/** Add every candidate from the chosen source, ignoring IDs already in the draft. */
function addAllModels(source: CandidateSource): void {
    const candidates = source === 'builtin' ? builtinCandidates.value : endpointCandidates.value
    if (candidates.length === 0) return
    beginCustomDraft()
    const present = new Set(models.value.map(model => model.id))
    const additions = candidates.filter(candidate => !present.has(candidate.id)).map(candidateToEntry)
    models.value = [...models.value, ...additions]
}

watch(
    () => [props.baseURL, props.apiProtocol, props.apiKey],
    () => {
        endpointCandidates.value = []
        fetchError.value = ''
    },
)

onMounted(() => {
    void loadBuiltinModels()
})
</script>

<style scoped>
.model-action-groups {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
}

.model-action-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.model-action-label {
    font-size: 12px;
    color: rgba(var(--v-theme-on-surface), 0.62);
}

.model-row-card {
    background: rgba(var(--v-theme-surface-variant), 0.2);
    border-color: rgba(var(--v-theme-border), 0.4) !important;
}

.empty-hint {
    background: rgba(var(--v-theme-surface-variant), 0.1);
    border-color: rgba(var(--v-theme-border), 0.3) !important;
}
</style>
