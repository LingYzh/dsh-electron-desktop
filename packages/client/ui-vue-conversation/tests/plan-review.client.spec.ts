// @vitest-environment jsdom
import type { SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import type { ConversationSnapshot, PendingInteraction } from '@deepseek-ai/dsh-client-runtime/client'
import { describe, expect, it, vi } from 'vitest'
import {
  clampPlanPanelWidth, dismissPlan, isPlanPanelOpen, readPlanPanelState, reopenPlan,
  resizePlanPanelWidth, writePlanPanelState,
} from '../src/plan-panel-state.ts'
import { latestPlanOf, planReviewOf } from '../src/plan-review.ts'

const SESSION_ID = 'session-plan' as SessionId

describe('plan review projection', () => {
  it('recognizes only a complete pending plan review', () => {
    const review = planReviewOf(pendingPlan())

    expect(review).toMatchObject({
      id: 'pending:q:plan',
      markdown: '# Review plan',
      questionId: 'plan-review',
      approveLabel: 'Approve',
      declineLabel: 'Keep planning',
    })

    expect(planReviewOf(pendingPlan({ detail: undefined }))).toBeUndefined()
    expect(planReviewOf(pendingPlan({ multiSelect: true }))).toBeUndefined()
    expect(planReviewOf(pendingPlan({
      options: [{ label: 'Approve' }, { label: 'Keep planning' }, { label: 'Ask later' }],
    }))).toBeUndefined()
  })

  it('uses the most recent durable plan tool call, including a settled call', () => {
    const first = toolNode('tool:first', {
      callId: 'call-first',
      name: 'exit_plan_mode',
      argsRaw: JSON.stringify({ plan: '# First plan' }),
    })
    const latest = toolNode('tool:latest', {
      kind: 'tool-result',
      callId: 'call-latest',
      call: {
        name: 'exit_plan_mode',
        argsRaw: JSON.stringify({ plan: '# Latest plan' }),
      },
    })

    expect(latestPlanOf(conversationWith(first, latest))).toEqual({
      id: 'call-latest',
      markdown: '# Latest plan',
    })
  })

  it('falls back past malformed or unrelated tool-call arguments', () => {
    const valid = toolNode('tool:valid', {
      callId: 'call-valid',
      name: 'exit_plan_mode',
      argsRaw: JSON.stringify({ plan: '# Earlier valid plan' }),
    })
    const badJson = toolNode('tool:bad-json', {
      callId: 'call-bad-json',
      name: 'exit_plan_mode',
      argsRaw: '{not-json',
    })
    const otherTool = toolNode('tool:other', {
      callId: 'call-other',
      name: 'write',
      argsRaw: JSON.stringify({ plan: '# Not a plan review' }),
    })
    const malformedResult = toolNode('tool:malformed-result', {
      kind: 'tool-result',
      callId: 'call-malformed-result',
    })

    expect(latestPlanOf(conversationWith(valid, badJson, otherTool, malformedResult))).toEqual({
      id: 'call-valid',
      markdown: '# Earlier valid plan',
    })
  })
})

describe('plan panel state', () => {
  it('persists an isolated dismissal and opens a new plan revision by default', () => {
    const storage = memoryStorage()
    const initial = readPlanPanelState(storage)
    expect(isPlanPanelOpen(initial, String(SESSION_ID), 'call-one')).toBe(true)

    const dismissed = {
      ...dismissPlan(initial, String(SESSION_ID), 'call-one'),
      width: 476,
    }
    writePlanPanelState(dismissed, storage)

    const restored = readPlanPanelState(storage)
    expect(restored.width).toBe(476)
    expect(isPlanPanelOpen(restored, String(SESSION_ID), 'call-one')).toBe(false)
    expect(isPlanPanelOpen(restored, String(SESSION_ID), 'call-two')).toBe(true)
    expect(isPlanPanelOpen(restored, 'other-session', 'call-one')).toBe(true)
    expect(isPlanPanelOpen(reopenPlan(restored, String(SESSION_ID)), String(SESSION_ID), 'call-one')).toBe(true)
  })

  it('resizes toward the drag direction and clamps for narrow workspaces', () => {
    expect(clampPlanPanelWidth(100, 1000)).toBe(280)
    expect(clampPlanPanelWidth(700, 1000)).toBe(650)
    expect(clampPlanPanelWidth(2000, 2000)).toBe(1550)
    expect(clampPlanPanelWidth(360, 550)).toBe(350)
    expect(resizePlanPanelWidth(360, 500, 450, 1000)).toBe(410)
    expect(resizePlanPanelWidth(360, 500, 550, 1000)).toBe(310)
    expect(resizePlanPanelWidth(360, 500, 100, 1000)).toBe(650)
    expect(resizePlanPanelWidth(360, 500, 900, 1000)).toBe(280)
  })
})

function pendingPlan(questionOverrides: Record<string, unknown> = {}): Extract<PendingInteraction, { kind: 'question' }> {
  return {
    kind: 'question',
    key: 'q:plan',
    sessionId: SESSION_ID,
    payload: {
      questions: [{
        id: 'plan-review',
        question: 'Review this plan',
        detail: '# Review plan',
        options: [{ label: 'Approve' }, { label: 'Keep planning' }],
        intent: { kind: 'plan-review', approve: 'Approve' },
        ...questionOverrides,
      }],
    },
    respond: vi.fn(),
  } as unknown as Extract<PendingInteraction, { kind: 'question' }>
}

function toolNode(key: string, root: unknown): { key: string; kind: string; data: { root: unknown } } {
  return { key, kind: 'tool-call', data: { root } }
}

function conversationWith(...nodes: Array<{ key: string; kind: string; data: { root: unknown } }>): ConversationSnapshot {
  const byKey = new Map(nodes.map(node => [node.key, node]))
  return {
    chat: {
      order: nodes.map(node => node.key),
      nodes: {
        get: (key: string) => byKey.get(key) as never,
        values: () => [...byKey.values()] as never,
      },
    },
  } as unknown as ConversationSnapshot
}

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
  } as Storage
}
