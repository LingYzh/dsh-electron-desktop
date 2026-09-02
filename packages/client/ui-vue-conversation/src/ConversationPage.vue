<template>
    <div class="conversation-page">
        <header class="conversation-header d-flex align-center px-4">
            <div class="overflow-hidden">
                <div class="text-body-2 font-weight-medium text-truncate">
                    {{ currentSummary?.displayTitle || '新会话' }}
                </div>
                <div v-if="currentSummary?.cwd" class="text-caption text-medium-emphasis text-truncate">
                    {{ currentSummary.cwd }}
                </div>
            </div>
            <v-chip
                v-if="currentSummary?.agentPreset"
                class="ml-3"
                size="small"
                variant="tonal"
                prepend-icon="mdi-account-cog-outline"
            >
                {{ currentSummary.agentPreset }}
            </v-chip>
            <v-spacer />
            <v-btn
                v-if="currentPlan && !isPlanPanelOpen"
                icon="mdi-clipboard-text-outline"
                size="small"
                variant="text"
                aria-label="显示计划"
                @click="showPlan"
            />
            <v-btn
                v-if="currentId"
                icon="mdi-source-fork"
                size="small"
                variant="text"
                aria-label="分叉会话"
                @click="forkSession"
            />
            <v-btn
                v-if="detailsTarget"
                icon="mdi-information-outline"
                size="small"
                variant="text"
                aria-label="打开详情"
                @click="detailsOpen = true"
            />
            <v-menu v-if="currentId">
                <template #activator="{ props: menuProps }">
                    <v-btn
                        v-bind="menuProps"
                        icon="mdi-dots-horizontal"
                        size="small"
                        variant="text"
                        aria-label="会话操作"
                    />
                </template>
                <v-list density="compact">
                    <v-list-item prepend-icon="mdi-pencil-outline" title="重命名" @click="openRename" />
                    <v-list-item prepend-icon="mdi-archive-outline" title="归档" @click="archiveSession" />
                </v-list>
            </v-menu>
        </header>

        <main
            v-if="currentId && conversation"
            ref="conversationMain"
            class="conversation-main"
            :class="{ 'has-plan-panel': isPlanPanelOpen }"
            :style="conversationMainStyle"
        >
            <section class="conversation-workspace">
                <div
                    ref="scrollport"
                    class="transcript"
                    @scroll="handleScroll"
                >
                    <div class="transcript-inner">
                        <div class="history-control d-flex justify-center mb-5">
                            <v-btn
                                v-if="conversation.hasMore"
                                class="text-none"
                                size="small"
                                variant="text"
                                :loading="conversation.loadingOlder"
                                prepend-icon="mdi-history"
                                @click="loadOlder"
                            >
                                加载更早消息
                            </v-btn>
                            <v-alert
                                v-else-if="conversation.openState === 'error'"
                                density="compact"
                                type="error"
                                variant="tonal"
                            >
                                {{ conversation.openError?.message || '历史加载失败' }}
                            </v-alert>
                        </div>

                        <section v-if="showHero" class="session-hero text-center">
                            <div class="hero-mark mb-5">DSH</div>
                            <h1 class="text-h4 font-weight-medium mb-2">今天想一起完成什么？</h1>
                            <p class="text-body-2 text-medium-emphasis mb-6">
                                选择工作区与 Agent 预设，然后开始会话。
                            </p>
                            <div class="d-flex justify-center flex-wrap ga-2">
                                <v-menu>
                                    <template #activator="{ props: menuProps }">
                                        <v-btn
                                            v-bind="menuProps"
                                            class="text-none"
                                            variant="outlined"
                                            prepend-icon="mdi-folder-outline"
                                            append-icon="mdi-chevron-down"
                                        >
                                            {{ currentWorkspace?.title || '选择工作区' }}
                                        </v-btn>
                                    </template>
                                    <v-list density="compact" min-width="280">
                                        <v-list-item
                                            v-for="workspace in workspaceSnapshot.items"
                                            :key="workspace.workspaceId"
                                            :title="workspace.title"
                                            :subtitle="workspace.path"
                                            @click="selectWorkspace(workspace.workspaceId)"
                                        />
                                        <v-divider />
                                        <v-list-item prepend-icon="mdi-folder-plus-outline" title="添加工作区" @click="addWorkspace" />
                                    </v-list>
                                </v-menu>

                                <v-select
                                    v-if="presetOptions.length"
                                    v-model="selectedPreset"
                                    class="preset-select"
                                    :items="presetOptions"
                                    item-title="title"
                                    item-value="id"
                                    density="compact"
                                    variant="outlined"
                                    hide-details
                                    :loading="presetLoading"
                                    :disabled="!conversation.blank"
                                    @update:model-value="selectPreset"
                                />
                            </div>
                            <v-alert v-if="heroError" class="mt-4 mx-auto" max-width="560" density="compact" type="error" variant="tonal">
                                {{ heroError }}
                            </v-alert>
                        </section>

                        <div v-else class="message-list d-flex flex-column ga-6">
                            <ConversationMessage
                                v-for="node in conversation.nodes"
                                :key="`${node.kind}:${node.seq}`"
                                :node="node"
                                :session-id="currentId"
                                @inspect-tool="inspectTool"
                            />

                            <article v-if="conversation.partial" class="assistant-partial">
                                <template v-for="(block, index) in conversation.partial.blocks" :key="index">
                                    <MarkdownText v-if="block.kind === 'text'" :text="block.text" />
                                    <v-expansion-panels v-else-if="block.kind === 'reasoning'" variant="accordion" class="my-2">
                                        <v-expansion-panel elevation="0">
                                            <v-expansion-panel-title class="text-caption text-medium-emphasis">
                                                正在思考
                                            </v-expansion-panel-title>
                                            <v-expansion-panel-text>
                                                <MarkdownText :text="block.text" />
                                            </v-expansion-panel-text>
                                        </v-expansion-panel>
                                    </v-expansion-panels>
                                </template>
                                <span class="stream-caret" />
                            </article>

                            <ToolCallCard
                                v-for="call in conversation.runningCalls"
                                :key="call.callId"
                                class="running-tool"
                                running
                                :title="call.name"
                                :call-view="call.callView"
                                @inspect="inspectTool({ title: call.name, value: call })"
                            />

                            <div v-if="conversation.queue.length" class="queue-list d-flex flex-column ga-2">
                                <v-card v-for="item in conversation.queue" :key="item.id" variant="tonal">
                                    <v-card-text class="d-flex align-center text-body-2 py-2">
                                        <v-icon icon="mdi-tray-full" size="16" class="mr-2" />
                                        <span class="text-truncate">{{ item.preview }}</span>
                                        <v-chip class="ml-auto" size="x-small" variant="text">
                                            {{ item.placement === 'queued' ? '排队中' : '转向中' }}
                                        </v-chip>
                                    </v-card-text>
                                </v-card>
                            </div>
                        </div>
                    </div>
                </div>

                <footer ref="composerRegion" class="composer-region">
                    <v-btn
                        v-if="showReturnToBottom"
                        class="return-bottom"
                        icon="mdi-arrow-down"
                        size="small"
                        elevation="3"
                        aria-label="返回底部"
                        @click="scrollToBottom(true)"
                    />
                    <ConversationComposer
                        :key="currentId"
                        :controller="controller"
                        :session-id="currentId"
                        :conversation="conversation"
                        :disabled="conversation.removed || conversation.openState !== 'open'"
                    />
                </footer>
            </section>

            <aside v-if="isPlanPanelOpen && currentPlan" class="plan-sidebar">
                <div
                    ref="planResizeHandle"
                    class="plan-resize-handle"
                    :class="{ 'is-resizing': isPlanResizing }"
                    role="separator"
                    aria-label="调整计划面板宽度"
                    aria-orientation="vertical"
                    tabindex="0"
                    @pointerdown="startPlanResize"
                    @pointermove="resizePlan"
                    @pointerup="finishPlanResize"
                    @pointercancel="finishPlanResize"
                    @lostpointercapture="finishPlanResize"
                    @keydown.left.prevent="adjustPlanWidth(16)"
                    @keydown.right.prevent="adjustPlanWidth(-16)"
                />
                <PlanSidebar :plan="currentPlan" @close="closePlan" />
            </aside>
        </main>

        <main v-else class="empty-workspace d-flex align-center justify-center pa-6">
            <v-card class="empty-card text-center pa-8" max-width="560" variant="flat" rounded="xl">
                <div class="hero-mark mx-auto mb-5">DSH</div>
                <h1 class="text-h4 font-weight-medium mb-3">开始一个新会话</h1>
                <p class="text-body-2 text-medium-emphasis mb-6">
                    {{ workspaceSnapshot.items.length === 0 ? '先选择一个目录作为工作区。' : '在工作区中创建或打开会话。' }}
                </p>
                <v-btn
                    v-if="workspaceSnapshot.items.length === 0"
                    color="primary"
                    variant="flat"
                    prepend-icon="mdi-folder-plus-outline"
                    :loading="workspaceBusy"
                    @click="addWorkspace"
                >
                    选择目录
                </v-btn>
                <v-btn
                    v-else
                    color="primary"
                    variant="flat"
                    prepend-icon="mdi-plus"
                    @click="ctx.workspaces.startSession()"
                >
                    新建会话
                </v-btn>
                <v-alert v-if="heroError" class="mt-4" density="compact" type="error" variant="tonal">
                    {{ heroError }}
                </v-alert>
            </v-card>
        </main>

        <v-navigation-drawer v-model="detailsOpen" location="right" temporary width="420">
            <div class="d-flex align-center px-4 py-3 border-b">
                <div class="font-weight-medium text-truncate">{{ detailsTarget?.title || '详情' }}</div>
                <v-spacer />
                <v-btn icon="mdi-close" size="small" variant="text" @click="detailsOpen = false" />
            </div>
            <v-tabs v-model="detailsTab" grow density="compact">
                <v-tab value="details">详情</v-tab>
                <v-tab value="trajectory">Trajectory</v-tab>
            </v-tabs>
            <v-window v-model="detailsTab">
                <v-window-item value="details">
                    <pre class="details-json pa-4">{{ pretty(detailsTarget?.value) }}</pre>
                </v-window-item>
                <v-window-item value="trajectory">
                    <v-timeline side="end" density="compact" class="pa-4">
                        <v-timeline-item
                            v-for="node in conversation?.nodes || []"
                            :key="`${node.kind}:${node.seq}`"
                            size="x-small"
                            :dot-color="node.kind === 'turn-error' ? 'error' : 'primary'"
                        >
                            <div class="text-caption">{{ node.kind }} · #{{ node.seq }}</div>
                        </v-timeline-item>
                    </v-timeline>
                </v-window-item>
            </v-window>
        </v-navigation-drawer>

        <v-dialog v-model="renameOpen" max-width="440">
            <v-card title="重命名会话">
                <v-card-text>
                    <v-text-field
                        v-model="renameTitle"
                        label="会话名称"
                        variant="outlined"
                        autofocus
                        hide-details
                        @keydown.enter="renameSession"
                    />
                </v-card-text>
                <v-card-actions>
                    <v-spacer />
                    <v-btn variant="text" @click="renameOpen = false">取消</v-btn>
                    <v-btn color="primary" variant="flat" :loading="renameBusy" @click="renameSession">保存</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection/client'
