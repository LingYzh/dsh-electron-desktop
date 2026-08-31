<template>
    <div class="agent-presets-page">
        <!-- 头部: 标题 + 介绍 -->
        <h1 class="text-h6 font-weight-medium mb-1">{{ t.nav }}</h1>
        <p class="text-body-2 text-medium-emphasis mb-4">{{ t.sectionIntro }}</p>

        <!-- 加载 / 错误 / 空态: 仅首次加载 (还没有任何行) 时替换内容; 重载期间保持已渲染内容, 避免闪烁 -->
        <v-progress-linear v-if="rows.length === 0 && (status === 'loading' || status === 'idle')" indeterminate class="mb-4" color="primary" />
        <v-alert v-else-if="status === 'error' && rows.length === 0" type="error" variant="tonal" class="mb-4">
            {{ pageError || t.error }}
            <template #append>
                <v-btn variant="text" size="small" @click="load">{{ t.retry }}</v-btn>
            </template>
        </v-alert>
        <div v-else-if="status === 'unavailable'" class="text-medium-emphasis text-body-2 py-4">
            {{ t.error }}
        </div>

        <template v-else-if="rows.length > 0">
            <v-alert v-if="pageError" type="error" variant="tonal" density="compact" class="mb-4" closable @click:close="pageError = ''">
                {{ pageError }}
            </v-alert>

            <!-- 内置组 -->
            <section v-if="systemRows.length > 0" class="mb-5">
                <h2 class="text-subtitle-2 text-medium-emphasis mb-3">{{ t.builtInGroup }}</h2>
                <div class="preset-grid">
                    <!-- 卡片本体 = 设为默认 (原型交互: 整卡可点, 已是默认/broken 则禁用) -->
                    <v-card
                        v-for="row in systemRows"
                        :key="row.id"
                        variant="outlined"
                        class="preset-card"
                        :class="{ 'preset-active': row.isDefault, 'preset-broken': row.broken !== undefined }"
                        @click="makeDefault(row)"
                    >
                        <v-card-item class="pb-0">
                            <v-card-title class="d-flex align-center ga-2 text-body-2">
                                <span class="text-truncate">{{ displayOf(row).name }}</span>
                                <v-chip size="x-small" variant="tonal">{{ t.builtIn }}</v-chip>
                                <v-chip v-if="row.broken !== undefined" size="x-small" color="error" variant="tonal">{{ t.brokenBadge }}</v-chip>
                            </v-card-title>
                            <v-card-subtitle class="preset-desc">
                                {{ displayOf(row).description ?? t.noDescription }}
                            </v-card-subtitle>
                        </v-card-item>
                        <v-card-text class="pt-1 pb-0">
                            <p v-if="row.broken !== undefined" class="text-caption text-error mb-1">{{ row.broken }}</p>
                            <code class="preset-id">{{ row.id }}</code>
                        </v-card-text>
                        <!-- 操作行: 内置 = 查看 + 复制 -->
                        <v-card-actions class="justify-end pt-0">
                            <v-btn
                                v-if="row.broken === undefined"
                                icon="mdi-eye-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                :aria-label="t.view"
                                @click.stop="view(row.id)"
                            />
                            <v-btn
                                icon="mdi-content-copy"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                :disabled="!authorable || row.broken !== undefined"
                                :title="row.broken !== undefined ? t.brokenNoCopy : (authorable ? t.duplicate : t.duplicateUnavailable)"
                                :aria-label="t.duplicate"
                                @click.stop="beginCopy(row.id)"
                            />
                        </v-card-actions>
                    </v-card>
                </div>
            </section>

            <!-- 自定义组: 始终渲染 (尾部保留创造模式入口占位) -->
            <section>
                <h2 class="text-subtitle-2 text-medium-emphasis mb-3">{{ t.customGroup }}</h2>
                <div v-if="userRows.length > 0" class="preset-grid mb-3">
                    <v-card
                        v-for="row in userRows"
                        :key="row.id"
                        variant="outlined"
                        class="preset-card"
                        :class="{ 'preset-active': row.isDefault, 'preset-broken': row.broken !== undefined }"
                        @click="makeDefault(row)"
                    >
                        <v-card-item class="pb-0">
                            <v-card-title class="d-flex align-center ga-2 text-body-2">
                                <span class="text-truncate">{{ displayOf(row).name }}</span>
                                <v-chip size="x-small" variant="tonal">{{ t.userTrust }}</v-chip>
                                <v-chip v-if="row.broken !== undefined" size="x-small" color="error" variant="tonal">{{ t.brokenBadge }}</v-chip>
                            </v-card-title>
                            <v-card-subtitle class="preset-desc">
                                {{ displayOf(row).description ?? t.noDescription }}
                            </v-card-subtitle>
                        </v-card-item>
                        <v-card-text class="pt-1 pb-0">
                            <p v-if="row.broken !== undefined" class="text-caption text-error mb-1">{{ row.broken }}</p>
                            <code class="preset-id">{{ row.id }}</code>
                        </v-card-text>
                        <!-- 操作行: 自定义 = 查看 + 打开目录 + 复制 + 删除 -->
                        <v-card-actions class="justify-end pt-0">
                            <v-btn
                                v-if="row.broken === undefined"
                                icon="mdi-eye-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                :title="t.view"
                                :aria-label="t.view"
                                @click.stop="view(row.id)"
                            />
                            <v-btn
                                icon="mdi-folder-open-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                :title="canOpenLocation ? t.openLocation : t.showLocation"
                                :aria-label="canOpenLocation ? t.openLocation : t.showLocation"
                                @click.stop="openLocation(row.id)"
                            />
                            <v-btn
                                icon="mdi-content-copy"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                :disabled="!authorable || row.broken !== undefined"
                                :title="row.broken !== undefined ? t.brokenNoCopy : (authorable ? t.duplicate : t.duplicateUnavailable)"
                                :aria-label="t.duplicate"
                                @click.stop="beginCopy(row.id)"
                            />
                            <v-btn
                                icon="mdi-delete-outline"
                                variant="text"
                                size="x-small"
                                density="comfortable"
                                color="error"
                                :aria-label="t.delete"
                                @click.stop="pendingDelete = row.id"
                            />
                        </v-card-actions>
                        <!-- 无桌面 opener 时在卡下显示路径 -->
                        <v-card-text v-if="revealedPaths[row.id]" class="pt-0 text-caption text-medium-emphasis">
                            {{ t.revealedPathLabel }} <code>{{ revealedPaths[row.id] }}</code>
                        </v-card-text>
                        <!-- 已交给系统 opener: 窗口可能被挡住, 给一条可见确认 -->
                        <v-card-text v-else-if="openedNotice === row.id" class="pt-0 text-caption text-success">
                            {{ t.openedNotice }}
                        </v-card-text>
                    </v-card>
                </div>

                <!-- 创造模式入口: 控件保留为视觉占位, 功能待 conversation 流程接入后接线 -->
                <v-btn
                    block
                    variant="tonal"
                    height="44"
                    class="text-none"
                    prepend-icon="mdi-plus"
                    :disabled="!authorable"
                    :title="authorable ? undefined : t.duplicateUnavailable"
                >
                    {{ t.creatorDraft }}
                </v-btn>
            </section>
        </template>

        <!-- 复制弹窗 -->
        <v-dialog :model-value="copyDraft !== null" max-width="480" @update:model-value="(v: boolean) => { if (!v) copyDraft = null }">
            <v-card v-if="copyDraft !== null" class="pa-4 rounded-lg">
                <v-card-title class="text-h6 px-0 pt-0">
                    {{ t.copyTitle }} · {{ t.copyOf }} {{ copyDraft.fromTitle }}
                </v-card-title>
                <v-card-text class="px-0 py-2">
                    <p class="text-body-2 text-medium-emphasis mb-4">{{ t.copyIntro }}</p>
                    <div class="d-flex flex-column ga-4">
                        <v-text-field
                            v-model="copyDraft.id"
                            :label="t.presetId"
                            :placeholder="t.presetIdPlaceholder"
                            density="comfortable"
                            variant="outlined"
                            :error-messages="copyBlocker ?? copyDraft.error ?? ''"
                            hide-details="auto"
                            autofocus
                            spellcheck="false"
                            @update:model-value="copyDraft.error = null"
                        />
                        <v-text-field
                            v-model="copyDraft.name"
                            :label="t.displayName"
                            :placeholder="t.displayNamePlaceholder"
                            density="comfortable"
                            variant="outlined"
                            :hint="t.displayNameHint"
                            persistent-hint
                            hide-details="auto"
                            spellcheck="false"
                            @update:model-value="copyDraft.error = null"
                        />
                    </div>
                </v-card-text>
                <v-card-actions class="px-0 pb-0 pt-3">
                    <v-spacer />
                    <v-btn variant="text" size="small" class="text-none" :disabled="copyDraft.saving" @click="copyDraft = null">
                        {{ t.cancel }}
                    </v-btn>
                    <v-btn
                        color="primary"
                        size="small"
                        class="text-none"
                        :loading="copyDraft.saving"
                        :disabled="copyBlocker !== undefined"
                        @click="confirmCopy"
                    >
                        {{ copyDraft.saving ? t.creating : t.create }}
                    </v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <!-- 只读组装查看弹窗 -->
        <v-dialog :model-value="viewContent !== null" max-width="640" scrollable @update:model-value="(v: boolean) => { if (!v) viewContent = null }">
            <v-card v-if="viewContent !== null" class="rounded-lg">
                <v-card-title class="text-h6 px-4 pt-4">
                    {{ t.view }} · {{ viewContent.title }}
                </v-card-title>
                <v-card-subtitle class="px-4">{{ t.composition }}</v-card-subtitle>
                <v-card-text class="px-4 py-3">
                    <pre class="viewer-code text-caption">{{ viewContent.content }}</pre>
                </v-card-text>
                <v-card-actions class="px-4 pb-4">
                    <v-spacer />
                    <v-btn variant="text" size="small" class="text-none" @click="viewContent = null">{{ t.close }}</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <!-- 删除确认弹窗 -->
        <v-dialog :model-value="pendingDelete !== null" max-width="440" @update:model-value="(v: boolean) => { if (!v) pendingDelete = null }">
            <v-card class="pa-4 rounded-lg">
                <v-card-title class="text-h6 px-0 pt-0">{{ t.deleteTitle }}</v-card-title>
                <v-card-text class="px-0 py-2">{{ t.deleteDescription }}</v-card-text>
                <v-card-actions class="px-0 pb-0 pt-3">
                    <v-spacer />
                    <v-btn variant="text" size="small" class="text-none" :disabled="deleting" @click="pendingDelete = null">
                        {{ t.cancel }}
                    </v-btn>
                    <v-btn color="error" size="small" class="text-none" :loading="deleting" @click="remove">
                        {{ deleting ? t.deleting : t.deleteConfirm }}
                    </v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, inject, onMounted, onUnmounted } from 'vue'
