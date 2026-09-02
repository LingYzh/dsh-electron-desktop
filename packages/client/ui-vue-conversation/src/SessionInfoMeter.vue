<template>
    <v-menu v-if="visible" location="top" :close-on-content-click="false">
        <template #activator="{ props: menuProps }">
            <button
                v-bind="menuProps"
                type="button"
                class="info-trigger"
                :aria-label="triggerLabel"
            >
                <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden>
                    <circle class="ring-track" cx="7" cy="7" :r="RING_RADIUS" />
                    <circle
                        class="ring-fill"
                        cx="7"
                        cy="7"
                        :r="RING_RADIUS"
                        :stroke-dasharray="`${ringDash} ${RING_LENGTH}`"
                        transform="rotate(-90 7 7)"
                    />
                </svg>
            </button>
        </template>

        <v-card class="info-panel" width="360">
            <div v-if="occupancy" class="panel-section">
                <div class="d-flex align-baseline">
                    <span class="text-subtitle-2">上下文窗口</span>
                    <v-spacer />
                    <span class="text-body-2 text-medium-emphasis">
                        ~{{ formatTokens(occupancy.usedTokens) }} / {{ formatTokens(occupancy.contextWindow) }} · {{ occupancy.percent }}%
                    </span>
                </div>
                <div class="context-bar" aria-hidden>
                    <div
                        v-for="segment in segments"
                        :key="segment.key"
                        class="context-segment"
                        :class="`seg-${segment.key}`"
                        :style="{ width: `${segment.percentOfWindow}%` }"
                    />
                </div>
                <div class="legend">
                    <div v-for="segment in segments" :key="segment.key" class="legend-row d-flex align-center">
                        <span class="swatch" :class="`seg-${segment.key}`" aria-hidden />
                        <span>{{ segmentLabels[segment.key] }}</span>
                        <v-spacer />
                        <span class="legend-tokens">~{{ formatTokens(segment.tokens) }}</span>
                        <span class="legend-percent text-medium-emphasis">{{ formatPercent(segment.percentOfWindow) }}</span>
                    </div>
                </div>
                <!-- contextBreakdown 是启发式估算（对 CJK/JSON schema 系统性低估），
                     「其他」段吸收估算与实测的差值，分类只作构成参考 -->
                <div class="text-caption text-medium-emphasis mt-2">分类为估算构成，总计以实测占用为准</div>
            </div>

            <template v-if="statsRows.length > 0">
                <v-divider v-if="occupancy" class="my-3" />
                <div class="panel-section">
                    <div class="text-subtitle-2 mb-1">会话统计</div>
                    <div v-for="row in statsRows" :key="row.label" class="stats-row d-flex">
                        <span class="text-medium-emphasis">{{ row.label }}</span>
                        <v-spacer />
                        <span>{{ row.value }}</span>
                    </div>
                </div>
            </template>
        </v-card>
    </v-menu>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import type { SessionStatsProjection } from '@deepseek-ai/dsh-session-stats/client'
import type {
    ContextBreakdownProjection, ContextPressureProjection, TokenUsageProjection,
} from '@deepseek-ai/dsh-token-meter/client'
import { useSnapshot } from './use-snapshot.ts'
import {
    billedInputTokens, cacheHitPercent, contextOccupancy, contextSegments,
    formatDuration, formatTokens, formatTokensPerSecond,
} from './session-info.ts'

const props = defineProps<{ sessionId: SessionId }>()
const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('SessionInfoMeter requires dshCtx')

const session = ctx.sessions.binding(props.sessionId)?.session
if (session === undefined) throw new Error(`SessionInfoMeter: session ${props.sessionId} is unavailable`)

const statsFace = session.projections.faceOf('sessionStats')
const usageFace = session.projections.faceOf('tokenUsage')
const pressureFace = session.projections.faceOf('contextPressure')
const breakdownFace = session.projections.faceOf('contextBreakdown')
const stats = useSnapshot(statsFace, statsFace.getSnapshot() as SessionStatsProjection | undefined)
const usage = useSnapshot(usageFace, usageFace.getSnapshot() as TokenUsageProjection | undefined)
const pressure = useSnapshot(pressureFace, pressureFace.getSnapshot() as ContextPressureProjection | undefined)
const breakdown = useSnapshot(breakdownFace, breakdownFace.getSnapshot() as ContextBreakdownProjection | undefined)

/** 环形几何：14px viewBox、2px 描边（与原型 ContextMeter 一致）。 */
const RING_RADIUS = 5.5
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

const occupancy = computed(() => contextOccupancy(pressure.value))
const ringDash = computed(() => RING_LENGTH * (occupancy.value?.percent ?? 0) / 100)
const triggerLabel = computed(() => occupancy.value === null
    ? '会话统计'
    : `上下文已用 ${occupancy.value.percent}%`)

