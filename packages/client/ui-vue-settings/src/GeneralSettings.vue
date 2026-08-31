<template>
    <div class="general-settings">
        <div class="mb-6">
            <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? '外观' : 'Appearance' }}</h2>
            <p class="text-caption text-medium-emphasis mb-3">
                {{ isZh ? '选择界面的色彩风格。Claude 经典深色与暖米白色。' : 'Choose interface appearance. Claude classic dark or warm paper light theme.' }}
            </p>
            <v-radio-group v-model="selectedTheme" density="comfortable" hide-details>
                <v-radio value="dark" :label="isZh ? '深色模式 (Claude Dark)' : 'Dark (Claude Dark)'" color="primary" class="mb-1" />
                <v-radio value="light" :label="isZh ? '浅色模式 (Claude Light 暖白)' : 'Light (Claude Warm Light)'" color="primary" class="mb-1" />
                <v-radio value="system" :label="isZh ? '跟随系统' : 'Match System'" color="primary" />
            </v-radio-group>
        </div>

        <v-divider class="my-5 border-opacity-25" />

        <div class="mb-6">
            <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? '语言' : 'Language' }}</h2>
            <p class="text-caption text-medium-emphasis mb-3">
                {{ isZh ? '选择应用程序显示语言。' : 'Select application interface language.' }}
            </p>
            <v-select
                v-model="selectedLang"
                :items="languageOptions"
                item-title="label"
                item-value="id"
                variant="outlined"
                density="compact"
                max-width="320"
                hide-details
            />
        </div>

        <template v-if="settingsReady">
            <v-divider class="my-5 border-opacity-25" />

            <!-- Agent 预设: 新会话的默认组合 (roster 为空时整行不渲染) -->
            <div v-if="presetOptions.length > 0" class="mb-6">
                <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? 'Agent 预设' : 'Agent preset' }}</h2>
                <p class="text-caption text-medium-emphasis mb-3">
                    {{ isZh ? '对此后新建的会话生效。运行中的会话保持它开始时的预设。' : 'Applies to sessions you start from now on. Running sessions keep the preset they began with.' }}
                </p>
                <v-select
                    :model-value="presetCurrent"
                    :items="presetOptions"
                    item-title="label"
                    item-value="id"
                    variant="outlined"
                    density="compact"
                    max-width="320"
                    hide-details
                    :loading="presetSaving"
                    :disabled="presetSaving"
                    @update:model-value="selectPreset"
                />
                <p v-if="presetError" class="text-caption text-error mt-2 mb-0">{{ presetError }}</p>
            </div>

            <template v-if="permissionScope?.snapshot.value.status === 'ready'">
                <v-divider class="my-5 border-opacity-25" />

                <!-- 新会话默认权限 -->
                <div class="mb-6">
                    <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? '权限' : 'Permission' }}</h2>
                    <p class="text-caption text-medium-emphasis mb-3">
                        {{ isZh ? '选择新会话的默认权限模式' : 'Choose the default permission mode for new sessions' }}
                    </p>
                    <v-select
                        :model-value="permissionCurrent"
                        :items="permissionOptions"
                        item-title="label"
                        item-value="id"
                        variant="outlined"
                        density="compact"
                        max-width="320"
                        hide-details
                        :disabled="!permissionScope.snapshot.value.writable || permissionSaving"
                        @update:model-value="selectPermission"
                    />
                </div>
            </template>

            <template v-if="busyEnterScope?.snapshot.value.status === 'ready'">
                <v-divider class="my-5 border-opacity-25" />

                <!-- 繁忙时 Enter 键行为 -->
                <div class="mb-6">
                    <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? '繁忙时 Enter 键行为' : 'Enter behavior while busy' }}</h2>
                    <p class="text-caption text-medium-emphasis mb-3">
                        {{ isZh ? '仅在智能体运行时生效；Cmd/Ctrl+Enter 使用另一行为' : 'Applies only while the agent is running; Cmd/Ctrl+Enter uses the other behavior' }}
                    </p>
                    <v-select
                        :model-value="busyEnterCurrent"
                        :items="busyEnterOptions"
                        item-title="label"
                        item-value="id"
                        variant="outlined"
                        density="compact"
                        max-width="320"
                        hide-details
                        :disabled="!busyEnterScope.snapshot.value.writable"
                        @update:model-value="selectBusyEnter"
                    />
                </div>
            </template>
        </template>

        <v-divider class="my-5 border-opacity-25" />

        <div class="mb-6">
            <h2 class="text-h6 font-weight-medium mb-1">{{ isZh ? '配置文件' : 'Configuration File' }}</h2>
            <p class="text-caption text-medium-emphasis mb-3">
                {{ isZh ? '在系统默认的文本编辑器中直接编辑 settings.yaml' : 'Open settings.yaml directly in your desktop editor.' }}
            </p>
            <div class="d-flex align-center ga-3">
                <v-btn
                    variant="tonal"
                    color="primary"
                    class="text-none"
                    prepend-icon="mdi-file-document-edit-outline"
                    :loading="openingConfig"
                    @click="openConfigFile"
                >
                    {{ isZh ? '打开本地配置文件' : 'Open in Text Editor' }}
                </v-btn>
                <span v-if="configOpenMsg" class="text-caption text-medium-emphasis ml-3">
                    {{ configOpenMsg }}
                </span>
            </div>
        </div>

        <!-- Full access 风险确认 (对齐原型 RiskConfirmation) -->
        <v-dialog v-model="confirmFullAccess" max-width="440">
            <v-card class="pa-4 rounded-lg">
                <v-card-title class="text-h6 px-0 pt-0">
                    {{ isZh ? '确认启用 Full access？' : 'Enable Full access?' }}
                </v-card-title>
                <v-card-text class="px-0 py-2">
                    {{ isZh
                        ? '启用 Full access 后，新会话将减少确认步骤，并且可以直接执行更多操作，包括敏感操作、文件修改或外部命令。仅建议在你信任后续任务时使用。'
                        : 'Full access lets new sessions reduce confirmation steps and perform more actions directly, including sensitive operations, file changes, or external commands. Only use it when you trust subsequent tasks.' }}
                </v-card-text>
                <v-card-actions class="px-0 pb-0 pt-3">
                    <v-spacer />
                    <v-btn variant="text" size="small" class="text-none" @click="confirmFullAccess = false">
                        {{ isZh ? '取消' : 'Cancel' }}
                    </v-btn>
                    <v-btn color="error" size="small" class="text-none" @click="confirmFullAccessApply">
                        {{ isZh ? '启用' : 'Enable' }}
                    </v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, inject, onMounted } from 'vue'