import type { Context } from '@deepseek-ai/cordis'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

// ---- 文案 (对齐原型 ui-agent-preset/locales.ts) ----
const t = computed(() => isZh.value ? {
    nav: 'Agent 预设',
    sectionIntro: '预设即一个会话的 Agent 所运行的插件组装 —— 它的工具、提示词与能力。复制一份既有预设改成自己的，或用「创造模式」让 Agent 帮你创建。',
    builtInGroup: '内置',
    customGroup: '自定义',
    builtIn: '内置',
    userTrust: '自定义',
    inUse: '当前使用',
    setDefault: '设为默认',
    brokenBadge: '加载失败',
    brokenNoCopy: '预设加载失败，不能复制',
    noDescription: '暂无描述。',
    view: '查看',
    duplicate: '复制',
    duplicateUnavailable: '此部署未配置可写的预设目录',
    delete: '删除',
    openLocation: '打开目录',
    showLocation: '查看路径',
    revealedPathLabel: '预设文件：',
    openedNotice: '已在文件管理器中打开（窗口可能被本窗口挡住）。',
    creatorDraft: '用「创造模式」创作自定义预设',
    error: '无法加载 Agent 预设。',
    retry: '重试',
    copyTitle: '复制预设',
    copyOf: '复制自',
    copyIntro: '整个预设会在本机复制一份。标识符将成为目录名，事后无法更改；其余内容之后直接在预设自己的文件里编辑。',
    presetId: '标识符',
    presetIdPlaceholder: 'my-agent',
    displayName: '名称',
    displayNamePlaceholder: '我的 Agent',
    displayNameHint: '选择器中显示的名字，缺省用标识符',
    cancel: '取消',
    create: '创建',
    creating: '正在创建…',
    idRequired: '请填写标识符。',
    idInvalid: '只能使用小写字母、数字与连字符，且以字母或数字开头。',
    idTaken: '该标识符已被占用。',
    composition: '组装（agent.cordis.yml）',
    close: '关闭',
    deleteTitle: '删除该预设？',
    deleteDescription: '预设目录将被删除。已在其上运行的会话不受影响；新会话将无法再选择它。',
    deleteConfirm: '删除',
    deleting: '正在删除…',
} : {
    nav: 'Agent presets',
    sectionIntro: 'A preset is the plugin composition one session\'s agent runs — its tools, prompt, and capabilities. Duplicate an existing one and make it yours, or let the agent draft one for you in Creator mode.',
    builtInGroup: 'Built-in',
    customGroup: 'Custom',
    builtIn: 'Built-in',
    userTrust: 'Custom',
    inUse: 'In use',
    setDefault: 'Set as default',
    brokenBadge: 'Failed to load',
    brokenNoCopy: 'A preset that failed to load cannot be duplicated',
    noDescription: 'No description.',
    view: 'View',
    duplicate: 'Duplicate',
    duplicateUnavailable: 'This deployment has no writable preset directory',
    delete: 'Delete',
    openLocation: 'Open folder',
    showLocation: 'Show location',
    revealedPathLabel: 'Preset files:',
    openedNotice: 'Opened in the file manager (its window may be behind this one).',
    creatorDraft: 'Draft a custom preset with Creator mode',
    error: 'Could not load agent presets.',
    retry: 'Retry',
    copyTitle: 'Duplicate preset',
    copyOf: 'Copied from',
    copyIntro: 'The whole preset is copied on this machine. The identifier becomes its directory name and cannot be changed later; everything else is edited in the preset\'s own files.',
    presetId: 'Identifier',
    presetIdPlaceholder: 'my-agent',
    displayName: 'Name',
    displayNamePlaceholder: 'My agent',
    displayNameHint: 'Shown in the picker; defaults to the identifier',
    cancel: 'Cancel',
    create: 'Create',
    creating: 'Creating…',
    idRequired: 'Give the preset an identifier.',
    idInvalid: 'Use lowercase letters, digits, and hyphens, starting with a letter or digit.',
    idTaken: 'A preset with this identifier already exists.',
    composition: 'Composition (agent.cordis.yml)',
    close: 'Close',
    deleteTitle: 'Delete this preset?',
    deleteDescription: 'The preset directory is deleted. Sessions already running on it keep working; new sessions cannot select it.',
    deleteConfirm: 'Delete',
    deleting: 'Deleting…',
})