import { ConversationController } from '@deepseek-ai/dsh-client-conversation/src/client/controller.ts'
import type { ConversationSnapshot, SessionId, WorkspaceId } from '@deepseek-ai/dsh-client-runtime/client'
import ConversationComposer from './ConversationComposer.vue'
import ConversationMessage from './ConversationMessage.vue'
import MarkdownText from './MarkdownText.vue'
import PlanSidebar from './PlanSidebar.vue'
import ToolCallCard from './ToolCallCard.vue'
import {
    clampPlanPanelWidth, dismissPlan, isPlanPanelOpen as panelOpen, readPlanPanelState,
    reopenPlan, resizePlanPanelWidth, writePlanPanelState, type PlanPanelState,
} from './plan-panel-state.ts'
import { latestPlanOf, planReviewOf } from './plan-review.ts'
import { useDynamicSnapshot, useSnapshot } from './use-snapshot.ts'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ConversationPage requires dshCtx')

const EMPTY_CONVERSATION: ConversationSnapshot = {
    sessionId: '' as SessionId,
    views: { get: () => undefined },
    chat: {
        order: [],
        nodes: { get: () => undefined, values: () => [] },
        locations: { getTurn: () => [], getStep: () => [] },
        timeline: { turnOrder: [], turns: new Map() },
        legacy: {
            nodes: [], turnTimings: new Map(), turnEnds: new Map(), partial: null, runningCalls: [],
        },
    },
    nodes: [],
    turnTimings: new Map(),
    turnEnds: new Map(),
    partial: null,
    runningCalls: [],
    pending: [],
    queue: [],
    running: false,
    subagent: null,
    composerPhase: 'blank',
    removed: false,
    openState: 'cold',
    openError: null,
    hasMore: false,
    loadingOlder: false,
    promptError: null,
    blank: true,
    lastAgentError: null,
}