const segments = computed(() => {
    const current = occupancy.value
    if (current === null) return []
    // 零宽分段不渲染：0% 占用时细线分段也会在空条上画出填充假象
    return contextSegments(current, breakdown.value).filter(segment => segment.percentOfWindow > 0)
})

const segmentLabels: Record<string, string> = {
    messages: '消息',
    tools: '工具 Schema',
    system: '系统提示',
    other: '其他',
    free: '空闲',
}

const hasStats = computed(() => stats.value !== undefined && stats.value.steps > 0)
const hasUsage = computed(() => {
    const current = usage.value
    return current !== undefined && (billedInputTokens(current) > 0 || current.outputTokens > 0)
})
// 原型 ContextMeter 在 occupancy 缺失时整体不渲染；合并入口放宽到任一有数据，
// 无占用数据时 ring 画空环，面板只显示统计区
const visible = computed(() => occupancy.value !== null || hasStats.value || hasUsage.value)

interface StatsRow {
    label: string
    value: string
}

const statsRows = computed<StatsRow[]>(() => {
    const rows: StatsRow[] = []
    const currentStats = stats.value
    if (currentStats !== undefined && currentStats.steps > 0) {
        rows.push({ label: '轮次 · 步数', value: `${currentStats.turns} 轮 · ${currentStats.steps} 步` })
        if (currentStats.llmMs > 0) rows.push({ label: 'LLM 耗时', value: formatDuration(currentStats.llmMs) })
        if (currentStats.toolMs > 0) rows.push({ label: '工具调用耗时', value: formatDuration(currentStats.toolMs) })
        if (currentStats.ttftSteps > 0) {
            rows.push({ label: '首 token 平均', value: formatDuration(currentStats.ttftMs / currentStats.ttftSteps) })
        }
        if (currentStats.decodeMs > 0) {
            const throughput = formatTokensPerSecond(currentStats.decodeTokens / (currentStats.decodeMs / 1_000))
            rows.push({ label: '吞吐', value: `${throughput} tok/s` })
        }
    }
    const currentUsage = usage.value
    if (currentUsage !== undefined && (billedInputTokens(currentUsage) > 0 || currentUsage.outputTokens > 0)) {
        const cacheHit = cacheHitPercent(currentUsage)
        if (cacheHit !== null) rows.push({ label: '缓存命中', value: `${cacheHit}%` })
        rows.push({ label: '输入 token', value: formatTokens(billedInputTokens(currentUsage)) })
        rows.push({ label: '输出 token', value: formatTokens(currentUsage.outputTokens) })
    }
    return rows
})

/** 图例百分比：一位小数，整数不带小数点（6.2% / 88%）。 */
function formatPercent(value: number): string {
    const rounded = Math.round(value * 10) / 10
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`
}
</script>

<style scoped>
.info-trigger {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: rgb(var(--v-theme-on-surface));
    cursor: pointer;
}

.info-trigger:hover {
    background: rgba(var(--v-theme-on-surface), 0.08);
}

.ring-track {
    fill: none;
    stroke: rgba(var(--v-theme-on-surface), 0.12);
    stroke-width: 2;
}

.ring-fill {
    fill: none;
    stroke: rgb(var(--v-theme-primary));
    stroke-width: 2;
    stroke-linecap: round;
    transition: stroke-dasharray 0.2s ease-out;
}

.info-panel {
    padding: 14px 16px;
}

.context-bar {
    display: flex;
    height: 8px;
    margin-top: 10px;
    overflow: hidden;
    border-radius: 4px;
    background: rgba(var(--v-theme-on-surface), 0.06);
}

.context-segment {
    height: 100%;
}

.seg-messages {
    background: rgb(var(--v-theme-primary));
}

.seg-tools {
    background: rgb(var(--v-theme-info));
}

.seg-system {
    background: rgb(var(--v-theme-success));
}

.seg-other {
    background: rgb(var(--v-theme-warning));
}

.seg-free {
    background: rgba(var(--v-theme-on-surface), 0.08);
}

.legend {
    margin-top: 10px;
    font-size: 0.8125rem;
}

.legend-row {
    min-height: 24px;
}

.swatch {
    flex: 0 0 auto;
    width: 10px;
    height: 10px;
    margin-right: 8px;
    border-radius: 3px;
}

.legend-tokens {
    margin-left: 12px;
}

.legend-percent {
    flex: 0 0 44px;
    margin-left: 12px;
    text-align: right;
}

.stats-row {
    min-height: 24px;
    font-size: 0.8125rem;
}
</style>
