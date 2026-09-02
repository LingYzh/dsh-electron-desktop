<template>
    <div class="composer-shell">
        <PlanReviewActions v-if="planReview" :review="planReview" />
        <v-card
            v-else-if="pending"
            class="takeover-card"
            elevation="2"
            rounded="xl"
        >
            <template v-if="pending.kind === 'approval'">
                <v-card-title class="text-subtitle-1 d-flex align-center">
                    <v-icon icon="mdi-shield-alert-outline" color="warning" class="mr-2" />
                    需要你的批准
                </v-card-title>
                <v-card-text class="takeover-body">
                    <div class="font-weight-medium">{{ pending.payload.toolName }}</div>
                    <div v-if="pending.payload.reason" class="text-body-2 text-medium-emphasis mt-1">
                        {{ pending.payload.reason }}
                    </div>
                    <v-alert v-if="interactionError" class="mt-3" density="compact" type="error" variant="tonal">
                        {{ interactionError }}
                    </v-alert>
                </v-card-text>
                <v-card-actions class="px-4 pb-4">
                    <v-btn variant="text" :loading="interactionBusy" @click="answerApproval('rejected')">
                        拒绝
                    </v-btn>
                    <v-spacer />
                    <v-btn color="primary" variant="flat" :loading="interactionBusy" @click="answerApproval('allowed-once')">
                        允许一次
                    </v-btn>
                </v-card-actions>
            </template>

            <template v-else>
                <v-card-title class="text-subtitle-1 d-flex align-center">
                    <v-icon icon="mdi-comment-question-outline" class="mr-2" />
                    需要你的回答
                </v-card-title>
                <v-card-text class="takeover-body">
                    <div v-for="question in pending.payload.questions" :key="question.id" class="question-block mb-4">
                        <div class="font-weight-medium mb-2">{{ question.question }}</div>
                        <div v-if="question.detail" class="plan-detail-content mb-3">
                            <MarkdownText :text="question.detail" />
                        </div>
                        <v-select
                            v-if="question.options?.length"
                            v-model="answers[question.id]"
                            class="question-select"
                            :items="question.options"
                            item-title="label"
                            item-value="label"
                            :multiple="question.multiSelect === true"
                            chips
                            density="comfortable"
                            variant="outlined"
                            hide-details
                        />
                        <v-textarea
                            v-else
                            v-model="customAnswers[question.id]"
                            auto-grow
                            rows="2"
                            variant="outlined"
                            hide-details
                        />
                    </div>
                    <v-alert v-if="interactionError" density="compact" type="error" variant="tonal">
                        {{ interactionError }}
                    </v-alert>
                </v-card-text>
                <v-card-actions class="px-4 pb-4">
                    <v-btn variant="text" :loading="interactionBusy" @click="cancelQuestion">
                        取消
                    </v-btn>
                    <v-spacer />
                    <v-btn color="primary" variant="flat" :loading="interactionBusy" @click="answerQuestions">
                        提交
                    </v-btn>
                </v-card-actions>
            </template>
        </v-card>

        <template v-else>
            <v-card class="composer-card" elevation="2">
                <v-list v-if="suggestions.length" class="trigger-menu" density="compact" elevation="5">
                    <template v-for="group in groupViews" :key="group.title">
                        <v-list-subheader>{{ group.title }}</v-list-subheader>
                        <v-list-item
                            v-for="(row, index) in group.rows"
                            :key="row.replacement"
                            :title="row.label"
                            :subtitle="row.detail"
                            :active="group.offset + index === suggestionIndex"
                            @click="pickSuggestion(group.offset + index)"
                        />
                    </template>
                </v-list>

                <div v-if="input.images.length" class="attachment-strip d-flex ga-2 px-3 pt-3 overflow-x-auto">
                    <div v-for="image in input.images" :key="image.id" class="attachment-preview">
                        <button type="button" class="attachment-thumb" @click="previewing = image">
                            <v-img :src="image.previewUrl" width="72" height="72" cover class="rounded-lg" />
                        </button>
                        <button
                            type="button"
                            class="attachment-remove"
                            :aria-label="`移除图片 ${image.file.name}`"
                            @click.stop="controller.removeImage(sessionId, image.id)"
                        >
                            <v-icon icon="mdi-close" size="12" />
                        </button>
                    </div>
                </div>

                <v-overlay
                    :model-value="previewing !== null"
                    class="preview-overlay"
                    @update:model-value="(value: boolean) => { if (!value) previewing = null }"
                >
                    <img v-if="previewing" class="preview-image" :src="previewing.previewUrl" :alt="previewing.file.name" />
                    <v-btn
                        class="preview-close"
                        icon="mdi-close"
                        size="small"
                        variant="tonal"
                        aria-label="关闭预览"
                        @click="previewing = null"
                    />
                </v-overlay>

                <v-textarea
                    ref="composerInput"
                    v-model="draft"
                    class="composer-input"
                    :placeholder="running ? '输入后排队，或选择转向…' : '输入 / 使用命令，输入 @ 引用文件'"
                    auto-grow
                    autofocus
                    rows="1"
                    max-rows="8"
                    variant="plain"
                    hide-details
                    :disabled="disabled"
                    @keydown="handleKeydown"
                    @compositionstart="composing = true"
                    @compositionend="composing = false"
                    @paste="handlePaste"
                />

                <v-alert v-if="input.error || promptError" class="mx-3 mb-2" density="compact" type="error" variant="tonal">
                    {{ input.error || promptError }}
                </v-alert>

                <!-- 提交簇钉在卡片右上角；running 时 stop 与提交并排（提交 = 排队/转向发送） -->
                <div class="composer-submit d-flex align-center ga-1">
                    <v-btn
                        v-if="running"
                        icon="mdi-stop"
                        size="small"
                        variant="tonal"
                        aria-label="停止生成"
                        @click="stop"
                    />
                    <v-btn
                        icon="mdi-arrow-up"
                        size="small"
                        color="primary"
                        variant="flat"
                        :disabled="!canSubmit"
                        :loading="input.submitting"
                        :aria-label="running ? '提交排队或转向消息' : '发送消息'"
                        @click="submit"
                    />
                </div>
            </v-card>

            <div class="composer-controls d-flex align-center ga-1 mt-1 px-1">
                <ConversationControls :session-id="sessionId" />

                <v-spacer />

                <!-- 排队/转向选择只在运行中出现，放下方行避免挤占卡片右上角 -->
                <v-menu v-if="running">
                    <template #activator="{ props: menuProps }">
                        <v-btn
                            v-bind="menuProps"
                            class="text-none"
                            size="small"
                            variant="text"
                            append-icon="mdi-chevron-down"
                        >
                            {{ submitMode === 'queue' ? '排队' : '转向' }}
                        </v-btn>
                    </template>
                    <v-list density="compact">
                        <v-list-item title="排队" subtitle="当前回复完成后发送" @click="submitMode = 'queue'" />
                        <v-list-item title="转向" subtitle="将消息插入当前回合" @click="submitMode = 'steer'" />
                    </v-list>
                </v-menu>

                <ModelSelect :session-id="sessionId" />

                <SessionInfoMeter :session-id="sessionId" />
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type { SkillEntry } from '@deepseek-ai/dsh-api-remotes/client'
import type { ConversationController, DraftImage } from '@deepseek-ai/dsh-client-conversation/src/client/controller.ts'
import type {
    ConversationSnapshot, PendingInteraction, SessionId,
} from '@deepseek-ai/dsh-client-runtime/client'
import { formatFileMention } from '@deepseek-ai/dsh-file-reference/grammar'
import { useSnapshot } from './use-snapshot.ts'
import ConversationControls from './ConversationControls.vue'
import MarkdownText from './MarkdownText.vue'
import ModelSelect from './ModelSelect.vue'
import PlanReviewActions from './PlanReviewActions.vue'
import SessionInfoMeter from './SessionInfoMeter.vue'
import { planReviewOf } from './plan-review.ts'