// 内置预设的本地化名称/描述 (照原型 BUILT_IN_PRESET_KEYS)
const BUILT_IN_COPY: Record<string, { zh: { name: string; description: string }; en: { name: string; description: string } }> = {
    standard: {
        zh: { name: '标准模式', description: '功能完整的编码 Agent，支持文件编辑、Shell、文件与网页检索、Skills、计划、目标、子代理和工作流。' },
        en: { name: 'Standard mode', description: 'Full coding agent with file editing, shell, file and web search, skills, planning, goals, subagents, and workflows.' },
    },
    code: {
        zh: { name: 'PTC 模式', description: '具备标准模式的全部能力，并通过 Code Mode SDK 呈现工具，让模型用一个 TypeScript 程序组合多步操作。' },
        en: { name: 'PTC mode', description: 'All Standard mode capabilities, with tools exposed through the Code Mode SDK so the model can combine multi-step operations in one TypeScript program.' },
    },
    minimal: {
        zh: { name: '极简模式', description: '仅提供持久 bash 与 str_replace_editor 的双工具编码 Agent。' },
        en: { name: 'Minimal mode', description: 'Two-tool coding agent with persistent bash and str_replace_editor.' },
    },
    cordis: {
        zh: { name: '创造模式', description: '用于创建自定义 Agent preset：具备标准模式的全部能力，并提供运行时检查、插件实验和 preset 创作指导。' },
        en: { name: 'Creator mode', description: 'Built for creating custom agent presets, with all Standard mode capabilities plus runtime inspection, plugin experiments, and preset-authoring guidance.' },
    },
}

