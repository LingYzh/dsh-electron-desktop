<template>
    <form class="provider-editor-card" @submit.prevent="save">
        <!-- 标题行: hideTitle 时由调用方 (行头/add 卡 select) 承担标题 -->
        <div v-if="!hideTitle" class="d-flex align-center ga-2 mb-4">
            <span class="text-body-2 font-weight-medium">{{ row.entry.displayName }}</span>
            <span v-if="row.entry.provider !== row.entry.displayName" class="text-caption text-medium-emphasis">{{ row.entry.provider }}</span>
        </div>

        <!-- API 密钥主输入区: label 在输入框上方 -->
        <div class="form-field mb-4">
            <span class="field-label">{{ t('keyInput') }}</span>
            <v-text-field
                v-model="draftKey"
                :placeholder="row.credential?.configured === true ? t('keyStored') : t('keyPlaceholder')"
                :error-messages="draftKeyError"
                type="password"
                autocomplete="off"
                density="comfortable"
                variant="outlined"
                hide-details="auto"
            />
        </div>

        <!-- 轻量文本折叠行: 自定义设置 (chevron + 文字, 上方 hairline) -->
        <div class="customized-section mb-4">
            <v-btn
                variant="text"
                size="small"
                class="text-none px-1"
                type="button"
                @click="customOpen = !customOpen"
            >
                <v-icon
                    size="12"
                    icon="mdi-chevron-right"
                    class="customized-chevron mr-1"
                    :class="{ open: customOpen }"
                />
                {{ isZh ? '自定义设置' : 'Customized settings' }}
            </v-btn>
            <Transition name="custom-settings-collapse">
                <div v-if="customOpen" class="custom-settings-collapse">
                    <div class="custom-settings-collapse-content">
                        <div class="custom-settings-body pt-3">
                            <div class="d-flex flex-column ga-4">
                                <div v-if="row.entry.declared || row.removable" class="form-field">
                                    <span class="field-label">{{ isZh ? '显示名称' : 'Display name' }}</span>
                                    <v-text-field
                                        v-model="draftDisplayName"
                                        density="comfortable"
                                        variant="outlined"
                                        hide-details
                                    />
                                </div>
                                <div class="form-field">
                                    <span class="field-label">Base URL</span>
                                    <v-text-field
                                        v-model="draftBaseURL"
                                        :placeholder="row.entry.provider === 'deepseek-official' ? 'https://api.deepseek.com' : 'https://...'"
                                        density="comfortable"
                                        variant="outlined"
                                        hide-details
                                    />
                                </div>
                                <div v-if="row.entry.declared || row.removable" class="form-field">
                                    <span class="field-label">{{ isZh ? 'API 协议' : 'API protocol' }}</span>
                                    <v-select
                                        v-model="draftProtocol"
                                        :items="protocolChoices"
                                        density="comfortable"
                                        variant="outlined"
                                        hide-details
                                    />
                                </div>
                            </div>

                            <!-- 嵌入模型列表管理器与 Discover Models 探测组件 -->
                            <ModelListEditor
                                v-model="draftModels"
                                v-model:using-default-models="usingDefaultModels"
                                class="mt-4"
                                :provider="row.entry.provider"
                                :settings-ns="row.entry.settingsNs"
                                :base-u-r-l="draftBaseURL"
                                :api-key="draftKey"
                                :api-protocol="draftProtocol"
                                :supports-builtin-catalog="row.entry.supportsBuiltinModelCatalog"
                                :supports-endpoint-discovery="row.entry.supportsEndpointModelDiscovery"
                            />
                        </div>
                    </div>
                </div>
            </Transition>
        </div>

        <!-- 底部操作栏: Cancel text + Apply 实心 (原生形状) -->
        <div class="d-flex align-center justify-space-between pt-1">
            <span v-if="editorError" class="text-caption text-error">{{ editorError }}</span>
            <span v-else />
            <div class="d-flex align-center ga-3">
                <v-btn variant="text" size="small" class="text-none" type="button" @click="emit('close', false)">
                    {{ t('cancel') }}
                </v-btn>
                <v-btn
                    color="primary"
                    size="small"
                    class="text-none"
                    type="submit"
                    :loading="saving"
                    :disabled="saving || !writable"
                >
                    {{ t('apply') }}
                </v-btn>
            </div>
        </div>
    </form>