const props = defineProps<{
    controller: ConversationController
    sessionId: SessionId
    conversation: ConversationSnapshot
    disabled?: boolean
}>()
const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ConversationComposer requires dshCtx')

const input = useSnapshot(props.controller.face(props.sessionId), props.controller.face(props.sessionId).getSnapshot())
const composing = ref(false)
const submitMode = ref<'queue' | 'steer'>('queue')
/** 正在全屏预览的草稿图片；null 表示预览层关闭。 */
const previewing = ref<DraftImage | null>(null)
/** 一条建议行：命令、技能或引用候选的公共形状。 */
interface Suggestion {
    label: string
    detail?: string
    replacement: string
}

/** 建议分组（命令 / 技能 / 引用），渲染时各占一区。 */
interface SuggestionGroup {
    title: string
    rows: Suggestion[]
}

const interactionBusy = ref(false)
const interactionError = ref<string | null>(null)
const answers = ref<Record<string, string | string[]>>({})
const customAnswers = ref<Record<string, string>>({})
const suggestionGroups = ref<SuggestionGroup[]>([])
const suggestionIndex = ref(0)
/** 扁平视图：↑↓ 导航与 pickSuggestion 的下标都基于它（跨组连续）。 */
const suggestions = computed(() => suggestionGroups.value.flatMap(group => group.rows))
/** 每组在扁平数组里的起始下标。 */
const groupViews = computed(() => {
    let offset = 0
    return suggestionGroups.value.map((group) => {
        const view = { ...group, offset }
        offset += group.rows.length
        return view
    })
})
/** 输入框组件实例：鼠标点选建议项后把焦点还给输入框。 */
const composerInput = ref<{ focus?: () => void } | null>(null)
let suggestionRequest: AbortController | null = null

