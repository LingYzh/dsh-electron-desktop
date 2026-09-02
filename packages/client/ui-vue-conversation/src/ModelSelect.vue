<template>
    <v-menu v-model="menuOpen" :close-on-content-click="false">
        <template #activator="{ props: menuProps }">
            <v-chip
                v-bind="menuProps"
                class="model-chip"
                size="small"
                variant="text"
                prepend-icon="mdi-brain"
                append-icon="mdi-chevron-down"
                aria-label="选择模型"
            >
                <span class="chip-label">{{ modelLabel }}</span>
                <span v-if="effortLabel !== undefined" class="effort-label text-medium-emphasis">· {{ effortLabel }}</span>
            </v-chip>
        </template>

        <v-card min-width="300" max-width="min(380px, calc(100vw - 24px))">
            <v-alert v-if="error" class="ma-2" density="compact" type="error" variant="tonal">
                <div class="d-flex align-center">
                    <span class="flex-grow-1">{{ error }}</span>
                    <v-btn size="x-small" variant="text" @click="loadModels">重试</v-btn>
                </div>
            </v-alert>

            <v-list v-if="pane === 'root'" density="compact">
                <v-list-item title="模型" @click="pane = 'model'">
                    <template #append>
                        <span class="text-caption text-medium-emphasis mr-1">{{ modelLabel }}</span>
                        <v-icon icon="mdi-chevron-right" size="16" />
                    </template>
                </v-list-item>
                <v-list-item v-if="reasoning !== undefined" title="思考强度" @click="pane = 'effort'">
                    <template #append>
                        <span class="text-caption text-medium-emphasis mr-1">{{ effortLabel }}</span>
                        <v-icon icon="mdi-chevron-right" size="16" />
                    </template>
                </v-list-item>
            </v-list>

            <template v-else-if="pane === 'model'">
                <v-list density="compact">
                    <v-list-item prepend-icon="mdi-arrow-left" title="模型" @click="pane = 'root'" />
                </v-list>
                <v-divider />
                <v-list density="compact" class="model-list">
                    <template v-for="group in models?.groups ?? []" :key="group.id">
                        <v-list-subheader>{{ group.name }}</v-list-subheader>
                        <v-list-item
                            v-for="model in group.models"
                            :key="`${group.id}/${model.id}`"
                            :title="model.name"
                            :subtitle="model.description"
                            :active="models?.current.provider === group.id && models?.current.model === model.id"
                            :disabled="busy"
                            @click="chooseModel(group.id, model.id)"
                        />
                    </template>
                    <v-list-item
                        v-for="failure in models?.failures ?? []"
                        :key="failure.id"
                        :title="failure.name"
                        :subtitle="failure.message"
                        disabled
                    />
                </v-list>
            </template>

            <v-list v-else density="compact">
                <v-list-item prepend-icon="mdi-arrow-left" title="思考强度" @click="pane = 'root'" />
                <v-divider />
                <v-list-item
                    v-for="choice in effortChoices"
                    :key="choice.key"
                    :title="choice.label"
                    :subtitle="choice.description"
                    :active="choice.effort === effectiveEffort"
                    :disabled="busy"
                    @click="chooseEffort(choice.effort)"
                />
            </v-list>
        </v-card>
    </v-menu>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type { ModelSelection, SessionModels } from '@deepseek-ai/dsh-api-remotes/client'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'

/**
 * 模型 + 思考强度座位（操作行右侧）。两级菜单对齐 React 版 ModelSelect 的语义：
 * 换模型不带 effort（宿主落该模型的 provider/adapter 默认强度）；换强度提交
 * 同 provider/model + 新 reasoningEffort。宿主是唯一事实源，选择成功后 reload。
 */
const props = defineProps<{ sessionId: SessionId }>()
const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ModelSelect requires dshCtx')

type Pane = 'root' | 'model' | 'effort'

interface EffortChoice {
    key: string
    effort: string | undefined
    label: string
    description?: string
}