</template>

<script setup lang="ts">
import { ref, computed, inject, onMounted } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import { apiKeyFailure } from '@deepseek-ai/dsh-client-ui-settings/src/client/api-key.ts'
import type { ProviderRow } from '@deepseek-ai/dsh-client-ui-settings/src/client/models-store.ts'
import { translateModels } from './i18n.ts'
import { credentialRefOf } from './provider-key.ts'
import ModelListEditor, { type ModelEntry } from './ModelListEditor.vue'

const props = withDefaults(defineProps<{
    row: ProviderRow
    /** add 卡里标题由 provider select 承担 */
    hideTitle?: boolean
    writable?: boolean
}>(), {
    hideTitle: false,
    writable: true,
})

const emit = defineEmits<{ (e: 'close', changed: boolean): void }>()

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const models = ctx.get('modelsSettings') as Context['modelsSettings'] | undefined
if (models === undefined) throw new Error('vue settings: modelsSettings is missing')

const t = (key: Parameters<typeof translateModels>[0]): string => translateModels(key)

const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const protocolChoices = [
    { value: 'openai-completions', title: 'OpenAI Chat' },
    { value: 'openai-responses', title: 'OpenAI Responses' },
    { value: 'anthropic-messages', title: 'Anthropic Messages' },
]

const customOpen = ref(false)
const draftKey = ref('')
const draftDisplayName = ref('')
const draftBaseURL = ref('')
const draftProtocol = ref('openai-completions')
const draftModels = ref<ModelEntry[]>([])
const usingDefaultModels = ref(false)
const hadUserModelOverride = ref(false)
const draftKeyError = ref<string | undefined>()
const editorError = ref('')
const saving = ref(false)

// 从 namespace 快照读已存 profile 初始化草稿 (挂载时一次性读取)
// 整节 provider (settingsPath=[]) 的 profile 在节根, 不在 providers[provider] 下
function profileAt(value: unknown): Record<string, unknown> | undefined {
    if (typeof value !== 'object' || value === null) return undefined
    if (props.row.entry.settingsPath.length === 0) return value as Record<string, unknown>
    const profile = (value as Record<string, unknown>)[props.row.entry.provider]
    return typeof profile === 'object' && profile !== null ? profile as Record<string, unknown> : undefined
}

/** Read the effective profile resolved by the settings mirror. */
function readProfile(): Record<string, unknown> | undefined {
    const snapshot = models.store.getSnapshot()
    return profileAt(snapshot.namespaces.get(props.row.entry.settingsNs)?.value)
}

/** Detect a user-owned `models` field, which Apply may safely unset. */
function userOverridesModels(): boolean {
    const snapshot = models.store.getSnapshot()
    const profile = profileAt(snapshot.namespaces.get(props.row.entry.settingsNs)?.user)
    return profile !== undefined && Object.prototype.hasOwnProperty.call(profile, 'models')
}

onMounted(() => {
    const profile = readProfile()
    hadUserModelOverride.value = userOverridesModels()
    usingDefaultModels.value = props.row.entry.supportsBuiltinModelCatalog && !hadUserModelOverride.value
    if (profile) {
        if (typeof profile.displayName === 'string') draftDisplayName.value = profile.displayName
        if (typeof profile.baseURL === 'string') draftBaseURL.value = profile.baseURL
        if (typeof profile.api === 'string') draftProtocol.value = profile.api
        if (Array.isArray(profile.models)) {
            draftModels.value = profile.models.map((m: unknown) => {
                if (typeof m === 'object' && m !== null) {
                    const entry = m as Record<string, unknown>
                    return {
                        id: String(entry.id ?? ''),
                        name: String(entry.name ?? ''),
                        contextWindow: entry.contextWindow !== undefined ? String(entry.contextWindow) : '',
                        maxTokens: entry.maxTokens !== undefined ? String(entry.maxTokens) : '',
                    }
                }
                return { id: String(m) }
            })
        }
    }
    if (!draftDisplayName.value) draftDisplayName.value = props.row.entry.displayName
})