const draft = computed({
    get: () => input.value.draft,
    set: (value: string) => { props.controller.setDraft(props.sessionId, value) },
})
const running = computed(() => props.conversation.running)
const pending = computed(() => props.conversation.pending[0] as PendingInteraction | undefined)
const promptError = computed(() => props.conversation.promptError?.error.message ?? null)
const canSubmit = computed(() => !props.disabled && !input.value.submitting
    && (input.value.draft.trim() !== '' || input.value.images.length > 0))
const planReview = computed(() => planReviewOf(pending.value))

watch(draft, (value) => {
    void updateSuggestions(value)
})

watch(pending, (next) => {
    if (next?.kind !== 'question') return
    for (const question of next.payload.questions) {
        if (answers.value[question.id] === undefined && question.options?.length) {
            answers.value[question.id] = question.options[0]?.label ?? ''
        }
    }
}, { immediate: true })

// 预览中的图片被移除时关掉预览层（对齐原型 ComposerAttachments 的行为）
watch(() => input.value.images, (images) => {
    if (previewing.value !== null && !images.some(image => image.id === previewing.value?.id)) {
        previewing.value = null
    }
})

onBeforeUnmount(() => {
    suggestionRequest?.abort()
})

function handleKeydown(event: KeyboardEvent): void {
    if (suggestions.value.length > 0 && event.key === 'ArrowDown') {
        event.preventDefault()
        suggestionIndex.value = (suggestionIndex.value + 1) % suggestions.value.length
        return
    }
    if (suggestions.value.length > 0 && event.key === 'ArrowUp') {
        event.preventDefault()
        suggestionIndex.value = (suggestionIndex.value - 1 + suggestions.value.length) % suggestions.value.length
        return
    }
    if (suggestions.value.length > 0 && event.key === 'Escape') {
        event.preventDefault()
        suggestionGroups.value = []
        return
    }
    if (event.key !== 'Enter' || event.shiftKey || composing.value) return
    event.preventDefault()
    if (suggestions.value.length > 0) {
        pickSuggestion(suggestionIndex.value)
        return
    }
    if (canSubmit.value) void submit()
}

async function updateSuggestions(value: string): Promise<void> {
    suggestionRequest?.abort()
    const match = value.match(/(^|\s)([/@])([^\s]*)$/u)
    if (match === null) {
        suggestionGroups.value = []
        return
    }
    const trigger = match[2] as '/' | '@'
    const query = match[3] ?? ''
    const request = new AbortController()
    suggestionRequest = request
    try {
        let groups: SuggestionGroup[]
        if (trigger === '/') {
            groups = await slashSuggestions(query)
        } else {
            const rows = (await referenceSuggestions(query, request.signal)).slice(0, 10)
            groups = rows.length === 0 ? [] : [{ title: '引用', rows }]
        }
        if (request.signal.aborted) return
        suggestionGroups.value = groups
        suggestionIndex.value = 0
    } catch {
        if (!request.signal.aborted) suggestionGroups.value = []
    }
}

/**
 * "/" 建议 = 注册命令 + 技能目录。选中技能落的是字面量 /name 文本，
 * 提交时由宿主 pre-step 识别注入（dsh-tool-skill），不需要专用调用通道。
 * 注意 commands.list 不能传 AbortSignal：该远端方法未声明 cancellation，
 * 多传实参会被 api-gateway 的参数个数检查直接抛错（"/" 菜单曾因此永不弹出）。
 * 过期响应由 updateSuggestions 的 request.signal.aborted 检查丢弃。
 */
