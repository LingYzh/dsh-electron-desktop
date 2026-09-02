<template>
    <div class="plan-review-actions">
        <v-card
            class="plan-review-card"
            :data-plan-review-key="review.wait.key"
            elevation="4"
            rounded="xl"
        >
            <v-card-title class="text-subtitle-1 d-flex align-center">
                <v-icon icon="mdi-clipboard-text-outline" class="mr-2" />
                {{ feedbackMode ? '提出修改意见' : '计划审核' }}
            </v-card-title>
            <v-card-text class="plan-review-body">
                <div class="font-weight-medium">{{ review.question }}</div>
                <div v-if="!feedbackMode" class="text-body-2 text-medium-emphasis mt-1">
                    请在右侧查看完整计划并选择操作。
                </div>
                <div v-if="!feedbackMode" class="mt-3">
                    <div class="text-caption text-medium-emphasis mb-1">执行模式</div>
                    <v-btn-toggle
                        class="execution-mode-toggle"
                        mandatory
                        density="compact"
                        divided
                        variant="outlined"
                        v-model="executionMode"
                    >
                        <v-btn value="accept-edits" size="small" class="text-none" prepend-icon="mdi-shield-edit-outline">Accept Edits</v-btn>
                        <v-btn value="auto" size="small" class="text-none" prepend-icon="mdi-lightning-bolt-outline">Auto</v-btn>
                    </v-btn-toggle>
                    <div class="text-caption text-medium-emphasis mt-1">
                        {{ executionMode === 'auto' ? '批准后直接执行，不再逐条询问。' : '批准后在工作区内编辑，越界操作仍会询问。' }}
                    </div>
                </div>
                <v-textarea
                    v-else
                    v-model="feedbackText"
                    class="mt-4"
                    placeholder="输入对计划的修改意见或补充要求…"
                    variant="outlined"
                    density="comfortable"
                    rows="3"
                    max-rows="6"
                    auto-grow
                    hide-details
                    autofocus
                />
                <v-alert v-if="interactionError" class="mt-3" density="compact" type="error" variant="tonal">
                    {{ interactionError }}
                </v-alert>
            </v-card-text>
            <v-card-actions class="px-4 pb-4">
                <template v-if="feedbackMode">
                    <v-btn variant="text" :disabled="interactionBusy" @click="exitFeedback">
                        返回
                    </v-btn>
                    <v-spacer />
                    <v-btn
                        color="primary"
                        variant="flat"
                        :loading="interactionBusy"
                        :disabled="!feedbackText.trim()"
                        @click="submitFeedback"
                    >
                        提交
                    </v-btn>
                </template>
            <template v-else>
                    <v-btn
                        variant="text"
                        prepend-icon="mdi-comment-edit-outline"
                        :disabled="interactionBusy"
                        @click="enterFeedback"
                    >
                        提出意见
                    </v-btn>
                    <v-spacer />
                    <v-btn
                        v-if="review.declineLabel"
                        class="mr-2"
                        variant="outlined"
                        :disabled="interactionBusy"
                        @click="declinePlan"
                    >
                        拒绝
                    </v-btn>
                    <v-btn
                        color="primary"
                        variant="flat"
                        :loading="interactionBusy"
                        @click="approvePlan"
                    >
                        确认执行
                    </v-btn>
                </template>
            </v-card-actions>
        </v-card>
    </div>
</template>

<script setup lang="ts">
import { inject, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type { PlanReview } from './plan-review.ts'

const props = defineProps<{
    review: PlanReview
}>()

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('PlanReviewActions requires dshCtx')

/** 采纳计划后的执行模式：Accept Edits ↔ workspace-write，Auto ↔ danger-full-access。 */
type ExecutionMode = 'accept-edits' | 'auto'

const interactionBusy = ref(false)
const interactionError = ref<string | null>(null)
const feedbackMode = ref(false)
const feedbackText = ref('')
const executionMode = ref<ExecutionMode>('accept-edits')

watch(() => props.review.id, () => {
    feedbackMode.value = false
    feedbackText.value = ''
    interactionError.value = null
    executionMode.value = 'accept-edits'
})

function enterFeedback(): void {
    feedbackMode.value = true
}

function exitFeedback(): void {
    feedbackMode.value = false
}

async function approvePlan(): Promise<void> {
    const approved = await respond([{ id: props.review.questionId, selected: [props.review.approveLabel] }])
    if (approved) await applyExecutionMode()
}

/** 批准落地后把会话切到所选执行模式（宿主的 exit_plan_mode 流程不认识该选择，由前端补发命令）。 */
async function applyExecutionMode(): Promise<void> {
    try {
        const session = ctx.sessions.binding(props.review.wait.sessionId)?.session
        if (session === undefined) return
        const preset = executionMode.value === 'auto' ? 'danger-full-access' : 'workspace-write'
        const result = await session.command(`/permission ${preset}`)
        if (!result.ok) throw new Error(result.error.message)
        if (!result.value.matched) throw new Error(`未知命令：/permission ${preset}`)
    } catch (error) {
        interactionError.value = error instanceof Error ? error.message : String(error)
    }
}

async function declinePlan(): Promise<void> {
    const declineLabel = props.review.declineLabel
    if (declineLabel === undefined) return
    await respond([{ id: props.review.questionId, selected: [declineLabel] }])
}

async function submitFeedback(): Promise<void> {
    const feedback = feedbackText.value.trim()
    if (feedback === '') return
    await respond([{ id: props.review.questionId, selected: [], custom: feedback }])
}

/** 提交审核回答；返回回答是否被宿主接受（批准路径据此决定是否继续切执行模式）。 */
async function respond(answers: Array<{ id: string; selected: string[]; custom?: string }>): Promise<boolean> {
    if (interactionBusy.value) return false
    interactionBusy.value = true
    interactionError.value = null
    try {
        const receipt = await props.review.wait.respond({
            ok: true,
            value: {
                sessionId: props.review.wait.sessionId,
                answer: { answers },
            },
        })
        if (!receipt.accepted) throw new Error(receipt.reason)
        return true
    } catch (error) {
        interactionError.value = error instanceof Error ? error.message : String(error)
        return false
    } finally {
        interactionBusy.value = false
    }
}
</script>

<style scoped>
.plan-review-card {
    border: 1px solid rgba(var(--v-theme-on-surface), 0.11);
    background: rgba(var(--v-theme-surface), 0.96);
    backdrop-filter: blur(18px);
}

.plan-review-body {
    padding-inline: 20px;
}
</style>