const controller = new ConversationController(ctx.sessions, ctx.workspaces)
const sessionSnapshot = useSnapshot(ctx.sessions.list, ctx.sessions.list.getSnapshot())
const workspaceSnapshot = useSnapshot(ctx.workspaces.list, ctx.workspaces.list.getSnapshot())
const currentId = computed(() => sessionSnapshot.value.current)
const currentSummary = computed(() => currentId.value === undefined ? undefined : sessionSnapshot.value.byId[currentId.value])
const sessionSource = computed(() => currentId.value === undefined
    ? undefined
    : ctx.sessions.binding(currentId.value)?.session)
const conversation = useDynamicSnapshot(sessionSource, EMPTY_CONVERSATION)
const currentWorkspace = computed(() => workspaceSnapshot.value.items.find(workspace =>
    currentId.value !== undefined && workspace.sessionIds.includes(currentId.value)))
const showHero = computed(() => conversation.value.composerPhase === 'blank' && conversation.value.nodes.length === 0)
const currentPlan = computed(() => latestPlanOf(conversation.value)
    ?? planReviewOf(conversation.value.pending[0]))
const planPanelState = ref(readPlanPanelState())

const scrollport = ref<HTMLElement | null>(null)
const conversationMain = ref<HTMLElement | null>(null)
const composerRegion = ref<HTMLElement | null>(null)
const planResizeHandle = ref<HTMLElement | null>(null)
const following = ref(true)
const showReturnToBottom = ref(false)
const conversationMainWidth = ref(0)
const isPlanResizing = ref(false)
const detailsOpen = ref(false)
const detailsTab = ref<'details' | 'trajectory'>('details')
const detailsTarget = ref<{ title: string; value: unknown } | null>(null)
const renameOpen = ref(false)
const renameTitle = ref('')
const renameBusy = ref(false)
const workspaceBusy = ref(false)
const heroError = ref<string | null>(null)
const presetLoading = ref(false)
const selectedPreset = ref('')
const presetOptions = ref<Array<{ id: string; title: string }>>([])

