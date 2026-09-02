<template>
    <div class="conversation-controls d-flex align-center ga-1 overflow-x-auto">
        <v-menu v-if="permissions">
            <template #activator="{ props: menuProps }">
                <v-chip
                    v-bind="menuProps"
                    class="control-chip"
                    size="small"
                    :variant="currentMode === 'plan' ? 'tonal' : 'text'"
                    :color="currentMode === 'plan' ? 'primary' : undefined"
                    :prepend-icon="modeIcon"
                    append-icon="mdi-chevron-down"
                    :disabled="busy || planPending"
                >
                    <span class="control-chip-label">{{ modeLabel }}</span>
                </v-chip>
            </template>
            <v-list density="compact" min-width="280">
                <v-list-item
                    v-for="option in modeOptions"
                    :key="option.value"
                    :title="option.title"
                    :subtitle="option.subtitle"
                    :prepend-icon="option.icon"
                    :active="option.value === currentMode"
                    @click="selectMode(option.value)"
                />
            </v-list>
        </v-menu>

        <v-chip
            v-if="goal?.goal"
            class="control-chip goal-chip"
            size="small"
            variant="tonal"
            prepend-icon="mdi-target"
            :title="goal.goal.objective"
        >
            <span class="control-chip-label">{{ goal.goal.phase }} · {{ goal.goal.objective }}</span>
        </v-chip>

        <v-tooltip v-if="error" location="top">
            <template #activator="{ props: tooltipProps }">
                <v-icon v-bind="tooltipProps" icon="mdi-alert-circle-outline" color="error" size="18" />
            </template>
            {{ error }}
        </v-tooltip>
    </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import type { PermissionSelect } from '@deepseek-ai/dsh-permission-presets/client'
import type { PlanProjection } from '@deepseek-ai/dsh-plan-mode/client'
import type { GoalProjection } from '@deepseek-ai/dsh-goal/client'
import { useSnapshot } from './use-snapshot.ts'

const props = defineProps<{ sessionId: SessionId }>()
const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ConversationControls requires dshCtx')

const session = ctx.sessions.binding(props.sessionId)?.session
if (session === undefined) throw new Error(`ConversationControls: session ${props.sessionId} is unavailable`)

const permissionsFace = session.projections.faceOf('permissions')
const planFace = session.projections.faceOf('plan')
const goalFace = session.projections.faceOf('goal')
const permissions = useSnapshot(permissionsFace, permissionsFace.getSnapshot() as PermissionSelect | undefined)
const plan = useSnapshot(planFace, planFace.getSnapshot() as PlanProjection | undefined)
const goal = useSnapshot(goalFace, goalFace.getSnapshot() as GoalProjection | null | undefined)
const busy = ref(false)
const error = ref<string | null>(null)

// 合并后的三态模式（仅表现层；宿主仍是 permission preset 与 plan 两个独立开关）：

// 合并后的三态模式（仅表现层；宿主仍是 permission preset 与 plan 两个独立开关）：
// Accept Edits ↔ workspace-write，Auto ↔ danger-full-access，Plan ↔ plan 模式 + read-only。
type SessionMode = 'plan' | 'accept-edits' | 'auto'

const MODE_META: Record<SessionMode, { title: string; icon: string }> = {
    plan: { title: 'Plan', icon: 'mdi-clipboard-text-outline' },
    'accept-edits': { title: 'Accept Edits', icon: 'mdi-shield-edit-outline' },
    auto: { title: 'Auto', icon: 'mdi-lightning-bolt-outline' },
}

const planActive = computed(() => plan.value?.active === true)
const planPending = computed(() => plan.value?.pending === true)

/** 当前模式；plan 未开且 preset 非常规两项时（read-only 遗留态、custom）返回 undefined，原样显示原始值。 */
const currentMode = computed<SessionMode | undefined>(() => {
    if (planActive.value) return 'plan'
    const current = permissions.value?.currentValue
    if (current === 'workspace-write') return 'accept-edits'
    if (current === 'danger-full-access') return 'auto'
    return undefined
})

const modeLabel = computed(() => {
    if (planPending.value) return 'Plan 切换中'
    if (currentMode.value !== undefined) return MODE_META[currentMode.value].title
    return permissions.value?.currentValue ?? '模式'
})

const modeIcon = computed(() => currentMode.value === undefined
    ? 'mdi-shield-outline'
    : MODE_META[currentMode.value].icon)

/** 菜单项：Plan 仅在 plan 投影存在时出现；执行模式仅在对应 preset 仍在宿主表里时出现，描述沿用宿主配置。 */
const modeOptions = computed(() => {
    const options = permissions.value?.options ?? []
    const items: Array<{ value: SessionMode; title: string; subtitle?: string; icon: string }> = []
    if (plan.value !== undefined) {
        items.push({ value: 'plan', title: MODE_META.plan.title, subtitle: '先审计划再执行；计划期间只读。', icon: MODE_META.plan.icon })
    }
    for (const value of ['accept-edits', 'auto'] as const) {
        const preset = value === 'accept-edits' ? 'workspace-write' : 'danger-full-access'
        const spec = options.find(option => option.value === preset)
        if (spec === undefined) continue
        items.push({
            value,
            title: MODE_META[value].title,
            ...(spec.description === undefined ? {} : { subtitle: spec.description }),
            icon: MODE_META[value].icon,
        })
    }
    return items
})

/**
 * 切换合并后的模式，按需顺序发出宿生命令，首个失败即停（不留下半切换状态）：
 * 进 Plan = 先 `/permission read-only` 再 `/plan`；退到执行模式 = 先 `/plan off` 再切 preset。
 */
async function selectMode(target: SessionMode): Promise<void> {
    if (busy.value || planPending.value) return
    busy.value = true
    error.value = null
    try {
        if (target === 'plan') {
            const options = permissions.value?.options ?? []
            if (permissions.value?.currentValue !== 'read-only'
                && options.some(option => option.value === 'read-only')) {
                await runCommand('/permission read-only')
            }
            if (!planActive.value) await runCommand('/plan')
        } else {
            if (planActive.value) await runCommand('/plan off')
            const preset = target === 'accept-edits' ? 'workspace-write' : 'danger-full-access'
            if (permissions.value?.currentValue !== preset) await runCommand(`/permission ${preset}`)
        }
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : String(caught)
    } finally {
        busy.value = false
    }
}

async function runCommand(command: string): Promise<void> {
    const result = await session.command(command)
    if (!result.ok) throw new Error(result.error.message)
    if (!result.value.matched) throw new Error(`未知命令：${command}`)
}
</script>

<style scoped>
.conversation-controls {
    min-width: 0;
    scrollbar-width: none;
}

.conversation-controls::-webkit-scrollbar {
    display: none;
}

.control-chip {
    flex: 0 0 auto;
    max-width: 200px;
}

.control-chip-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.goal-chip {
    max-width: 220px;
}

/* 收窄断点对齐 React 版（ui-conversation PermissionSelect.module.css 的
   460px）：chip 收成纯图标，模型/权限保留 append 箭头仍可读作下拉。
   容器是 ConversationComposer 的 .composer-shell（匿名 inline-size 容器）；
   该组件目前只在输入框内使用，无容器祖先时查询不命中、样式退化为现状。 */
@container (max-width: 460px) {
    .control-chip-label {
        display: none;
    }
}
</style>
