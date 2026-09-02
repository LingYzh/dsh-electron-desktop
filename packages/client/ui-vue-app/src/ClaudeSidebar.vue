<template>
    <div class="claude-sidebar d-flex flex-column h-100">
        <div class="sidebar-top-bar px-3 pt-3 pb-2">
            <div class="mode-capsule d-flex align-center pa-1 rounded-pill border">
                <v-btn
                    class="mode-button text-none"
                    :variant="mode === 'cowork' ? 'flat' : 'text'"
                    :color="mode === 'cowork' ? 'surface-bright' : undefined"
                    size="small"
                    rounded="pill"
                    prepend-icon="mdi-transit-connection-variant"
                    @click="mode = 'cowork'"
                >
                    Cowork
                </v-btn>
                <v-btn
                    class="mode-button text-none"
                    :variant="mode === 'code' ? 'flat' : 'text'"
                    :color="mode === 'code' ? 'surface-bright' : undefined"
                    size="small"
                    rounded="pill"
                    prepend-icon="mdi-code-tags"
                    @click="mode = 'code'"
                >
                    Code
                </v-btn>
            </div>
        </div>

        <div class="px-3 pt-1 pb-2">
            <v-btn
                block
                class="new-session-btn justify-start text-none"
                color="primary"
                variant="tonal"
                rounded="lg"
                height="40"
                prepend-icon="mdi-plus"
                @click="startNewSession"
            >
                {{ isZh ? '新建会话' : 'New' }}
            </v-btn>
            <v-text-field
                v-model="query"
                class="sidebar-search mt-2"
                :placeholder="isZh ? '搜索会话' : 'Search chats'"
                prepend-inner-icon="mdi-magnify"
                density="compact"
                variant="solo-filled"
                rounded="lg"
                flat
                clearable
                hide-details
            />
        </div>

        <div class="sidebar-content flex-grow-1 overflow-y-auto px-3 pb-2">
            <div v-if="workspaceList.length === 0" class="px-3 py-5 text-center text-caption text-medium-emphasis">
                {{ isZh ? '暂无工作区，点击“新建会话”选择目录' : 'Choose a folder to start' }}
            </div>

            <div
                v-for="workspace in workspaceList"
                :key="workspace.workspaceId"
                class="workspace-group mb-3"
            >
                <div
                    class="workspace-header d-flex align-center px-2 py-1 rounded"
                    @click="toggleWorkspace(workspace.workspaceId)"
                >
                    <v-icon
                        size="15"
                        :icon="expandedWorkspaces.has(workspace.workspaceId) ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                        class="workspace-chevron text-medium-emphasis flex-shrink-0"
                    />
                    <span class="text-caption text-medium-emphasis text-truncate ml-1">{{ workspace.title }}</span>
                    <v-spacer />
                    <v-btn
                        icon="mdi-plus"
                        variant="text"
                        size="x-small"
                        density="compact"
                        :aria-label="`${workspace.title} 新建会话`"
                        @click.stop="startWorkspaceSession(workspace.workspaceId)"
                    />
                    <v-menu>
                        <template #activator="{ props: menuProps }">
                            <v-btn
                                v-bind="menuProps"
                                icon="mdi-dots-horizontal"
                                variant="text"
                                size="x-small"
                                density="compact"
                                :aria-label="`${workspace.title} 工作区操作`"
                                @click.stop
                            />
                        </template>
                        <v-list density="compact">
                            <v-list-item prepend-icon="mdi-pencil-outline" title="重命名工作区" @click="editWorkspace(workspace)" />
                            <v-list-item prepend-icon="mdi-delete-outline" title="移除工作区" @click="confirmDeleteWorkspace(workspace)" />
                        </v-list>
                    </v-menu>
                </div>

                <div v-if="expandedWorkspaces.has(workspace.workspaceId)" class="session-list pl-2 mt-1 d-flex flex-column ga-1">
                    <div
                        v-for="session in visibleSessionsFor(workspace)"
                        :key="session.id"
                        class="session-item d-flex align-center pl-3 pr-1 py-1 rounded"
                        :class="{ active: currentSessionId === session.id }"
                        @click="selectSession(session.id)"
                    >
                        <span class="status-ring mr-2 flex-shrink-0" :class="statusClassFor(session)" />
                        <span class="text-caption text-truncate">{{ session.displayTitle }}</span>
                        <v-spacer />
                        <v-menu>
                            <template #activator="{ props: menuProps }">
                                <v-btn
                                    v-bind="menuProps"
                                    class="session-menu"
                                    icon="mdi-dots-horizontal"
                                    variant="text"
                                    size="x-small"
                                    density="compact"
                                    :aria-label="`${session.displayTitle} 会话操作`"
                                    @click.stop
                                />
                            </template>
                            <v-list density="compact">
                                <v-list-item prepend-icon="mdi-pencil-outline" title="重命名" @click="editSession(session)" />
                                <v-list-item prepend-icon="mdi-archive-outline" title="归档" @click="archiveSession(session.id)" />
                            </v-list>
                        </v-menu>
                    </div>

                    <v-btn
                        v-if="hasMoreSessions(workspace)"
                        class="show-more-btn justify-start text-none"
                        size="small"
                        variant="text"
                        @click="toggleShowAll(workspace.workspaceId)"
                    >
                        {{ showAllWorkspaces.has(workspace.workspaceId)
                            ? (isZh ? '收起' : 'Show less')
                            : (isZh ? `展开其余 ${remainingCount(workspace)} 个` : `Show ${remainingCount(workspace)} more`) }}
                    </v-btn>
                </div>
            </div>

            <div v-if="ungroupedSessions.length" class="workspace-group mb-3">
                <div class="workspace-header d-flex align-center px-2 py-1 rounded" @click="toggleWorkspace(UNGROUPED)">
                    <v-icon
                        size="15"
                        :icon="expandedWorkspaces.has(UNGROUPED) ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                        class="text-medium-emphasis"
                    />
                    <span class="text-caption text-medium-emphasis ml-1">{{ isZh ? '其他会话' : 'Other sessions' }}</span>
                </div>
                <div v-if="expandedWorkspaces.has(UNGROUPED)" class="session-list pl-2 mt-1 d-flex flex-column ga-1">
                    <div
                        v-for="session in ungroupedSessions"
                        :key="session.id"
                        class="session-item d-flex align-center pl-3 pr-1 py-1 rounded"
                        :class="{ active: currentSessionId === session.id }"
                        @click="selectSession(session.id)"
                    >
                        <span class="status-ring mr-2" :class="statusClassFor(session)" />
                        <span class="text-caption text-truncate">{{ session.displayTitle }}</span>
                        <v-spacer />
                        <v-menu>
                            <template #activator="{ props: menuProps }">
                                <v-btn
                                    v-bind="menuProps"
                                    class="session-menu"
                                    icon="mdi-dots-horizontal"
                                    variant="text"
                                    size="x-small"
                                    @click.stop
                                />
                            </template>
                            <v-list density="compact">
                                <v-list-item prepend-icon="mdi-pencil-outline" title="重命名" @click="editSession(session)" />
                                <v-list-item prepend-icon="mdi-archive-outline" title="归档" @click="archiveSession(session.id)" />
                            </v-list>
                        </v-menu>
                    </div>
                </div>
            </div>
        </div>

        <div class="sidebar-footer px-3 pt-1 pb-3">
            <v-alert v-if="actionError" class="mb-2" density="compact" type="error" variant="tonal" closable @click:close="actionError = null">
                {{ actionError }}
            </v-alert>
            <v-btn
                block
                class="settings-direct-btn justify-start text-none"
                variant="text"
                rounded="lg"
                prepend-icon="mdi-cog-outline"
                @click="$emit('open-settings')"
            >
                {{ isZh ? '设置' : 'Settings' }}
            </v-btn>
        </div>

        <v-dialog v-model="editOpen" max-width="430">
            <v-card :title="editKind === 'session' ? '重命名会话' : '重命名工作区'">
                <v-card-text>
                    <v-text-field v-model="editTitle" label="名称" variant="outlined" autofocus hide-details @keydown.enter="saveEdit" />
                </v-card-text>
                <v-card-actions>
                    <v-spacer />
                    <v-btn variant="text" @click="editOpen = false">取消</v-btn>
                    <v-btn color="primary" variant="flat" :loading="actionBusy" @click="saveEdit">保存</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <v-dialog v-model="deleteOpen" max-width="430">
            <v-card title="移除工作区">
                <v-card-text>
                    工作区会从侧栏移除，会话记录仍会保留在“其他会话”中。
                </v-card-text>
                <v-card-actions>
                    <v-spacer />
                    <v-btn variant="text" @click="deleteOpen = false">取消</v-btn>
                    <v-btn color="error" variant="flat" :loading="actionBusy" @click="deleteWorkspace">移除</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type {
    SessionId, SessionSummary, WorkspaceId, WorkspaceView,
} from '@deepseek-ai/dsh-client-runtime/client'
import { useSnapshot } from './use-snapshot.ts'

