<template>
    <div class="claude-sidebar d-flex flex-column h-100">
        <!-- 顶部: 模式切换胶囊 (全宽分段控件, 对齐 Claude Desktop) -->
        <div class="sidebar-top-bar px-3 pt-3 pb-2">
            <div class="mode-capsule d-flex align-center pa-1 rounded-pill border">
                <button
                    type="button"
                    class="capsule-btn text-caption px-3 py-1 rounded-pill"
                    :class="{ active: mode === 'cowork' }"
                    @click="mode = 'cowork'"
                >
                    <v-icon size="12" icon="mdi-transit-connection-variant" class="mr-1" />
                    Cowork
                </button>
                <button
                    type="button"
                    class="capsule-btn text-caption px-3 py-1 rounded-pill"
                    :class="{ active: mode === 'code' }"
                    @click="mode = 'code'"
                >
                    <v-icon size="12" icon="mdi-code-tags" class="mr-1" />
                    Code
                </button>
            </div>
        </div>

        <!-- 醒目新建会话主按钮 (+ New), 文字左对齐 -->
        <div class="px-3 pt-1 pb-2">
            <v-btn
                block
                variant="tonal"
                color="primary"
                rounded="lg"
                height="40"
                class="new-session-btn justify-start text-none font-weight-medium px-3"
                prepend-icon="mdi-plus"
                @click="startNewSession"
            >
                {{ isZh ? '新建会话' : 'New' }}
            </v-btn>
        </div>

        <!-- 中间主体: 基于工作目录的会话列表 (组之间纯间距分隔, 无分界线) -->
        <div class="sidebar-content flex-grow-1 overflow-y-auto px-3 pt-1 pb-2">
            <!-- 空态提示 -->
            <div v-if="workspaceList.length === 0" class="px-3 py-4 text-center text-caption text-medium-emphasis">
                {{ isZh ? '暂无工作区会话' : 'No workspaces yet' }}
            </div>

            <!-- 按工作区分组 -->
            <div
                v-for="ws in workspaceList"
                :key="ws.id"
                class="workspace-group mb-3"
            >
                <!-- 分组标题行: chevron 悬停才显示, + 按钮常显 (功能待接线) -->
                <div
                    class="workspace-header d-flex align-center justify-space-between px-3 py-1 rounded cursor-pointer"
                    @click="toggleWorkspace(ws.id)"
                >
                    <div class="d-flex align-center ga-1 overflow-hidden">
                        <v-icon
                            size="14"
                            :icon="expandedWorkspaces.has(ws.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                            class="workspace-chevron text-medium-emphasis flex-shrink-0"
                        />
                        <span class="text-caption text-medium-emphasis text-truncate">{{ ws.name || ws.path.split(/[\\/]/).pop() || ws.id }}</span>
                    </div>
                    <!-- 在该工作区新建会话; 参考图常显, 功能待后续接线 -->
                    <v-btn
                        icon="mdi-plus"
                        variant="text"
                        size="x-small"
                        density="compact"
                        class="text-medium-emphasis flex-shrink-0"
                    />
                </div>

                <!-- 工作区下的会话列表 -->
                <div v-if="expandedWorkspaces.has(ws.id)" class="session-list pl-3 mt-1 d-flex flex-column ga-1">
                    <div
                        v-for="session in visibleSessionsFor(ws)"
                        :key="session.id"
                        class="session-item d-flex align-center px-3 py-1 rounded cursor-pointer"
                        :class="{ active: currentSessionId === session.id }"
                        @click="selectSession(session.id)"
                    >
                        <span
                            class="status-ring mr-2 flex-shrink-0"
                            :class="statusClassFor(session)"
                        />
                        <span class="text-caption text-truncate">{{ session.displayTitle || session.title || (isZh ? '新会话' : 'New session') }}</span>
                    </div>

                    <!-- 超过 5 条时展开折叠 -->
                    <div
                        v-if="hasMoreSessions(ws)"
                        class="show-more-btn px-3 py-1 text-caption text-medium-emphasis cursor-pointer"
                        @click="toggleShowAll(ws.id)"
                    >
                        {{ showAllWorkspaces.has(ws.id) ? (isZh ? '收起' : 'Show less') : (isZh ? `展开其余 ${remainingCount(ws)} 个` : `Show ${remainingCount(ws)} more`) }}
                    </div>
                </div>
            </div>

            <!-- 未分组会话 (Ungrouped) -->
            <div v-if="ungroupedSessions.length > 0" class="workspace-group mb-3">
                <div
                    class="workspace-header d-flex align-center justify-space-between px-3 py-1 rounded cursor-pointer"
                    @click="toggleWorkspace('__ungrouped__')"
                >
                    <div class="d-flex align-center ga-1">
                        <v-icon
                            size="14"
                            :icon="expandedWorkspaces.has('__ungrouped__') ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                            class="workspace-chevron text-medium-emphasis flex-shrink-0"
                        />
                        <span class="text-caption text-medium-emphasis">{{ isZh ? '其他会话' : 'Other Sessions' }}</span>
                    </div>
                </div>

                <div v-if="expandedWorkspaces.has('__ungrouped__')" class="session-list pl-3 mt-1 d-flex flex-column ga-1">
                    <div
                        v-for="session in ungroupedSessions"
                        :key="session.id"
                        class="session-item d-flex align-center px-3 py-1 rounded cursor-pointer"
                        :class="{ active: currentSessionId === session.id }"
                        @click="selectSession(session.id)"
                    >
                        <span class="status-ring mr-2 flex-shrink-0" :class="statusClassFor(session)" />
                        <span class="text-caption text-truncate">{{ session.displayTitle || session.title || (isZh ? '新会话' : 'New session') }}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- 底部设置按钮: 纯中文/纯英文显示 -->
        <div class="sidebar-footer px-3 pt-1 pb-3">
            <v-btn
                block
                variant="text"
                rounded="lg"
                class="settings-direct-btn justify-start text-none font-weight-medium"
                prepend-icon="mdi-cog-outline"
                @click="$emit('open-settings')"
            >
                {{ isZh ? '设置' : 'Settings' }}
            </v-btn>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, inject } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import { useSnapshot } from './use-snapshot.ts'

