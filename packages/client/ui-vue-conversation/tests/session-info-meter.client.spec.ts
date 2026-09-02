// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import SessionInfoMeter from '../src/SessionInfoMeter.vue'

const SESSION_ID = 'session-info' as SessionId

const stubs = {
  VMenu: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
  VCard: { template: '<div><slot /></div>' },
  VDivider: { template: '<hr />' },
  VSpacer: { template: '<span />' },
}

function faceOf(snapshot: unknown) {
  return { getSnapshot: () => snapshot, subscribe: () => () => {} }
}

function mountMeter(projections: Record<string, unknown>) {
  const session = {
    projections: { faceOf: (key: string) => faceOf(projections[key]) },
  }
  const ctx = {
    sessions: { binding: vi.fn(() => ({ session })) },
  } as unknown as Context
  return mount(SessionInfoMeter, {
    props: { sessionId: SESSION_ID },
    global: { stubs, provide: { dshCtx: ctx } },
  })
}

describe('SessionInfoMeter', () => {
  it('renders nothing while no projection has any data', () => {
    const wrapper = mountMeter({})
    expect(wrapper.find('.info-trigger').exists()).toBe(false)
    wrapper.unmount()
  })

  it('opens a panel with the context-window bar and all five legend rows', () => {
    const wrapper = mountMeter({
      contextPressure: { pressureTokens: 122_300, contextWindow: 1_000_000 },
      contextBreakdown: { systemTokens: 3_100, toolsTokens: 13_100, messageTokens: 62_200 },
    })

    const trigger = wrapper.get('.info-trigger')
    expect(trigger.attributes('aria-label')).toBe('上下文已用 12%')

    const text = wrapper.text()
    expect(text).toContain('上下文窗口')
    expect(text).toContain('~122K / 1M · 12%')
    for (const label of ['消息', '工具 Schema', '系统提示', '其他', '空闲']) {
      expect(text).toContain(label)
    }
    // other = 122300 − 78400 = 43900 → ~43.9K；free = 877700 → 87.8%
    expect(text).toContain('~43.9K')
    expect(text).toContain('87.8%')
    wrapper.unmount()
  })

  it('lists the session stats and token usage rows', () => {
    const wrapper = mountMeter({
      sessionStats: {
        turns: 6, steps: 18, llmMs: 81_000, toolMs: 1_000,
        ttftMs: 2_400, ttftSteps: 2, decodeMs: 60_000, decodeTokens: 6_600,
      },
      tokenUsage: {
        uncachedInputTokens: 60_000, cacheReadTokens: 180_000,
        cacheWriteTokens: 10_000, outputTokens: 6_600,
      },
    })

    const text = wrapper.text()
    expect(text).toContain('会话统计')
    expect(text).toContain('6 轮 · 18 步')
    expect(text).toContain('1m21s')
    expect(text).toContain('1.2s')
    expect(text).toContain('110 tok/s')
    expect(text).toContain('72%')
    expect(text).toContain('250K')
    expect(text).toContain('6.6K')
    wrapper.unmount()
  })

  it('still renders the trigger with an empty ring when only stats exist', () => {
    const wrapper = mountMeter({
      sessionStats: {
        turns: 1, steps: 1, llmMs: 500, toolMs: 0,
        ttftMs: 0, ttftSteps: 0, decodeMs: 0, decodeTokens: 0,
      },
    })

    const trigger = wrapper.get('.info-trigger')
    expect(trigger.attributes('aria-label')).toBe('会话统计')

    const text = wrapper.text()
    expect(text).not.toContain('上下文窗口')
    expect(text).toContain('会话统计')
    expect(text).toContain('1 轮 · 1 步')
    wrapper.unmount()
  })
})
