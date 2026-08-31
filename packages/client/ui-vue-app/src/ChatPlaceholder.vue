<template>
  <v-container class="py-8">
    <v-alert type="info" variant="tonal">
      {{ copy }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isZh } from './locale.ts'

const copy = computed(() => (
  isZh()
    ? '会话视图尚未迁移到 Vue 外壳。请使用默认 React UI，或打开设置页121。'
    : 'Chat has not been migrated to the Vue shell yet. Use the default React UI, or open Settings.'
))
</script>