const models = ref<SessionModels | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)
const menuOpen = ref(false)
const pane = ref<Pane>('root')

/** 当前路由对应的目录条目；目录重载后当前模型可能已不在任何分组里（目录成员资格只是参考）。 */
const currentEntry = computed(() => {
    const snapshot = models.value
    if (snapshot === null) return undefined
    const current = snapshot.current
    for (const group of snapshot.groups) {
        if (group.id !== current.provider) continue
        const model = group.models.find(item => item.id === current.model)
        if (model !== undefined) return { group, model }
    }
    return undefined
})

const reasoning = computed(() => currentEntry.value?.model.reasoning)
/** 生效强度：会话显式选择优先，其次 adapter 默认；两者都空 = 服务商默认行为。 */
const effectiveEffort = computed(() => models.value?.current.reasoningEffort ?? reasoning.value?.defaultEffort)

const modelLabel = computed(() => currentEntry.value?.model.name ?? models.value?.current.model ?? '模型')
const effortLabel = computed(() => {
    const info = reasoning.value
    if (info === undefined) return undefined
    const effort = effectiveEffort.value
    if (effort === undefined) return '默认'
    return info.efforts.find(item => item.id === effort)?.name ?? effort
})

/** 强度项：模型未配默认强度时首行是「服务商默认」（提交时省略 effort 字段）。 */
const effortChoices = computed<readonly EffortChoice[]>(() => {
    const info = reasoning.value
    if (info === undefined) return []
    return [
        ...info.defaultEffort === undefined
            ? [{ key: 'provider-default', effort: undefined, label: '服务商默认' }]
            : [],
        ...info.efforts.map(item => ({
            key: `effort:${item.id}`,
            effort: item.id as string | undefined,
            label: item.name,
            ...item.description === undefined ? {} : { description: item.description },
        })),
    ]
})

watch(menuOpen, (open) => {
    if (!open) return
    pane.value = 'root'
    void loadModels()
})

onMounted(() => {
    void loadModels()
})

async function loadModels(): Promise<void> {
    try {
        const response = await ctx.connection.api.sessions.models({ sessionId: props.sessionId })
        if (!response.result.ok) throw new Error(response.result.error.message)
        models.value = response.result.value
        error.value = null
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : String(caught)
    }
}

async function chooseModel(provider: string, model: string): Promise<void> {
    const current = models.value?.current
    if (current?.provider === provider && current.model === model) {
        menuOpen.value = false
        return
    }
    await submit({ provider, model })
}

async function chooseEffort(effort: string | undefined): Promise<void> {
    const current = models.value?.current
    if (current === undefined) return
    if (effectiveEffort.value === effort) {
        menuOpen.value = false
        return
    }
    await submit({
        provider: current.provider,
        model: current.model,
        ...effort === undefined ? {} : { reasoningEffort: effort },
    })
}

async function submit(selection: ModelSelection): Promise<void> {
    if (busy.value) return
    busy.value = true
    error.value = null
    try {
        const response = await ctx.connection.api.sessions.selectModel({
            sessionId: props.sessionId,
            ...selection,
        })
        if (!response.result.ok) throw new Error(response.result.error.message)
        await loadModels()
        menuOpen.value = false
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : String(caught)
    } finally {
        busy.value = false
    }
}
</script>

<style scoped>
.model-chip {
    max-width: 300px;
}

/* 强度名永远完整显示，收缩只截断模型名；content 限宽保证 label 进入收缩计算 */
.model-chip :deep(.v-chip__content) {
    max-width: 100%;
}

.chip-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.effort-label {
    flex: 0 0 auto;
    white-space: nowrap;
}

.model-list {
    max-height: 360px;
    overflow-y: auto;
}

/* 收窄到 460px 以下收成纯图标（容器是 ConversationComposer 的 .composer-shell） */
@container (max-width: 460px) {
    .chip-label,
    .effort-label {
        display: none;
    }
}
</style>