defineEmits<{ (e: 'open-settings'): void }>()

const ctx = inject<Context>('dshCtx')
const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved) return saved.startsWith('zh')
    return navigator?.language?.toLowerCase()?.startsWith('zh') ?? true
})

const mode = ref<'cowork' | 'code'>('code')

// 1. 订阅工作区
const workspacesService = ctx?.get('workspaces') as {
    list?: { getSnapshot(): { items: Array<{ id: string; name?: string; path: string; sessionIds: string[] }> }; subscribe(fn: () => void): () => void }
    startSession?: (workspaceId?: string) => void
} | undefined

const workspacesSnapshot = useSnapshot(workspacesService?.list, { items: [] })

// 2. 订阅会话
const sessionsService = ctx?.get('sessions') as {
    list?: {
        getSnapshot(): {
            ids: string[]
            byId: Record<string, { id: string; title?: string; displayTitle?: string; running?: boolean; pendingInteraction?: unknown }>
            current?: string
        }
        subscribe(fn: () => void): () => void
    }
    open?: (id: string) => void
    create?: (opts: unknown) => Promise<string>
    clear?: () => void
} | undefined

const sessionsSnapshot = useSnapshot(sessionsService?.list, { ids: [], byId: {}, current: undefined })

const currentSessionId = computed(() => sessionsSnapshot.value.current)

// 服务未提供时保持空列表 (空态文案), 不再放假数据误导界面
const workspaceList = computed(() => workspacesSnapshot.value.items ?? [])

const expandedWorkspaces = ref<Set<string>>(new Set(['__ungrouped__']))
const showAllWorkspaces = ref<Set<string>>(new Set())

for (const ws of workspaceList.value) {
    expandedWorkspaces.value.add(ws.id)
}

function toggleWorkspace(id: string): void {
    if (expandedWorkspaces.value.has(id)) {
        expandedWorkspaces.value.delete(id)
    } else {
        expandedWorkspaces.value.add(id)
    }
}