// ---- Wire 面 ----
interface RosterPreset {
    id: string
    trust: 'system' | 'user'
    isDefault: boolean
    name?: string
    description?: string
    broken?: string
}

interface AgentPresetsApiFace {
    list(p: unknown): Promise<{ result: { ok: boolean; value?: { presets: RosterPreset[]; authorable: boolean; hasDocument: boolean }; error?: { message: string } } }>
    read(p: unknown): Promise<{ result: { ok: boolean; value?: { name?: string; content: string }; error?: { message: string } } }>
    copy(p: unknown): Promise<{ result: { ok: boolean; error?: { message: string } } }>
    remove(p: unknown): Promise<{ result: { ok: boolean; error?: { message: string } } }>
    openDocument(p: unknown): Promise<{ result: { ok: boolean; value?: { opened: boolean; path: string }; error?: { message: string } } }>
}

/** Electron's optional, narrowly scoped bridge for revealing a custom preset. */
interface DshDesktopBridge {
    readonly isDesktop: true
    revealAgentPreset?: (agentPreset: string) => Promise<void>
}

function desktopBridge(): DshDesktopBridge | undefined {
    return (globalThis as typeof globalThis & { dshDesktop?: DshDesktopBridge }).dshDesktop
}

const api = computed(() => (ctx.get('connection') as {
    api?: {
        agentPresets?: AgentPresetsApiFace
        settings?: { update?: (p: unknown) => Promise<{ result: { ok: boolean; error?: { message: string } } }> }
    }
} | undefined)?.api)

