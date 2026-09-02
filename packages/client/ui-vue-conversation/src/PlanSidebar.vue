<template>
    <section class="plan-sidebar-content" aria-label="计划">
        <header class="plan-sidebar-header d-flex align-center px-4">
            <v-icon icon="mdi-clipboard-text-outline" size="18" class="mr-2" />
            <div class="text-subtitle-2 font-weight-medium">计划</div>
            <v-spacer />
            <v-btn
                icon="mdi-close"
                size="small"
                variant="text"
                aria-label="关闭计划面板"
                @click="$emit('close')"
            />
        </header>
        <div class="plan-sidebar-scroll px-5 py-4">
            <MarkdownText :text="plan.markdown" />
        </div>
    </section>
</template>

<script setup lang="ts">
import type { PlanDocument } from './plan-review.ts'
import MarkdownText from './MarkdownText.vue'

defineProps<{
    plan: PlanDocument
}>()

defineEmits<{
    (event: 'close'): void
}>()
</script>

<style scoped>
.plan-sidebar-content {
    display: flex;
    height: 100%;
    min-height: 0;
    flex-direction: column;
}

.plan-sidebar-header {
    min-height: 58px;
    border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

.plan-sidebar-scroll {
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
    overscroll-behavior: contain;
    text-wrap: pretty;
}
</style>
