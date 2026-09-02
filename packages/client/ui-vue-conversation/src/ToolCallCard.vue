<template>
    <v-card
        class="tool-card"
        variant="outlined"
        :color="isError ? 'error' : undefined"
        @click="$emit('inspect')"
    >
        <v-card-title class="d-flex align-center text-body-2 py-2 px-3">
            <v-icon :icon="icon" size="17" class="mr-2" />
            <span class="text-truncate">{{ title }}</span>
            <v-progress-circular v-if="running" indeterminate size="14" width="2" class="ml-auto" />
            <v-chip v-else class="ml-auto" size="x-small" :color="isError ? 'error' : 'success'" variant="tonal">
                {{ isError ? '失败' : '完成' }}
            </v-chip>
        </v-card-title>
        <v-card-text v-if="preview" class="tool-preview text-caption pt-0 px-3 pb-3">
            <pre>{{ preview }}</pre>
        </v-card-text>
    </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * 一次工具调用的唯一卡片：running 时右侧转圈，settled 后原地变为完成/失败 chip。
 * 运行条（ConversationPage 的 runningCalls）与结果节点（ConversationMessage 的
 * tool-result）共用此卡，保证同一次调用在两种状态下是同一视觉实体。
 */
const props = defineProps<{
    title: string
    callView?: unknown
    resultView?: unknown
    running?: boolean
    isError?: boolean
    preview?: string
}>()

defineEmits<{
    (event: 'inspect'): void
}>()

const icon = computed(() => {
    const kind = viewKind(props.callView) || viewKind(props.resultView)
    if (kind.includes('terminal')) return 'mdi-console'
    if (kind.includes('diff')) return 'mdi-file-compare'
    if (kind.includes('web')) return 'mdi-web'
    if (kind.includes('todo')) return 'mdi-format-list-checks'
    if (kind.includes('file')) return 'mdi-file-document-outline'
    return 'mdi-hammer-wrench'
})

function viewKind(value: unknown): string {
    if (typeof value !== 'object' || value === null || !('kind' in value)) return ''
    return String(value.kind)
}
</script>

<style scoped>
.tool-card {
    border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
    background: rgba(var(--v-theme-surface), 0.72);
    cursor: pointer;
}

.tool-preview {
    max-height: 240px;
    margin: 0;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
}
</style>