defineEmits<{ (event: 'open-settings'): void }>()

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ClaudeSidebar requires dshCtx')

const UNGROUPED = '__ungrouped__'
const isZh = computed(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('dsh:locale_preference') : null
    if (saved !== null) return saved.startsWith('zh')
    return navigator.language.toLowerCase().startsWith('zh')
})
const mode = ref<'cowork' | 'code'>('code')
const query = ref('')
const sessionsSnapshot = useSnapshot(ctx.sessions.list, ctx.sessions.list.getSnapshot())
const workspacesSnapshot = useSnapshot(ctx.workspaces.list, ctx.workspaces.list.getSnapshot())
const workspaceList = computed(() => workspacesSnapshot.value.items)
const currentSessionId = computed(() => sessionsSnapshot.value.current)
const expandedWorkspaces = ref(new Set<string>([UNGROUPED]))
const showAllWorkspaces = ref(new Set<string>())
const actionBusy = ref(false)
const actionError = ref<string | null>(null)
const editOpen = ref(false)
const editKind = ref<'session' | 'workspace'>('session')
const editId = ref<string>('')
const editTitle = ref('')
const deleteOpen = ref(false)
const deleteTarget = ref<WorkspaceView | null>(null)

watch(workspaceList, (items) => {
    const next = new Set(expandedWorkspaces.value)
    for (const workspace of items) next.add(workspace.workspaceId)
    expandedWorkspaces.value = next
}, { immediate: true })