// ---- 页面状态 ----
const status = ref<'idle' | 'loading' | 'ready' | 'unavailable' | 'error'>('idle')
const pageError = ref('')
const authorable = ref(false)
const hasDocument = ref(false)
const rows = ref<RosterPreset[]>([])
const revealedPaths = ref<Record<string, string>>({})
const canOpenLocation = computed(() => {
    const desktop = desktopBridge()
    return hasDocument.value || (desktop?.isDesktop === true && desktop.revealAgentPreset !== undefined)
})

const systemRows = computed(() => rows.value.filter(r => r.trust === 'system'))
const userRows = computed(() => rows.value.filter(r => r.trust === 'user'))

function displayOf(row: RosterPreset): { name: string; description?: string } {
    const copy = row.trust === 'system' ? BUILT_IN_COPY[row.id] : undefined
    if (copy) return isZh.value ? copy.zh : copy.en
    return {
        name: row.name ?? row.id,
        ...row.description === undefined ? {} : { description: row.description },
    }
}

async function load(): Promise<void> {
    const face = api.value?.agentPresets
    if (face?.list === undefined) {
        status.value = 'unavailable'
        return
    }
    // 已有内容时不打回 loading: 模板只在还没有任何行时才用进度条替换内容,
    // 否则整页卸载重挂会造成每次点击后的闪烁
    if (rows.value.length === 0) status.value = 'loading'
    pageError.value = ''
    try {
        const res = await face.list({})
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.list failed')
        const value = res.result.value
        if (value === undefined || value.presets.length === 0) {
            // 部署没有组合任何预设: 原型整页不渲染, 这里给空态
            status.value = 'unavailable'
            return
        }
        rows.value = value.presets
        authorable.value = value.authorable
        hasDocument.value = value.hasDocument
        // 路径揭示只保留 roster 里还存在的预设
        revealedPaths.value = Object.fromEntries(
            Object.entries(revealedPaths.value).filter(([id]) => value.presets.some(p => p.id === id)),
        )
        status.value = 'ready'
    } catch (err) {
        status.value = 'error'
        pageError.value = err instanceof Error ? err.message : String(err)
    }
}

// ---- 设为默认 ----
async function makeDefault(row: RosterPreset): Promise<void> {
    // 已是默认或加载失败的预设, 点击不动作 (卡片不 disabled, 内部按钮保持可用)
    if (row.isDefault || row.broken !== undefined) return
    const update = api.value?.settings?.update
    if (update === undefined) return
    pageError.value = ''
    try {
        const res = await update({ ns: 'agent-presets', patch: { default: row.id } })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'settings.update failed')
        await load()
    } catch (err) {
        pageError.value = err instanceof Error ? err.message : String(err)
    }
}

// ---- 查看组装 (内置) ----
const viewContent = ref<{ title: string; content: string } | null>(null)

async function view(id: string): Promise<void> {
    const face = api.value?.agentPresets
    if (face?.read === undefined) return
    pageError.value = ''
    try {
        const res = await face.read({ agentPreset: id })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.read failed')
        const value = res.result.value
        if (value) viewContent.value = { title: value.name ?? id, content: value.content }
    } catch (err) {
        pageError.value = err instanceof Error ? err.message : String(err)
    }
}

// ---- 打开目录 / 显示路径 (自定义) ----
/**
 * 已成功交给原生文件管理器的预设 id。
 * 文件管理器窗口可能被主窗口挡住或落在别的桌面，页面保留短暂确认。
 */
const openedNotice = ref<string | null>(null)
let openedNoticeTimer: ReturnType<typeof setTimeout> | undefined

function showOpenedNotice(id: string): void {
    openedNotice.value = id
    clearTimeout(openedNoticeTimer)
    openedNoticeTimer = setTimeout(() => { openedNotice.value = null }, 4000)
}