interface PlanResizeState {
    readonly pointerId: number
    readonly startClientX: number
    readonly startWidth: number
}

let activePlanResize: PlanResizeState | undefined
let planResizeObserver: ResizeObserver | undefined
let composerResizeObserver: ResizeObserver | undefined

const effectivePlanWidth = computed(() => conversationMainWidth.value > 0
    ? clampPlanPanelWidth(planPanelState.value.width, conversationMainWidth.value)
    : planPanelState.value.width)
const isPlanPanelOpen = computed(() => {
    const sessionId = currentId.value
    const plan = currentPlan.value
    return sessionId !== undefined && plan !== undefined && panelOpen(planPanelState.value, String(sessionId), plan.id)
})
const conversationMainStyle = computed(() => ({ '--plan-panel-width': `${effectivePlanWidth.value}px` }))

watch(() => [conversation.value.nodes.length, conversation.value.partial?.blocks, conversation.value.runningCalls.length], () => {
    if (following.value) void nextTick(() => { scrollToBottom(false) })
})
watch(currentId, () => {
    following.value = true
    showReturnToBottom.value = false
    detailsOpen.value = false
    void nextTick(() => { scrollToBottom(false) })
})
watch(() => currentSummary.value?.agentPreset, (preset) => {
    if (preset !== undefined) selectedPreset.value = preset
})
watch(conversationMain, (element) => {
    planResizeObserver?.disconnect()
    planResizeObserver = undefined
    conversationMainWidth.value = element?.clientWidth ?? 0
    if (element === null || typeof ResizeObserver === 'undefined') return
    planResizeObserver = new ResizeObserver(() => {
        conversationMainWidth.value = element.clientWidth
    })
    planResizeObserver.observe(element)
}, { flush: 'post' })