import { useTheme } from 'vuetify'
import type { Context } from '@deepseek-ai/cordis'
import { useSettingsScope } from './use-settings-scope.ts'

const theme = useTheme()
const ctx = inject<Context>('dshCtx')

const THEME_STORAGE_KEY = 'dsh:theme_preference'
const LANG_STORAGE_KEY = 'dsh:locale_preference'

const initialTheme = (typeof localStorage !== 'undefined'
    ? (localStorage.getItem(THEME_STORAGE_KEY) as 'dark' | 'light' | 'system' | null)
    : null) ?? 'dark'

const selectedTheme = ref<'dark' | 'light' | 'system'>(initialTheme)

const initialLang = (typeof localStorage !== 'undefined'
    ? (localStorage.getItem(LANG_STORAGE_KEY) ?? (navigator?.language?.toLowerCase()?.startsWith('zh') ? 'zh-CN' : 'en-US'))
    : 'zh-CN')

const selectedLang = ref(initialLang)
const isZh = computed(() => selectedLang.value.startsWith('zh'))

const languageOptions = [
    { id: 'zh-CN', label: '简体中文 (Simplified Chinese)' },
    { id: 'en-US', label: 'English (US)' },
]

watch(selectedTheme, (mode) => {
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, mode)
    }
    let isDark = true
    if (mode === 'dark') isDark = true
    else if (mode === 'light') isDark = false
    else if (mode === 'system' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    theme.global.name.value = isDark ? 'claudeDark' : 'claudeLight'
}, { immediate: true })

watch(selectedLang, (lang) => {
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LANG_STORAGE_KEY, lang)
    }
})

const openingConfig = ref(false)
const configOpenMsg = ref('')

// ---- 原型三行: Agent 预设 / 新会话默认权限 / 繁忙时 Enter 键行为 ----
// settingsScope 由 allowlist 内的 ui-settings 提供; 取不到 (非 loopback) 时三行不渲染
const settingsReady = computed(() => ctx?.get('settingsScope') !== undefined)

// -- Agent 预设: roster 走 agentPresets.list, 写入走 settings.update --
interface PresetOption { id: string; label: string }

const presetOptions = ref<PresetOption[]>([])
const presetCurrent = ref('')
const presetSaving = ref(false)
const presetError = ref('')

interface AgentPresetsApi {
    list(p: unknown): Promise<{ result: { ok: boolean; value?: { presets: Array<{ id: string; name?: string; isDefault?: boolean; broken?: string }> }; error?: { message: string } } }>
}

const connectionApi = computed(() => (ctx?.get('connection') as { api?: { agentPresets?: AgentPresetsApi; settings?: { update?: (p: unknown) => Promise<{ result: { ok: boolean; error?: { message: string } } }> } } } | undefined)?.api)

async function loadPresets(): Promise<void> {
    const api = connectionApi.value
    if (api?.agentPresets?.list === undefined) return
    presetError.value = ''
    try {
        const res = await api.agentPresets.list({})
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.list failed')
        const presets = res.result.value?.presets ?? []
        // 只展示可用预设 (broken 的不能组合会话, 不提供选择)
        presetOptions.value = presets
            .filter(p => p.broken === undefined)
            .map(p => ({ id: p.id, label: p.name ?? p.id }))
        presetCurrent.value = presets.find(p => p.isDefault)?.id ?? presets[0]?.id ?? ''
    } catch (err) {
        presetError.value = err instanceof Error ? err.message : String(err)
    }
}

