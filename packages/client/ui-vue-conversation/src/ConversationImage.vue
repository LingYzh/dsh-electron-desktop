<template>
    <v-skeleton-loader v-if="loading" type="image" width="220" height="150" />
    <v-img
        v-else-if="url"
        class="message-image rounded-lg"
        :src="url"
        :alt="attachment.name || '图片附件'"
        max-width="420"
        max-height="320"
        cover
        @click="dialog = true"
    />
    <v-alert v-else density="compact" type="error" variant="tonal">
        图片加载失败
    </v-alert>

    <v-dialog v-model="dialog" max-width="min(92vw, 1200px)">
        <v-card>
            <v-img :src="url || ''" max-height="82vh" contain />
        </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import { inject, onBeforeUnmount, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'

const props = defineProps<{
    sessionId: SessionId
    attachment: ImageAttachmentRef
}>()

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('ConversationImage requires dshCtx')

const loading = ref(false)
const url = ref<string | null>(null)
const dialog = ref(false)
let generation = 0

watch(() => [props.sessionId, props.attachment.attachmentId] as const, () => {
    void loadImage()
}, { immediate: true })

onBeforeUnmount(releaseUrl)

async function loadImage(): Promise<void> {
    const currentGeneration = ++generation
    loading.value = true
    releaseUrl()
    const session = ctx.sessions.binding(props.sessionId)?.session
    if (session === undefined) {
        loading.value = false
        return
    }
    const result = await session.readAttachment(props.attachment.attachmentId)
    if (currentGeneration !== generation) return
    loading.value = false
    if (!result.ok) return
    url.value = URL.createObjectURL(new Blob([result.value.data], { type: result.value.attachment.mediaType }))
}

function releaseUrl(): void {
    if (url.value !== null) URL.revokeObjectURL(url.value)
    url.value = null
}
</script>

<style scoped>
.message-image {
    cursor: zoom-in;
}
</style>