function visibleSession(session: SessionSummary | undefined): session is SessionSummary {
    if (session === undefined || session.blank) return false
    if (workspacesSnapshot.value.archivedSessionIds.includes(session.id)) return false
    const needle = query.value.trim().toLocaleLowerCase()
    return needle === '' || session.displayTitle.toLocaleLowerCase().includes(needle)
}

function allSessionsFor(workspace: WorkspaceView): SessionSummary[] {
    return workspace.sessionIds
        .map(id => sessionsSnapshot.value.byId[id])
        .filter(visibleSession)
}

function visibleSessionsFor(workspace: WorkspaceView): SessionSummary[] {
    const sessions = allSessionsFor(workspace)
    return showAllWorkspaces.value.has(workspace.workspaceId) ? sessions : sessions.slice(0, 5)
}

function hasMoreSessions(workspace: WorkspaceView): boolean {
    return allSessionsFor(workspace).length > 5
}

function remainingCount(workspace: WorkspaceView): number {
    return Math.max(0, allSessionsFor(workspace).length - 5)
}

const ungroupedSessions = computed(() => {
    const claimed = new Set(workspaceList.value.flatMap(workspace => workspace.sessionIds))
    return sessionsSnapshot.value.ids
        .filter(id => !claimed.has(id))
        .map(id => sessionsSnapshot.value.byId[id])
        .filter(visibleSession)
})

