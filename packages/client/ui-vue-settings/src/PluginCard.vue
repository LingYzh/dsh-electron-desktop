<template>
    <v-card class="mb-4" v-if="shell.available">
        <v-card-title>{{ title }}</v-card-title>
        <v-card-subtitle>{{ description }}</v-card-subtitle>
        <v-card-text>
            <p v-if="secretHint !== undefined" class="text-body-2 mb-4">{{ secretHint }}</p>
            <v-text-field
                v-for="field in fields"
                :key="field.field"
                :model-value="textOf(field.field)"
                :label="field.label"
                :hint="field.hint"
                persistent-hint
                :type="field.secret === true ? 'password' : 'text'"
                :disabled="!shell.writable"
                :error="isInvalid(field.field)"
                :error-messages="isInvalid(field.field) ? invalidNumber : []"
                class="mb-4"
                @update:model-value="(value: string) => face.edit(field.field, value)"
            >
                <template v-if="isOverridden(field.field)" #append-inner>
                    <v-chip size="x-small">{{ overridden }}</v-chip>
                </template>
            </v-text-field>
        </v-card-text>
        <v-card-actions class="d-flex align-center ga-2 px-4 pb-3">
            <v-spacer />
            <v-btn variant="text" size="small" class="text-none" :disabled="!shell.dirty || shell.saving" @click="face.discard()">
                {{ discard }}
            </v-btn>
            <v-btn
                color="primary"
                size="small"
                class="text-none"
                :loading="shell.saving"
                :disabled="!shell.dirty || shell.invalid || !shell.writable"
                @click="face.save()"
            >
                {{ save }}
            </v-btn>
        </v-card-actions>
        <v-alert v-if="shell.failed" type="error" class="mx-4 mb-4">{{ saveFailed }}</v-alert>
    </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { translatePlugins } from './i18n.ts'
import { useSnapshot, type SnapshotSource } from './use-snapshot.ts'

/** One labeled control on a plugin card. */
export interface PluginField {
  field: string
  label: string
  hint: string
  secret?: boolean
}

interface CardFieldState {
  text: string
  overridden: boolean
  invalid: boolean
}

interface CardShell {
  available: boolean
  writable: boolean
  dirty: boolean
  invalid: boolean
  saving: boolean
  failed: boolean
}

interface CardActions {
  edit: (field: string, text: string) => void
  resetField: (field: string) => void
  save: () => void
  discard: () => void
}

const props = defineProps<{
  title: string
  description: string
  face: CardActions & { hooks: Record<string, SnapshotSource<CardShell & Record<string, unknown>>> }
  fields: readonly PluginField[]
  secretHint?: string
}>()

const snapshotStore = Object.values(props.face.hooks)[0]
if (snapshotStore === undefined) throw new Error('vue settings: plugin card has no snapshot store')
const snapshot = useSnapshot(snapshotStore)
const shell = computed(() => snapshot.value as CardShell)

function fieldState(field: string): CardFieldState | undefined {
  const value = snapshot.value[field]
  if (typeof value !== 'object' || value === null) return undefined
  return value as CardFieldState
}

function textOf(field: string): string {
  return fieldState(field)?.text ?? ''
}

function isInvalid(field: string): boolean {
  return fieldState(field)?.invalid === true
}

function isOverridden(field: string): boolean {
  return fieldState(field)?.overridden === true
}

const save = translatePlugins('save')
const discard = translatePlugins('discard')
const saveFailed = translatePlugins('saveFailed')
const invalidNumber = translatePlugins('invalidNumber')
const overridden = translatePlugins('overridden')
</script>