function toggleShowAll(id: string): void {
    if (showAllWorkspaces.value.has(id)) {
        showAllWorkspaces.value.delete(id)
    } else {
        showAllWorkspaces.value.add(id)
    }
}

interface SessionFact {
    id: string
    title?: string
    displayTitle?: string
    running?: boolean
    pendingInteraction?: unknown
}

function allSessionsFor(ws: { sessionIds: string[] }): SessionFact[] {
    const byId = sessionsSnapshot.value.byId
    return ws.sessionIds.map(id => {
        if (byId[id]) return byId[id]
        return { id, title: id, displayTitle: id }
    })
}

function visibleSessionsFor(ws: { id: string; sessionIds: string[] }): SessionFact[] {
    const all = allSessionsFor(ws)
    if (showAllWorkspaces.value.has(ws.id)) return all
    return all.slice(0, 5)
}

function hasMoreSessions(ws: { sessionIds: string[] }): boolean {
    return ws.sessionIds.length > 5
}

function remainingCount(ws: { sessionIds: string[] }): number {
    return Math.max(0, ws.sessionIds.length - 5)
}

const ungroupedSessions = computed(() => {
    const claimed = new Set(workspaceList.value.flatMap(ws => ws.sessionIds))
    const allIds = sessionsSnapshot.value.ids
    const byId = sessionsSnapshot.value.byId
    return allIds.filter(id => !claimed.has(id)).map(id => byId[id] ?? { id, title: id })
})

function statusClassFor(session: SessionFact): string {
    if (session.pendingInteraction) return 'amber'
    if (session.running) return 'blue'
    return 'idle'
}

function selectSession(id: string): void {
    if (sessionsService?.open) {
        sessionsService.open(id)
    }
}

function startNewSession(): void {
    if (workspacesService?.startSession) {
        workspacesService.startSession()
    } else if (sessionsService?.clear) {
        sessionsService.clear()
    }
}
</script>

<style scoped>
.claude-sidebar {
    background-color: rgb(var(--v-theme-surface));
    user-select: none;
}

/* 全宽分段胶囊: 两个按钮等宽撑满 (对齐 Claude Desktop) */
.mode-capsule {
    background: rgba(var(--v-theme-on-surface), 0.05);
    border-color: rgba(var(--v-theme-border), 0.3) !important;
}

.capsule-btn {
    flex: 1 1 0;
    border: none;
    background: transparent;
    color: rgb(var(--v-theme-on-surface));
    opacity: 0.6;
    cursor: pointer;
    transition: all 0.15s ease;
}

.capsule-btn.active {
    background: rgba(var(--v-theme-on-surface), 0.15);
    opacity: 1;
    font-weight: 600;
}

.new-session-btn {
    letter-spacing: 0.2px;
}

.workspace-header:hover {
    background: rgba(var(--v-theme-on-surface), 0.04);
}

/* chevron 仅悬停组头时显示, 折叠功能保留 */
.workspace-chevron {
    opacity: 0;
    transition: opacity 0.15s ease;
}

.workspace-header:hover .workspace-chevron {
    opacity: 1;
}

.session-item {
    color: rgb(var(--v-theme-on-surface));
    opacity: 0.8;
    transition: all 0.12s ease;
}

.session-item:hover {
    opacity: 1;
    background: rgba(var(--v-theme-on-surface), 0.06);
}

.session-item.active {
    opacity: 1;
    background: rgba(var(--v-theme-primary), 0.12);
    color: rgb(var(--v-theme-primary));
    font-weight: 500;
}

/* 空心圆状态点: 描边着色, 透明填充 (对齐参考图) */
.status-ring {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 1.5px solid rgba(var(--v-theme-on-surface), 0.3);
    background: transparent;
}

.status-ring.blue {
    border-color: #5c9df5;
}

.status-ring.amber {
    border-color: #f5a623;
}

.status-ring.idle {
    border-color: rgba(var(--v-theme-on-surface), 0.3);
}

.settings-direct-btn {
    color: rgb(var(--v-theme-on-surface));
    opacity: 0.85;
}

.settings-direct-btn:hover {
    opacity: 1;
    background: rgba(var(--v-theme-on-surface), 0.08);
}
</style>