function toggleWorkspace(id: string): void {
    const next = new Set(expandedWorkspaces.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    expandedWorkspaces.value = next
}

function toggleShowAll(id: string): void {
    const next = new Set(showAllWorkspaces.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    showAllWorkspaces.value = next
}

function statusClassFor(session: SessionSummary): string {
    if (session.pendingInteraction) return 'amber'
    if (session.running) return 'blue'
    if (session.completed) return 'green'
    return 'idle'
}

function selectSession(id: SessionId): void {
    ctx.sessions.open(id)
}

function startNewSession(): void {
    ctx.workspaces.startSession()
}

function startWorkspaceSession(workspaceId: WorkspaceId): void {
    ctx.workspaces.startSession(workspaceId)
}

function editSession(session: SessionSummary): void {
    editKind.value = 'session'
    editId.value = session.id
    editTitle.value = session.displayTitle
    editOpen.value = true
}

function editWorkspace(workspace: WorkspaceView): void {
    editKind.value = 'workspace'
    editId.value = workspace.workspaceId
    editTitle.value = workspace.title
    editOpen.value = true
}

async function saveEdit(): Promise<void> {
    const title = editTitle.value.trim()
    if (title === '' || actionBusy.value) return
    actionBusy.value = true
    actionError.value = null
    try {
        if (editKind.value === 'workspace') {
            await ctx.workspaces.rename(editId.value as WorkspaceId, title)
        } else {
            const session = ctx.sessions.binding(editId.value as SessionId)?.session
            if (session === undefined) throw new Error('会话当前不可用')
            const result = await session.rename(title)
            if (!result.ok) throw new Error(result.error.message)
        }
        editOpen.value = false
    } catch (error) {
        actionError.value = error instanceof Error ? error.message : String(error)
    } finally {
        actionBusy.value = false
    }
}

async function archiveSession(sessionId: SessionId): Promise<void> {
    actionError.value = null
    try {
        await ctx.workspaces.archiveSession(sessionId)
    } catch (error) {
        actionError.value = error instanceof Error ? error.message : String(error)
    }
}

function confirmDeleteWorkspace(workspace: WorkspaceView): void {
    deleteTarget.value = workspace
    deleteOpen.value = true
}

async function deleteWorkspace(): Promise<void> {
    const target = deleteTarget.value
    if (target === null || actionBusy.value) return
    actionBusy.value = true
    actionError.value = null
    try {
        await ctx.workspaces.delete(target.workspaceId)
        deleteOpen.value = false
    } catch (error) {
        actionError.value = error instanceof Error ? error.message : String(error)
    } finally {
        actionBusy.value = false
    }
}
</script>

<style scoped>
.claude-sidebar {
    background-color: rgb(var(--v-theme-surface));
    user-select: none;
}

.mode-capsule {
    background: rgba(var(--v-theme-on-surface), 0.045);
    border-color: rgba(var(--v-theme-on-surface), 0.09) !important;
}

.mode-button {
    flex: 1 1 0;
    letter-spacing: 0;
}

.sidebar-search :deep(.v-field) {
    --v-field-padding-start: 12px;
    box-shadow: none;
    background: rgba(var(--v-theme-on-surface), 0.045);
}

.workspace-header,
.session-item {
    cursor: pointer;
}

.workspace-header:hover,
.session-item:hover {
    background: rgba(var(--v-theme-on-surface), 0.055);
}

.session-item {
    min-height: 32px;
    color: rgba(var(--v-theme-on-surface), 0.78);
}

.session-item.active {
    background: rgba(var(--v-theme-primary), 0.12);
    color: rgb(var(--v-theme-primary));
    font-weight: 500;
}

.session-menu {
    opacity: 0;
}

.session-item:hover .session-menu,
.session-item.active .session-menu,
.session-menu:focus-visible {
    opacity: 1;
}

.status-ring {
    width: 8px;
    height: 8px;
    border: 1.5px solid rgba(var(--v-theme-on-surface), 0.28);
    border-radius: 50%;
}

.status-ring.blue {
    border-color: #5c9df5;
}

.status-ring.amber {
    border-color: #f5a623;
}

.status-ring.green {
    border-color: #55a66f;
}

.show-more-btn {
    color: rgba(var(--v-theme-on-surface), 0.6);
    letter-spacing: 0;
}

.sidebar-footer {
    border-top: 1px solid rgba(var(--v-theme-on-surface), 0.07);
}
</style>
