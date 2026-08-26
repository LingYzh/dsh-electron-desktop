import { afterEach, describe, expect, it, vi } from 'vitest'
import { isZh } from '../src/locale.ts'
import { VUE_HISTORY_BASE } from '../src/history.ts'

describe('isZh', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('treats zh* navigator languages as Chinese', () => {
    vi.stubGlobal('navigator', { language: 'zh-CN' })
    expect(isZh()).toBe(true)
  })

  it('defaults to English when the navigator language is not Chinese', () => {
    vi.stubGlobal('navigator', { language: 'en-US' })
    expect(isZh()).toBe(false)
  })

  it('defaults to English when navigator.language is missing', () => {
    vi.stubGlobal('navigator', {})
    expect(isZh()).toBe(false)
  })
})

describe('VUE_HISTORY_BASE', () => {
  it('matches the Vite public base', () => {
    expect(VUE_HISTORY_BASE).toBe('/vue/')
  })
})