async function openLocation(id: string): Promise<void> {
    pageError.value = ''
    try {
        const desktop = desktopBridge()
        if (desktop?.isDesktop === true && desktop.revealAgentPreset !== undefined) {
            await desktop.revealAgentPreset(id)
            showOpenedNotice(id)
            return
        }
        const face = api.value?.agentPresets
        if (face?.openDocument === undefined) return
        const res = await face.openDocument({ agentPreset: id })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.openDocument failed')
        const value = res.result.value
        if (value === undefined) return
        if (value.opened) {
            showOpenedNotice(id)
            return
        }
        // 无 opener: 把路径显示为文本, 让用户自己去找
        revealedPaths.value = { ...revealedPaths.value, [id]: value.path }
    } catch (err) {
        pageError.value = err instanceof Error ? err.message : String(err)
    }
}

onUnmounted(() => {
    clearTimeout(openedNoticeTimer)
})

// ---- 复制 ----
interface CopyDraft {
    from: string
    fromTitle: string
    id: string
    name: string
    saving: boolean
    error: string | null
}

const copyDraft = ref<CopyDraft | null>(null)

const PRESET_ID = /^[a-z0-9][a-z0-9-]*$/

const copyBlocker = computed(() => {
    const draft = copyDraft.value
    if (draft === null) return undefined
    if (draft.id === '') return t.value.idRequired
    if (!PRESET_ID.test(draft.id)) return t.value.idInvalid
    if (rows.value.some(row => row.id === draft.id)) return t.value.idTaken
    return undefined
})

function beginCopy(from: string): void {
    const row = rows.value.find(r => r.id === from)
    copyDraft.value = { from, fromTitle: row ? displayOf(row).name : from, id: '', name: '', saving: false, error: null }
}

async function confirmCopy(): Promise<void> {
    const draft = copyDraft.value
    const face = api.value?.agentPresets
    if (draft === null || draft.saving || face?.copy === undefined) return
    if (copyBlocker.value !== undefined) return
    draft.saving = true
    draft.error = null
    try {
        const name = draft.name.trim()
        const res = await face.copy({
            from: draft.from,
            agentPreset: draft.id,
            ...name === '' ? {} : { name },
        })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.copy failed')
        const newId = draft.id
        copyDraft.value = null
        await load()
        // 复制完成后直接带用户到新预设的文件 (原型行为)
        await openLocation(newId)
    } catch (err) {
        if (copyDraft.value) copyDraft.value.error = err instanceof Error ? err.message : String(err)
    } finally {
        if (copyDraft.value) copyDraft.value.saving = false
    }
}

// ---- 删除 ----
const pendingDelete = ref<string | null>(null)
const deleting = ref(false)

async function remove(): Promise<void> {
    const id = pendingDelete.value
    const face = api.value?.agentPresets
    if (id === null || deleting.value || face?.remove === undefined) return
    deleting.value = true
    pageError.value = ''
    try {
        const res = await face.remove({ agentPreset: id })
        if (!res.result.ok) throw new Error(res.result.error?.message ?? 'agentPresets.remove failed')
        pendingDelete.value = null
        await load()
    } catch (err) {
        pageError.value = err instanceof Error ? err.message : String(err)
        pendingDelete.value = null
    } finally {
        deleting.value = false
    }
}

onMounted(() => {
    void load()
})
</script>

<style scoped>
/* 2 列卡片网格; 作为 flex 子项时需防 Chromium auto 行压缩 (见插件清单同款注释) */
.preset-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: max-content;
    gap: 10px;
}

@media (max-width: 680px) {
    .preset-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

.preset-card {
    border-color: rgba(var(--v-theme-border), 0.4) !important;
    cursor: pointer;
}

.preset-card.preset-active {
    border-color: rgba(var(--v-theme-primary), 0.55) !important;
}

.preset-card.preset-broken {
    opacity: 0.7;
}

/* 描述 2 行 clamp */
.preset-desc {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 2.4em;
    white-space: normal;
    opacity: 1;
}

.preset-id {
    font-size: 12px;
    color: rgba(var(--v-theme-on-surface), 0.45);
}

.viewer-code {
    background: rgba(var(--v-theme-on-surface), 0.05);
    border-radius: 8px;
    padding: 12px;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-all;
}

/* 表单标签走 v-text-field 内置 label, 不再需要外部 label 样式 */
</style>