// composer 高度变化（多行输入、附件条、takeover 卡）会挤压 transcript 的可见高度；
// 正在跟随底部时重新钉底，避免用户被"甩离底部"
watch(composerRegion, (element) => {
    composerResizeObserver?.disconnect()
    composerResizeObserver = undefined
    if (element === null || typeof ResizeObserver === 'undefined') return
    composerResizeObserver = new ResizeObserver(() => {
        if (following.value) scrollToBottom(false)
    })
    composerResizeObserver.observe(element)
}, { flush: 'post' })

onMounted(() => {
    void loadPresets()
    void nextTick(() => { scrollToBottom(false) })
})

onBeforeUnmount(() => {
    planResizeObserver?.disconnect()
    composerResizeObserver?.disconnect()
    const resize = activePlanResize
    const handle = planResizeHandle.value
    if (resize !== undefined && handle?.hasPointerCapture(resize.pointerId)) {
        handle.releasePointerCapture(resize.pointerId)
    }
    activePlanResize = undefined
    isPlanResizing.value = false
})

function closePlan(): void {
    const sessionId = currentId.value
    const plan = currentPlan.value
    if (sessionId === undefined || plan === undefined) return
    savePlanPanelState(dismissPlan(planPanelState.value, String(sessionId), plan.id))
}

function showPlan(): void {
    const sessionId = currentId.value
    if (sessionId === undefined) return
    savePlanPanelState(reopenPlan(planPanelState.value, String(sessionId)))
}

function startPlanResize(event: PointerEvent): void {
    if (event.button !== 0) return
    const handle = event.currentTarget
    if (!(handle instanceof HTMLElement)) return
    event.preventDefault()
    activePlanResize = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startWidth: effectivePlanWidth.value,
    }
    isPlanResizing.value = true
    handle.setPointerCapture(event.pointerId)
}

function resizePlan(event: PointerEvent): void {
    const resize = activePlanResize
    if (resize === undefined || resize.pointerId !== event.pointerId) return
    const workspaceWidth = conversationMainWidth.value
    const nextWidth = workspaceWidth > 0
        ? resizePlanPanelWidth(resize.startWidth, resize.startClientX, event.clientX, workspaceWidth)
        : resize.startWidth + resize.startClientX - event.clientX
    setPlanWidth(nextWidth, false)
}

function finishPlanResize(event: PointerEvent): void {
    const resize = activePlanResize
    if (resize === undefined || resize.pointerId !== event.pointerId) return
    activePlanResize = undefined
    isPlanResizing.value = false
    const handle = event.currentTarget
    if (handle instanceof HTMLElement && handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId)
    }
    writePlanPanelState(planPanelState.value)
}

