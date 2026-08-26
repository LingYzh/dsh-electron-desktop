<template>
  <v-app>
    <v-app-bar color="primary" density="comfortable">
      <v-app-bar-title>DeepSeek Harness</v-app-bar-title>
    </v-app-bar>
    <v-navigation-drawer permanent>
      <v-list nav>
        <v-list-item
          :to="{ path: '/settings/models' }"
          prepend-icon="mdi-cog"
          :title="settingsLabel"
        />
        <v-list-item
          :to="{ path: '/chat' }"
          prepend-icon="mdi-chat"
          :title="chatLabel"
        />
      </v-list>
    </v-navigation-drawer>
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isZh } from './locale.ts'

const settingsLabel = computed(() => (isZh() ? '设置' : 'Settings'))
const chatLabel = computed(() => (isZh() ? '会话' : 'Chat'))
</script>