async function slashSuggestions(query: string) {
    const [commands, skills] = await Promise.all([
        ctx.remote.commands.list(props.sessionId),
        skillsCatalog(),
    ])
    const normalized = query.toLocaleLowerCase()
    const commandRows = (commands.ok ? commands.value : [])
        .filter(command => command.name.toLocaleLowerCase().includes(normalized))
        .map(command => ({
            label: `/${command.name}`,
            detail: command.description,
            replacement: `/${command.name} `,
        }))
    const skillRows = skills
        .filter(skill => skill.name.toLocaleLowerCase().includes(normalized))
        .map(skill => ({
            label: `/${skill.name}`,
            detail: skill.description,
            replacement: `/${skill.name} `,
        }))
    return [
        { title: '命令', rows: commandRows.slice(0, 10) },
        { title: '技能', rows: skillRows.slice(0, 10) },
    ].filter(group => group.rows.length > 0)
}

/** 技能目录单飞缓存；组件按 :key="currentId" 随会话重挂载，缓存边界即会话。 */
let skillsPromise: Promise<readonly SkillEntry[]> | undefined

function skillsCatalog(): Promise<readonly SkillEntry[]> {
    skillsPromise ??= ctx.connection.api.skills.list({ sessionId: props.sessionId })
        .then(response => response.result.ok ? response.result.value.skills : [])
        .catch(() => [])
    return skillsPromise
}

async function referenceSuggestions(query: string, signal: AbortSignal) {
    const [files, sessions] = await Promise.all([
        ctx.remote.fileReferences.list(props.sessionId, query, signal),
        ctx.remote.sessionReferenceResolver.candidates(props.sessionId, query, signal),
    ])
    const fileRows = files.ok ? files.value.flatMap((candidate) => {
        const mention = formatFileMention(candidate, false)
        if (mention === undefined) return []
        return [{
            label: candidate.path,
            detail: candidate.kind === 'directory' ? '目录' : '文件',
            replacement: `${mention} `,
        }]
    }) : []
    const sessionRows = sessions.ok ? sessions.value.map(candidate => ({
        label: candidate.label,
        detail: candidate.cwd,
        replacement: `${candidate.mention} `,
    })) : []
    return [...fileRows, ...sessionRows]
}

function pickSuggestion(index: number): void {
    const suggestion = suggestions.value[index]
    if (suggestion === undefined) return
    const value = draft.value
    const match = value.match(/(^|\s)([/@])([^\s]*)$/u)
    if (match === null || match.index === undefined) return
    const prefixLength = match[1]?.length ?? 0
    const triggerStart = match.index + prefixLength
    draft.value = `${value.slice(0, triggerStart)}${suggestion.replacement}`
    suggestions.value = []
    composerInput.value?.focus?.()
}

function handlePaste(event: ClipboardEvent): void {
    const files = [...(event.clipboardData?.files ?? [])].filter(file => file.type.startsWith('image/'))
    if (files.length === 0) return
    event.preventDefault()
    props.controller.addImages(props.sessionId, files)
}

async function submit(): Promise<void> {
    await props.controller.submit(props.sessionId, running.value ? submitMode.value : 'queue')
}

async function stop(): Promise<void> {
    await props.controller.stop(props.sessionId)
}

async function answerApproval(outcome: 'allowed-once' | 'rejected'): Promise<void> {
    const wait = pending.value
    if (wait?.kind !== 'approval' || interactionBusy.value) return
    interactionBusy.value = true
    interactionError.value = null
    try {
        const receipt = await wait.respond({
            ok: true,
            value: { sessionId: wait.sessionId, approvalId: wait.payload.approvalId, outcome },
        })
        if (!receipt.accepted) throw new Error(receipt.reason)
    } catch (error) {
        interactionError.value = error instanceof Error ? error.message : String(error)
    } finally {
        interactionBusy.value = false
    }
}

