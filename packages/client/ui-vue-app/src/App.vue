<template>
    <v-app class="claude-desktop-root">
        <!-- 左侧沉浸式侧边栏 -->
        <v-navigation-drawer
            v-model="drawerOpen"
            :temporary="!mdAndUp"
            :permanent="mdAndUp"
            width="260"
            class="border-e claude-drawer"
        >
            <ClaudeSidebar @open-settings="settingsOpen = true" />
        </v-navigation-drawer>

        <!-- 右侧主工作区 (会话区域) -->
        <v-main class="main-content-area">
            <v-btn
                v-if="!mdAndUp && !drawerOpen"
                class="mobile-nav-button"
                icon="mdi-menu"
                size="small"
                elevation="3"
                aria-label="打开侧栏"
                @click="drawerOpen = true"
            />
            <router-view />
        </v-main>

        <!-- 全局居中设置模态对话框 (Settings Dialog) -->
        <ClaudeSettingsModal v-model="settingsOpen" />
    </v-app>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useDisplay, useTheme } from 'vuetify'
import ClaudeSidebar from './ClaudeSidebar.vue'
import ClaudeSettingsModal from './ClaudeSettingsModal.vue'
import { useThemeController } from './theme.ts'

// 在根组件挂载的第一时间初始化全局主题，确保初次加载即生效用户偏好
const theme = useTheme()
useThemeController(theme)
const { mdAndUp } = useDisplay()

const settingsOpen = ref(false)
const drawerOpen = ref(true)

function handleKeydown(e: KeyboardEvent): void {
    // 支持全局快捷键 Ctrl+, 或 Cmd+, 打开设置
    if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault()
        settingsOpen.value = true
    }
}

onMounted(() => {
    window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.claude-desktop-root {
    background-color: rgb(var(--v-theme-background)) !important;
    color: rgb(var(--v-theme-on-background));
    height: 100vh;
    overflow: hidden;
}

.claude-drawer {
    background-color: rgb(var(--v-theme-surface)) !important;
    border-right-color: rgba(var(--v-theme-border), 0.4) !important;
}

.main-content-area {
    background-color: rgb(var(--v-theme-background)) !important;
    height: 100vh;
    overflow: hidden;
}

.mobile-nav-button {
    position: fixed;
    z-index: 20;
    top: 12px;
    left: 12px;
}
</style>
<!-- 全局滚动条样式必须内联在此: ui-vue-app 的 main 指向 lib/index.js,
     vuetify.ts 里的 .css import 经 tsdown 构建后丢失, 只有 Vite 直接编译的
     App.vue 内联样式可靠生效 (对齐 ui-theme: 去除两端箭头, 完全透明轨道) -->
<style>
@supports not selector(::-webkit-scrollbar) {
    html,
    body,
    *,
    *::before,
    *::after {
        scrollbar-width: thin !important;
        scrollbar-color: rgba(var(--v-theme-on-surface), 0.22) transparent !important;
    }
}

*::-webkit-scrollbar {
    width: 6px !important;
    height: 6px !important;
}

/* 彻底移除两端箭头按钮 (Stepper Buttons) */
*::-webkit-scrollbar-button {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
}

*::-webkit-scrollbar-track,
*::-webkit-scrollbar-corner {
    background: transparent !important;
    background-color: transparent !important;
}

*::-webkit-scrollbar-thumb {
    background-color: rgba(var(--v-theme-on-surface), 0.22) !important;
    border-radius: 9999px !important;
    transition: background-color 0.15s ease !important;
}

*::-webkit-scrollbar-thumb:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.42) !important;
}

*::-webkit-scrollbar-thumb:active {
    background-color: rgba(var(--v-theme-on-surface), 0.6) !important;
}
</style>
