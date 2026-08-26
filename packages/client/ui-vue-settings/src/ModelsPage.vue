<template>
  <div>
    <h1 class="text-h5 mb-2">{{ t('title') }}</h1>
    <p class="text-body-2 mb-4">{{ t('intro') }}</p>
    <v-alert v-if="state.status === 'error'" type="error" class="mb-4">
      {{ state.error ?? t('loadFailed') }}
      <template #append>
        <v-btn variant="text" @click="reload">{{ t('retry') }}</v-btn>
      </template>
    </v-alert>
    <v-progress-linear v-if="state.status === 'loading' || state.status === 'idle'" indeterminate class="mb-4" />
    <v-list v-else>
      <v-list-item
        v-for="row in state.rows"
        :key="row.entry.provider"
        :title="row.entry.displayName"
        :subtitle="row.credential?.configured === true ? t('credentialConfigured') : t('credentialMissing')"
      >
        <template #append>
          <v-btn variant="text" size="small" @click="openEditor(row)">{{ t('edit') }}</v-btn>
          <v-btn
            v-if="row.removable"
            variant="text"
            size="small"
            color="error"
            @click="openDelete(row)"
          >
            {{ t('remove') }}
          </v-btn>
        </template>
      </v-list-item>
    </v-list>

    <v-dialog v-model="editorOpen" max-width="480">
      <v-card v-if="editorTarget !== undefined">
        <v-card-title>{{ editorTarget.entry.displayName }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="keyDraft"
            :label="t('keyInput')"
            :placeholder="editorTarget.credential?.configured === true ? t('keyStored') : t('keyPlaceholder')"
            :error-messages="keyError"
            type="password"
            autocomplete="off"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editorOpen = false">{{ t('cancel') }}</v-btn>
          <v-btn color="primary" :loading="saving" :disabled="saving" @click="saveKey">{{ t('apply') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="deleteOpen" max-width="480">
      <v-card v-if="deleteTarget !== undefined">
        <v-card-title>{{ interpolate(t('deleteTitle'), { provider: deleteTarget.entry.displayName }) }}</v-card-title>
        <v-card-text>
          {{ interpolate(t('deleteDescriptionWithCredential'), { provider: deleteTarget.entry.displayName }) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteOpen = false">{{ t('cancel') }}</v-btn>
          <v-btn color="error" :loading="deleting" @click="confirmDelete">
            {{ interpolate(t('deleteConfirm'), { provider: deleteTarget.entry.displayName }) }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="onboardingOpen" persistent max-width="480">
      <v-card>
        <v-card-title>{{ t('onboardingTitle') }}</v-card-title>
        <v-card-text>
          <p class="mb-4">{{ t('onboardingDescription') }}</p>
          <v-text-field
            v-model="onboardingKey"
            :label="t('keyInput')"
            :placeholder="t('keyPlaceholder')"
            :error-messages="onboardingError"
            type="password"
            autocomplete="off"
          />
        </v-card-text>
        <v-card-actions>
          <v-btn variant="text" @click="dismissOnboarding">{{ t('onboardingLater') }}</v-btn>
          <v-spacer />
          <v-btn color="primary" :loading="onboardingSaving" @click="saveOnboarding">
            {{ t('onboardingSave') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import type { Context } from '@deepseek-ai/cordis'
import { apiKeyFailure } from '@deepseek-ai/dsh-client-ui-settings/src/client/api-key.ts'
import { onboardingReadiness } from '@deepseek-ai/dsh-client-ui-settings/src/client/onboarding-readiness.ts'
import { interpolate } from './copy.ts'
import { translateModels } from './i18n.ts'
import { credentialRefOf } from './provider-key.ts'
import { useSnapshot } from './use-snapshot.ts'

const ctx = inject<Context>('dshCtx')
if (ctx === undefined) throw new Error('vue settings: dshCtx is missing')

const models = ctx.get('modelsSettings') as Context['modelsSettings'] | undefined
if (models === undefined) throw new Error('vue settings: modelsSettings is missing')
const state = useSnapshot(models.store)
const t = (key: Parameters<typeof translateModels>[0]): string => translateModels(key)

type ProviderRow = (typeof state.value.rows)[number]

const editorOpen = ref(false)
const editorTarget = ref<ProviderRow | undefined>()
const keyDraft = ref('')
const keyError = ref<string | undefined>()
const saving = ref(false)

const deleteOpen = ref(false)
const deleteTarget = ref<ProviderRow | undefined>()
const deleting = ref(false)

const onboardingDismissed = ref(false)
const onboardingKey = ref('')
const onboardingError = ref<string | undefined>()
const onboardingSaving = ref(false)
const readiness = computed(() => onboardingReadiness(state.value))
const onboardingOpen = computed({
  get: () => !onboardingDismissed.value && readiness.value.kind === 'credential-missing',
  set: (open) => { if (!open) onboardingDismissed.value = true },
})

onMounted(() => {
  if (state.value.status === 'idle') void models.load()
})

watch(readiness, (next) => {
  if (next.kind === 'provider-ready' || next.kind === 'adapter-absent' || next.kind === 'unavailable') {
    onboardingDismissed.value = true
  }
})

function reload(): void {
  void models.load()
}

function openEditor(row: ProviderRow): void {
  editorTarget.value = row
  keyDraft.value = ''
  keyError.value = undefined
  editorOpen.value = true
}

function openDelete(row: ProviderRow): void {
  deleteTarget.value = row
  deleteOpen.value = true
}

async function saveKey(): Promise<void> {
  const row = editorTarget.value
  if (row === undefined) return
  const failure = apiKeyFailure(keyDraft.value)
  if (failure !== undefined) {
    keyError.value = t(failure)
    return
  }
  if (keyDraft.value.length === 0) {
    editorOpen.value = false
    return
  }
  const ref = credentialRefOf(row)
  if (ref === undefined) return
  saving.value = true
  const error = await models.writeCredential(ref, keyDraft.value)
  saving.value = false
  if (error !== undefined) {
    keyError.value = error
    return
  }
  editorOpen.value = false
}

async function confirmDelete(): Promise<void> {
  const row = deleteTarget.value
  if (row === undefined) return
  deleting.value = true
  const error = await models.removeProvider({
    settingsNs: row.entry.settingsNs,
    settingsPath: row.entry.settingsPath,
    ...row.apiKeyEnv !== undefined ? { credentialRef: row.apiKeyEnv } : {},
  })
  deleting.value = false
  if (error !== undefined) return
  deleteOpen.value = false
}

function dismissOnboarding(): void {
  onboardingDismissed.value = true
}

async function saveOnboarding(): Promise<void> {
  const official = state.value.rows.find(row => row.entry.provider === 'deepseek-official')
  if (official === undefined) return
  if (onboardingKey.value.trim().length === 0) {
    onboardingError.value = t('keyRequired')
    return
  }
  const failure = apiKeyFailure(onboardingKey.value)
  if (failure !== undefined) {
    onboardingError.value = t(failure)
    return
  }
  const ref = credentialRefOf(official)
  if (ref === undefined) return
  onboardingSaving.value = true
  const error = await models.writeCredential(ref, onboardingKey.value)
  onboardingSaving.value = false
  if (error !== undefined) {
    onboardingError.value = error
    return
  }
  onboardingDismissed.value = true
}
</script>