async function save(): Promise<void> {
    const row = props.row
    if (draftKey.value.length > 0) {
        const failure = apiKeyFailure(draftKey.value)
        if (failure !== undefined) {
            draftKeyError.value = t(failure)
            return
        }
    }

    saving.value = true
    editorError.value = ''
    try {
        const refName = credentialRefOf(row)
        if (draftKey.value.length > 0 && refName !== undefined) {
            const error = await models.writeCredential(refName, draftKey.value)
            if (error !== undefined) {
                draftKeyError.value = error
                saving.value = false
                return
            }
        }

        const connection = ctx?.get('connection') as {
            api?: { settings?: { mutate?: (p: unknown) => Promise<{ result: { ok: boolean; error?: { message: string } } }> } }
        } | undefined

        if (connection?.api?.settings?.mutate !== undefined) {
            const ops: Array<{ op: string; path: string[]; value?: unknown }> = []
            // 整节 provider (settingsPath=[]) 以节根为基, 不拼 providers 前缀
            const basePath = [...row.entry.settingsPath]

            if (draftBaseURL.value.trim()) {
                ops.push({ op: 'set', path: [...basePath, 'baseURL'], value: draftBaseURL.value.trim() })
            }
            if (draftDisplayName.value.trim() && (row.entry.declared || row.removable)) {
                ops.push({ op: 'set', path: [...basePath, 'displayName'], value: draftDisplayName.value.trim() })
            }
            if (draftProtocol.value && (row.entry.declared || row.removable)) {
                ops.push({ op: 'set', path: [...basePath, 'api'], value: draftProtocol.value })
            }
            if (usingDefaultModels.value && hadUserModelOverride.value) {
                // Restore removes only the user override, so a project-level
                // base directory still remains authoritative after Apply.
                ops.push({ op: 'unset', path: [...basePath, 'models'] })
            } else if (!usingDefaultModels.value) {
                const cleaned = draftModels.value
                    .filter(m => m.id.trim().length > 0)
                    .map(m => ({
                        id: m.id.trim(),
                        ...m.name?.trim() ? { name: m.name.trim() } : {},
                        ...m.contextWindow ? { contextWindow: m.contextWindow } : {},
                        ...m.maxTokens ? { maxTokens: m.maxTokens } : {},
                    }))
                ops.push({ op: 'set', path: [...basePath, 'models'], value: cleaned })
            }

            // 写了 key 但 profile 尚未关联凭据引用: 落 apiKeyEnv, 否则 store 重载后读不到凭据状态
            if (draftKey.value.length > 0 && row.apiKeyEnv === undefined && refName !== undefined) {
                ops.push({ op: 'set', path: [...basePath, 'apiKeyEnv'], value: refName })
            }

            // 休眠 provider (add 流程) 只填 key 时上面可能仍无 profile op: 实体化空 profile 让其成行
            if (row.configured === false && ops.length === 0) {
                ops.push({ op: 'set', path: [...basePath], value: {} })
            }

            if (ops.length > 0) {
                await connection.api.settings.mutate({
                    ns: row.entry.settingsNs,
                    ops,
                })
            }
        }

        await models.load()
        emit('close', true)
    } catch (err) {
        editorError.value = err instanceof Error ? err.message : String(err)
    } finally {
        saving.value = false
    }
}
</script>

<style scoped>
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

/* 轻量文本折叠行 (照 React .customizedSummary) */
.customized-section {
    border-top: 1px solid rgba(var(--v-theme-border), 0.3);
    padding-top: 10px;
}

.customized-chevron {
    transition: transform 120ms ease;
}

.customized-chevron.open {
    transform: rotate(90deg);
}

.custom-settings-collapse {
    display: grid;
    grid-template-rows: 1fr;
}

.custom-settings-collapse-content {
    min-height: 0;
    overflow: hidden;
}

.custom-settings-collapse-enter-active,
.custom-settings-collapse-leave-active {
    transition: grid-template-rows 160ms cubic-bezier(0.2, 0, 0, 1);
}

.custom-settings-collapse-enter-from,
.custom-settings-collapse-leave-to {
    grid-template-rows: 0fr;
}

.custom-settings-collapse-enter-active .custom-settings-body,
.custom-settings-collapse-leave-active .custom-settings-body {
    transition: opacity 100ms ease, transform 160ms cubic-bezier(0.2, 0, 0, 1);
}

.custom-settings-collapse-enter-from .custom-settings-body,
.custom-settings-collapse-leave-to .custom-settings-body {
    opacity: 0;
    transform: translateY(-4px);
}
</style>