async function selectPreset(id: unknown): Promise<void> {
    if (typeof id !== 'string' || id === presetCurrent.value) return
    const api = connectionApi.value
    if (api?.settings?.update === undefined) return
    presetSaving.value = true
    presetError.value = ''
    const before = presetCurrent.value
    presetCurrent.value = id
    try {
        const res = await api.settings.update({ ns: 'agent-presets', patch: { default: id } })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'settings.update failed')
        await loadPresets()
    } catch (err) {
        presetCurrent.value = before
        presetError.value = err instanceof Error ? err.message : String(err)
    } finally {
        presetSaving.value = false
    }
}

// -- 新会话默认权限: settingsScope.bind('permission') + schema 枚举 --
interface PermissionSection { defaultPreset?: string }

const permissionScope = useSettingsScope<PermissionSection>('permission')

interface SchemaServiceLike {
    rehydrate(schema: unknown): unknown
    nodeAtPath(root: unknown, path: readonly string[]): unknown
}

interface ConstChoiceNode { type?: string; value?: unknown; list?: unknown; meta?: { description?: unknown } }

/** kebab-case 转 Title Case (照 ui-permission-presets/presentation.ts) */
function displayPresetName(name: string): string {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) return name
    return name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

function displayPermissionPreset(value: string, name: string): string {
    return value === 'danger-full-access' ? 'Full access' : displayPresetName(name)
}

const permissionOptions = computed((): PermissionOption[] => {
    const binder = ctx?.get('settingsScope') as { describe?: () => { getSnapshot(): { view?: { namespaces?: Array<{ ns: string; schema: unknown }> } } } } | undefined
    const schema = ctx?.get('settingsSchema') as SchemaServiceLike | undefined
    const view = binder?.describe?.().getSnapshot().view?.namespaces?.find(ns => ns.ns === 'permission')
    if (view === undefined || schema === undefined) return []
    try {
        const node = schema.nodeAtPath(schema.rehydrate(view.schema), ['defaultPreset']) as ConstChoiceNode | undefined
        if (node === undefined) return []
        const choices = node.type === 'union' ? (node.list as ConstChoiceNode[] | undefined) ?? [] : [node]
        return choices.flatMap((choice) => {
            if (choice.type !== 'const' || typeof choice.value !== 'string') return []
            const described = choice.meta?.description
            return [{
                id: choice.value,
                label: displayPermissionPreset(choice.value, typeof described === 'string' && described.length > 0 ? described : choice.value),
            }]
        })
    } catch {
        return []
    }
})

interface PermissionOption { id: string; label: string }

const permissionCurrent = computed(() => permissionScope?.snapshot.value.value?.defaultPreset ?? '')
const permissionSaving = ref(false)

async function selectPermission(id: unknown): Promise<void> {
    if (typeof id !== 'string' || permissionScope === undefined) return
    if (id === permissionCurrent.value) return
    // Full access 需要显式风险确认 (对齐原型 RiskConfirmation)
    if (id === 'danger-full-access') {
        confirmFullAccess.value = true
        return
    }
    permissionSaving.value = true
    try {
        await permissionScope.set('defaultPreset', id)
    } finally {
        permissionSaving.value = false
    }
}

const confirmFullAccess = ref(false)

async function confirmFullAccessApply(): Promise<void> {
    confirmFullAccess.value = false
    if (permissionScope === undefined) return
    permissionSaving.value = true
    try {
        await permissionScope.set('defaultPreset', 'danger-full-access')
    } finally {
        permissionSaving.value = false
    }
}

// -- 繁忙时 Enter 键行为: settingsScope.bind('ui-conversation') --
interface ConversationSection { busyEnter?: 'queue' | 'steer' }

const busyEnterScope = useSettingsScope<ConversationSection>('ui-conversation')

const busyEnterCurrent = computed(() => busyEnterScope?.snapshot.value.value?.busyEnter ?? 'queue')

const busyEnterOptions = computed(() => [
    { id: 'queue', label: isZh.value ? '排队发送' : 'Queue' },
    { id: 'steer', label: isZh.value ? '插话发送' : 'Steer' },
])

function selectBusyEnter(id: unknown): void {
    if (typeof id !== 'string' || busyEnterScope === undefined) return
    if (id === busyEnterCurrent.value) return
    void busyEnterScope.set('busyEnter', id)
}

onMounted(() => {
    void loadPresets()
})

async function openConfigFile(): Promise<void> {
    openingConfig.value = true
    configOpenMsg.value = ''
    try {
        const connection = ctx?.get('connection') as { api?: { settings?: { openDocument?: (opts: unknown) => Promise<unknown> } } } | undefined
        if (connection?.api?.settings?.openDocument !== undefined) {
            await connection.api.settings.openDocument({})
            configOpenMsg.value = isZh.value ? '已在系统编辑器中打开' : 'Opened in desktop editor'
        } else {
            configOpenMsg.value = isZh.value ? '当前环境不支持直接打开文件' : 'Operation unavailable'
        }
    } catch (err) {
        configOpenMsg.value = err instanceof Error ? err.message : String(err)
    } finally {
        openingConfig.value = false
    }
}
</script>

<style scoped>
.general-settings {
    max-width: 640px;
}
</style>