function adjustPlanWidth(delta: number): void {
    setPlanWidth(effectivePlanWidth.value + delta, true)
}

function setPlanWidth(width: number, persist: boolean): void {
    const nextWidth = conversationMainWidth.value > 0
        ? clampPlanPanelWidth(width, conversationMainWidth.value)
        : width
    planPanelState.value = { ...planPanelState.value, width: nextWidth }
    if (persist) writePlanPanelState(planPanelState.value)
}

function savePlanPanelState(next: PlanPanelState): void {
    planPanelState.value = next
    writePlanPanelState(next)
}

function handleScroll(): void {
    const element = scrollport.value
    if (element === null) return
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight
    following.value = distance < 96
    showReturnToBottom.value = distance >= 160
}

function scrollToBottom(smooth: boolean): void {
    const element = scrollport.value
    if (element === null) return
    element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
    following.value = true
    showReturnToBottom.value = false
}

async function loadOlder(): Promise<void> {
    if (currentId.value === undefined || conversation.value.loadingOlder) return
    const element = scrollport.value
    const previousHeight = element?.scrollHeight ?? 0
    await controller.loadOlder(currentId.value)
    await nextTick()
    if (element !== null) element.scrollTop += element.scrollHeight - previousHeight
}

async function addWorkspace(): Promise<void> {
    if (workspaceBusy.value) return
    workspaceBusy.value = true
    heroError.value = null
    try {
        const path = await ctx.workspaces.pickDirectory()
        if (path === null) return
        const workspace = await ctx.workspaces.create({ path })
        await selectWorkspace(workspace.workspaceId)
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    } finally {
        workspaceBusy.value = false
    }
}

async function selectWorkspace(workspaceId: WorkspaceId): Promise<void> {
    heroError.value = null
    try {
        const sessionId = await ctx.workspaces.connectWorkspace(workspaceId)
        ctx.sessions.open(sessionId)
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    }
}

async function loadPresets(): Promise<void> {
    presetLoading.value = true
    try {
        const response = await ctx.connection.api.agentPresets.list({})
        if (!response.result.ok) throw new Error(response.result.error.message)
        presetOptions.value = response.result.value.presets
            .filter(preset => preset.broken === undefined)
            .map(preset => ({ id: preset.id, title: preset.name || preset.id }))
        selectedPreset.value = currentSummary.value?.agentPreset
            ?? response.result.value.presets.find(preset => preset.isDefault)?.id
            ?? presetOptions.value[0]?.id
            ?? ''
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    } finally {
        presetLoading.value = false
    }
}

async function selectPreset(preset: string): Promise<void> {
    const sessionId = currentId.value
    if (sessionId === undefined || !conversation.value.blank || preset === '') return
    heroError.value = null
    presetLoading.value = true
    try {
        const response = await ctx.connection.api.agentPresets.select({ sessionId, agentPreset: preset })
        if (!response.result.ok) throw new Error(response.result.error.message)
        selectedPreset.value = response.result.value.agentPreset
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    } finally {
        presetLoading.value = false
    }
}

function inspectTool(target: { title: string; value: unknown }): void {
    detailsTarget.value = target
    detailsTab.value = 'details'
    detailsOpen.value = true
}

function openRename(): void {
    renameTitle.value = currentSummary.value?.displayTitle ?? ''
    renameOpen.value = true
}

async function renameSession(): Promise<void> {
    const sessionId = currentId.value
    const title = renameTitle.value.trim()
    if (sessionId === undefined || title === '') return
    const session = ctx.sessions.binding(sessionId)?.session
    if (session === undefined) return
    renameBusy.value = true
    const result = await session.rename(title)
    renameBusy.value = false
    if (!result.ok) {
        heroError.value = result.error.message
        return
    }
    renameOpen.value = false
}

async function archiveSession(): Promise<void> {
    if (currentId.value === undefined) return
    try {
        await ctx.workspaces.archiveSession(currentId.value)
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    }
}