async function answerQuestions(): Promise<void> {
    const wait = pending.value
    if (wait?.kind !== 'question' || interactionBusy.value) return
    const batch = wait.payload.questions.map((question) => {
        const selectedValue = answers.value[question.id]
        const selected = Array.isArray(selectedValue)
            ? selectedValue
            : selectedValue === undefined || selectedValue === '' ? [] : [selectedValue]
        const custom = customAnswers.value[question.id]?.trim()
        return { id: question.id, selected, ...(custom ? { custom } : {}) }
    })
    interactionBusy.value = true
    interactionError.value = null
    try {
        const receipt = await wait.respond({
            ok: true,
            value: { sessionId: wait.sessionId, answer: { answers: batch } },
        })
        if (!receipt.accepted) throw new Error(receipt.reason)
    } catch (error) {
        interactionError.value = error instanceof Error ? error.message : String(error)
    } finally {
        interactionBusy.value = false
    }
}

async function cancelQuestion(): Promise<void> {
    const wait = pending.value
    if (wait?.kind !== 'question' || interactionBusy.value) return
    interactionBusy.value = true
    interactionError.value = null
    try {
        const receipt = await wait.respond({
            ok: false,
            error: { code: 'cancelled', message: 'the user closed this question request', details: {} },
        })
        if (!receipt.accepted) throw new Error(receipt.reason)
    } catch (error) {
        interactionError.value = error instanceof Error ? error.message : String(error)
    } finally {
        interactionBusy.value = false
    }
}
</script>

<style scoped>
.composer-shell {
    width: min(820px, calc(100% - 32px));
    margin: 0 auto;
    /* 收窄可能来自计划面板分栏而非视口（ConversationPage 的 has-plan-panel
       会把工作区压到几百 px），媒体查询抓不到，必须用容器查询。
       shell 宽度是显式公式而非内容撑开，inline-size containment 安全。 */
    container-type: inline-size;
}

.composer-card {
    position: relative;
    /* v-expansion-panels（思考过程/上下文引用）自带 z-index:1；卡片整体必须压过它们，
       否则浮出卡片上方的建议菜单会被对话区面板遮盖 */
    z-index: 2;
    /* v-card 默认 overflow:hidden 会把定位到卡片上方的建议菜单整个裁掉 */
    overflow: visible;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.11);
    background: rgba(var(--v-theme-surface), 0.96);
    backdrop-filter: blur(18px);
}

.takeover-card {
    position: relative;
    display: flex;
    flex-direction: column;
    max-height: min(65vh, 560px);
    border: 1px solid rgba(var(--v-theme-on-surface), 0.11);
    background: rgba(var(--v-theme-surface), 0.96);
    backdrop-filter: blur(18px);
}

.takeover-card :deep(.v-card-title),
.takeover-card :deep(.v-card-actions) {
    flex-shrink: 0;
}

.takeover-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-inline: 20px;
}

.plan-detail-content {
    line-height: 1.6;
}

.trigger-menu {
    position: absolute;
    z-index: 12;
    right: 0;
    bottom: calc(100% + 8px);
    left: 0;
    max-height: 340px;
    overflow-y: auto;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.11);
    border-radius: 14px;
}

.composer-input :deep(.v-field__input) {
    /* 右侧为绝对定位的提交簇留出空间 */
    padding: 12px 48px 6px 16px;
    line-height: 1.55;
}

.composer-submit {
    position: absolute;
    z-index: 1;
    top: 4px;
    right: 8px;
}

.attachment-preview {
    position: relative;
    flex: 0 0 auto;
}

.attachment-thumb {
    display: block;
    padding: 0;
    border: none;
    background: none;
    cursor: zoom-in;
}

/* 18px 小圆点置于缩略图内右上角（对齐原型 AttachmentRail），
   深色半透明底保证在任何图片上都可读 */
.attachment-remove {
    position: absolute;
    top: 4px;
    right: 4px;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    cursor: pointer;
}

/* v-overlay teleport 到 body，天然避开 .composer-card 的 backdrop-filter
  （filter 祖先会把 fixed 后代圈进自己的盒内）；遮罩点击与 Esc 关闭由
   VOverlay 自带，点图片本身不关（close-on-back 只对 scrim 生效） */
.preview-overlay :deep(.v-overlay__content) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
}

.preview-image {
    max-width: 92vw;
    max-height: 92vh;
    object-fit: contain;
    border-radius: 8px;
}

.question-block:last-child {
    margin-bottom: 0 !important;
}

.preview-close {
    position: fixed;
    top: 16px;
    right: 16px;
}

@container (max-width: 480px) {
    .takeover-body {
        padding-inline: 14px;
    }
}
</style>
