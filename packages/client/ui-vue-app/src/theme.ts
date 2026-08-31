/**
 * Claude theme tokens and reactive theme controller.
 * @module @deepseek-ai/dsh-client-ui-vue-app/src/theme
 */
import { ref, watch, type Ref } from 'vue'
import type { ThemeInstance } from 'vuetify'

export type ThemeMode = 'dark' | 'light' | 'system'

/**
 * Claude Dark theme tokens (Anthropic / Claude.com design system).
 */
export const claudeDarkTheme = {
  dark: true,
  colors: {
    background: '#141413',
    surface: '#1f1e1d',
    'surface-bright': '#262624',
    'surface-light': '#2c2b28',
    'surface-variant': '#262624',
    'on-surface-variant': '#a1a1aa',
    primary: '#d97757', // Claude signature Terracotta
    'primary-darken-1': '#c15f3e',
    secondary: '#6a9bcc',
    'secondary-darken-1': '#5282b2',
    accent: '#788c5d',
    error: '#e05757',
    info: '#6a9bcc',
    success: '#788c5d',
    warning: '#d97757',
    border: '#302f2b',
    'border-subtle': '#262624',
  },
}

/**
 * Claude Light theme tokens (Anthropic signature warm off-white).
 */
export const claudeLightTheme = {
  dark: false,
  colors: {
    background: '#faf9f5', // Warm paper background
    surface: '#ffffff',
    'surface-bright': '#ffffff',
    'surface-light': '#f5f3ec',
    'surface-variant': '#f0eee6',
    'on-surface-variant': '#6a685f',
    primary: '#d97757', // Same signature Terracotta
    'primary-darken-1': '#c15f3e',
    secondary: '#6a9bcc',
    'secondary-darken-1': '#5282b2',
    accent: '#788c5d',
    error: '#ba1a1a',
    info: '#00639b',
    success: '#3b693a',
    warning: '#d97757',
    border: '#e8e6dc',
    'border-subtle': '#f0eee6',
  },
}

const THEME_STORAGE_KEY = 'dsh:theme_preference'

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/**
 * Provide a reactive controller for Claude Dark/Light themes.
 * @param theme - Vuetify theme instance.
 * @returns reactive state and toggle actions.
 */
export function useThemeController(theme?: ThemeInstance): {
  mode: Ref<ThemeMode>
  isDark: Ref<boolean>
  setMode: (mode: ThemeMode) => void
  toggle: () => void
} {
  const saved = (typeof localStorage !== 'undefined'
    ? (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null)
    : null) ?? 'dark'

  const mode = ref<ThemeMode>(saved)
  const isDark = ref<boolean>(mode.value === 'dark' || (mode.value === 'system' && getSystemPrefersDark()))

  const applyTheme = (currentMode: ThemeMode): void => {
    const effectiveDark = currentMode === 'dark' || (currentMode === 'system' && getSystemPrefersDark())
    isDark.value = effectiveDark
    if (theme !== undefined) {
      theme.global.name.value = effectiveDark ? 'claudeDark' : 'claudeLight'
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, currentMode)
    }
  }

  watch(mode, (next) => {
    applyTheme(next)
  }, { immediate: true })

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaQuery.addEventListener('change', () => {
      if (mode.value === 'system') {
        applyTheme('system')
      }
    })
  }

  return {
    mode,
    isDark,
    setMode: (nextMode: ThemeMode) => { mode.value = nextMode },
    toggle: () => {
      mode.value = isDark.value ? 'light' : 'dark'
    },
  }
}
