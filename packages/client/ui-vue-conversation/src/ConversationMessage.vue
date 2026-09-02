<template>
    <article v-if="rowVisible" class="message-row" :class="`message-${node.kind}`">
        <div v-if="isHumanMessage" class="human-message ml-auto">
            <div v-for="(block, index) in messageContent" :key="index">
                <p v-if="block.type === 'text'" class="message-literal">
                    {{ block.text }}
                </p>
                <ConversationImage
                    v-else-if="block.type === 'image'"
                    :session-id="sessionId"
                    :attachment="block.attachment"
                />
            </div>
            <div v-if="node.kind === 'steering'" class="text-caption text-medium-emphasis mt-1">
                已转向
            </div>
        </div>

        <div v-else-if="node.kind === 'assistant'" class="assistant-message">
            <template v-for="(block, index) in assistantBlocks" :key="index">
                <MarkdownText v-if="block.kind === 'text'" :text="block.text" />
                <v-expansion-panels
                    v-else-if="block.kind === 'reasoning'"
                    class="reasoning-panel my-2"
                    variant="accordion"
                >
                    <v-expansion-panel elevation="0">
                        <v-expansion-panel-title class="text-caption text-medium-emphasis">
                            思考过程
                        </v-expansion-panel-title>
                        <v-expansion-panel-text>
                            <MarkdownText :text="block.text" />
                        </v-expansion-panel-text>
                    </v-expansion-panel>
                </v-expansion-panels>
                <ConversationImage
                    v-else-if="block.kind === 'image'"
                    :session-id="sessionId"
                    :attachment="block.attachment"
                />
                <pre v-else class="unknown-block">{{ pretty(block.block) }}</pre>
            </template>
            <v-chip v-if="node.interrupted" class="mt-2" size="x-small" variant="tonal">
                已停止
            </v-chip>
        </div>

        <div v-else-if="node.kind === 'tool-result'" class="system-row">
            <ToolCallCard
                :title="toolTitle"
                :call-view="node.callView"
                :result-view="node.resultView"
                :is-error="node.isError"
                :preview="toolPreview"
                @inspect="$emit('inspect-tool', { title: toolTitle, value: node })"
            />
        </div>

        <v-alert
            v-else-if="node.kind === 'turn-error'"
            class="system-row"
            density="comfortable"
            type="error"
            variant="tonal"
            :text="node.message"
        />
        <v-alert
            v-else-if="node.kind === 'turn-max-tokens'"
            class="system-row"
            density="comfortable"
            type="warning"
            variant="tonal"
            text="已达到本次回复的最大 Token 限制。"
        />
        <v-alert
            v-else-if="node.kind === 'model-retry'"
            class="system-row"
            density="compact"
            type="info"
            variant="tonal"
            :text="retryText"
        />
        <v-expansion-panels v-else-if="node.kind === 'compaction'" class="system-row" variant="accordion">
            <v-expansion-panel elevation="0">
                <v-expansion-panel-title class="text-caption">
                    已压缩早期上下文{{ node.shadowedItemCount === null ? '' : ` · ${node.shadowedItemCount} 项` }}
                </v-expansion-panel-title>
                <v-expansion-panel-text v-if="node.summary">
                    <MarkdownText :text="node.summary" />
                </v-expansion-panel-text>
            </v-expansion-panel>
        </v-expansion-panels>
        <v-card v-else-if="node.kind === 'command'" class="system-row" variant="tonal">
            <v-card-text class="d-flex align-center text-caption py-2">
                <v-icon icon="mdi-console-line" size="16" class="mr-2" />
                /{{ node.name || 'command' }}{{ node.args || '' }}
                <v-chip class="ml-auto" size="x-small" variant="text">
                    {{ node.outcome === null ? '执行中' : node.outcome.kind === 'success' ? '完成' : '失败' }}
                </v-chip>
            </v-card-text>
        </v-card>
        <v-expansion-panels v-else class="system-row" variant="accordion">
            <v-expansion-panel elevation="0">
                <v-expansion-panel-title class="text-caption">
                    {{ node.kind === 'context' ? '上下文引用' : `未知事件：${node.type}` }}
                </v-expansion-panel-title>
                <v-expansion-panel-text>
                    <pre class="unknown-block">{{ pretty(node) }}</pre>
                </v-expansion-panel-text>
            </v-expansion-panel>
        </v-expansion-panels>
    </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ContentBlock, ConversationNode, SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import ConversationImage from './ConversationImage.vue'
import MarkdownText from './MarkdownText.vue'
import ToolCallCard from './ToolCallCard.vue'

const props = defineProps<{
    node: ConversationNode
    sessionId: SessionId
}>()

defineEmits<{
    (event: 'inspect-tool', target: { title: string; value: unknown }): void
}>()

const isHumanMessage = computed(() => props.node.kind === 'user' || props.node.kind === 'steering')
const messageContent = computed<readonly ContentBlock[]>(() => {
    if (props.node.kind === 'user' || props.node.kind === 'steering') return props.node.content
    return []
})

// tool-call 头是模型表面的原始调用记录，正文不渲染（与 React 侧 AssistantMarkdown
// 同一契约）；一次调用的运行/完成卡由 runningCalls 与 tool-result 节点承担。
const assistantBlocks = computed(() => props.node.kind === 'assistant'
    ? props.node.blocks.filter(block => block.kind !== 'tool-call')
    : [])

/** 纯工具头（无可见正文）且未中断的 assistant 节点整行不渲染，避免留下空壳行。 */
const rowVisible = computed(() => {
    if (props.node.kind !== 'assistant') return true
    return props.node.interrupted === true
        || assistantBlocks.value.some(block => (block.kind === 'text' || block.kind === 'reasoning')
            ? block.text.trim() !== ''
            : true)
})

const toolTitle = computed(() => props.node.kind === 'tool-result'
    ? props.node.call?.name ?? `工具 ${props.node.callId}`
    : '')
const toolPreview = computed(() => {
    if (props.node.kind !== 'tool-result') return ''
    const text = props.node.content
        .filter((block): block is Extract<ContentBlock, { type: 'text' }> => block.type === 'text')
        .map(block => block.text)
        .join('\n')
    return text.length > 1200 ? `${text.slice(0, 1200)}\n…` : text
})
const retryText = computed(() => {
    if (props.node.kind !== 'model-retry') return ''
    return props.node.retryState === 'scheduled' ? '模型请求失败，正在等待重试。'
        : props.node.retryState === 'started' ? '正在重试模型请求。' : '已取消模型重试。'
})

function pretty(value: unknown): string {
    try {
        return JSON.stringify(value, null, 2)
    } catch {
        return String(value)
    }
}
</script>

<style scoped>
.message-row {
    width: 100%;
}

.human-message {
    width: fit-content;
    max-width: min(78%, 680px);
    padding: 0.72rem 0.95rem;
    border-radius: 18px 18px 5px 18px;
    background: rgba(var(--v-theme-primary), 0.12);
}

.message-literal {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.6;
}

.assistant-message,
.system-row {
    max-width: 820px;
}

.reasoning-panel,
.system-row :deep(.v-expansion-panel) {
    border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
    background: rgba(var(--v-theme-surface), 0.72);
}

.unknown-block {
    max-height: 240px;
    margin: 0;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
}
</style>