async function forkSession(): Promise<void> {
    const sessionId = currentId.value
    if (sessionId === undefined) return
    const seq = conversation.value.nodes.at(-1)?.seq
    try {
        const childId = await ctx.sessions.fork({ sessionId, ...(seq === undefined ? {} : { atSeq: seq }), increaseTitle: true })
        ctx.sessions.open(childId)
    } catch (error) {
        heroError.value = error instanceof Error ? error.message : String(error)
    }
}

function pretty(value: unknown): string {
    if (value === undefined) return ''
    try {
        return JSON.stringify(value, null, 2)
    } catch {
        return String(value)
    }
}
</script>

<style scoped>
.conversation-page {
    display: grid;
    height: 100vh;
    grid-template-rows: 58px minmax(0, 1fr);
    overflow: hidden;
}

.conversation-header {
    position: relative;
    z-index: 5;
    height: 58px;
    border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
    background: rgba(var(--v-theme-background), 0.86);
    backdrop-filter: blur(16px);
}

.conversation-main {
    display: grid;
    min-width: 0;
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
}

.conversation-main.has-plan-panel {
    grid-template-columns: minmax(0, 1fr) var(--plan-panel-width);
}

.conversation-workspace {
    /* 对话区与输入区同一文档流：transcript 占剩余高度，composer 按内容量挤占 */
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
}

.transcript {
    flex: 1 1 0%;
    min-height: 0;
    overflow-y: auto;
    scroll-padding-block: 20px;
}

.transcript-inner {
    width: min(860px, calc(100% - 40px));
    min-height: 100%;
    margin: 0 auto;
    padding: 30px 0 16px;
}

.session-hero {
    margin: 12vh auto 0;
}

.hero-mark {
    display: grid;
    width: 58px;
    height: 58px;
    place-items: center;
    border: 1px solid rgba(var(--v-theme-primary), 0.22);
    border-radius: 18px;
    background: rgba(var(--v-theme-primary), 0.1);
    color: rgb(var(--v-theme-primary));
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.08em;
}

.preset-select {
    width: 220px;
    flex: 0 0 auto;
}

.message-list {
    padding-top: 1rem;
}

.assistant-partial,
.running-tool,
.queue-list {
    max-width: 820px;
}

.stream-caret {
    display: inline-block;
    width: 7px;
    height: 15px;
    margin-left: 3px;
    vertical-align: -2px;
    background: rgb(var(--v-theme-primary));
    animation: blink 0.9s steps(2, jump-none) infinite;
}

.composer-region {
    position: relative;
    flex: 0 0 auto;
    padding: 12px 0 16px;
}

.return-bottom {
    /* 锚在 composer-region 顶缘上方，与 composer 实际高度联动，不再用预估值 */
    position: absolute;
    z-index: 6;
    right: 24px;
    bottom: calc(100% + 16px);
}

.plan-sidebar {
    position: relative;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid rgba(var(--v-theme-on-surface), 0.1);
    background: rgba(var(--v-theme-surface), 0.92);
}

.plan-resize-handle {
    position: absolute;
    z-index: 7;
    top: 0;
    bottom: 0;
    left: -5px;
    width: 10px;
    cursor: col-resize;
    outline: none;
    touch-action: none;
}

.plan-resize-handle::after {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 4px;
    width: 2px;
    border-radius: 999px;
    background: transparent;
    content: '';
    transition: background 140ms ease;
}

.plan-resize-handle:hover::after,
.plan-resize-handle:focus-visible::after,
.plan-resize-handle.is-resizing::after {
    background: rgba(var(--v-theme-primary), 0.72);
}

.plan-resize-handle.is-resizing {
    user-select: none;
}

.empty-workspace {
    min-height: 0;
}

.empty-card {
    background: transparent;
}

.details-json {
    margin: 0;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 0.78rem;
}

@keyframes blink {
    50% {
        opacity: 0;
    }
}

@media (max-width: 760px) {
    .transcript-inner {
        width: calc(100% - 24px);
    }

    .conversation-header {
        padding-inline: 12px !important;
    }
}
</style>
