// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import PlanReviewActions from '../src/PlanReviewActions.vue'
import type { PlanReview } from '../src/plan-review.ts'

const SESSION_ID = 'session-plan-review' as SessionId

const stubs = {
  VAlert: { template: '<div><slot /></div>' },
  VBtn: {
    inheritAttrs: false,
    props: ['value', 'loading', 'disabled'],
    emits: ['click'],
    template: '<button v-bind="$attrs" type="button" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
  },
  VBtnToggle: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div><slot /></div>',
  },
  VCard: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VIcon: { template: '<span />' },
  VSpacer: { template: '<span />' },
  VTextarea: { props: ['modelValue'], template: '<textarea />' },
}

function createHarness(options: { accepted: boolean }) {
  const respond = vi.fn().mockResolvedValue(options.accepted
    ? { accepted: true }
    : { accepted: false, reason: 'rejected by host' })
  const command = vi.fn().mockResolvedValue({ ok: true, value: { matched: true } })
  const review = {
    id: 'pending:review-1',
    markdown: '# Plan\n\nDo the thing.',
    wait: { kind: 'question', key: 'review-1', sessionId: SESSION_ID, respond },
    question: 'Approve this plan and leave plan mode?',
    questionId: 'plan-review',
    approveLabel: 'Approve',
    declineLabel: 'Keep planning',
  } as unknown as PlanReview
  const ctx = {
    sessions: { binding: vi.fn(() => ({ session: { command } })) },
  } as unknown as Context
  return { review, ctx, respond, command }
}

async function clickButton(wrapper: ReturnType<typeof mountReview>, text: string): Promise<void> {
  const button = wrapper.findAll('button').find(candidate => candidate.text().includes(text))
  expect(button, `button "${text}"`).toBeDefined()
  await button!.trigger('click')
  await flushPromises()
}

function mountReview(review: PlanReview, ctx: Context) {
  return mount(PlanReviewActions, {
    props: { review },
    global: { stubs, provide: { dshCtx: ctx } },
  })
}

describe('PlanReviewActions execution mode', () => {
  it('switches to workspace-write after an accepted approval by default', async () => {
    const { review, ctx, respond, command } = createHarness({ accepted: true })
    const wrapper = mountReview(review, ctx)
    await clickButton(wrapper, '确认执行')
    expect(respond).toHaveBeenCalledTimes(1)
    expect(command.mock.calls.map(call => call[0])).toEqual(['/permission workspace-write'])
    wrapper.unmount()
  })

  it('switches to danger-full-access when Auto is picked', async () => {
    const { review, ctx, respond, command } = createHarness({ accepted: true })
    const wrapper = mountReview(review, ctx)
    await wrapper.getComponent(stubs.VBtnToggle).vm.$emit('update:modelValue', 'auto')
    await clickButton(wrapper, '确认执行')
    expect(respond).toHaveBeenCalledTimes(1)
    expect(command.mock.calls.map(call => call[0])).toEqual(['/permission danger-full-access'])
    wrapper.unmount()
  })

  it('does not switch the preset when the approval is rejected', async () => {
    const { review, ctx, respond, command } = createHarness({ accepted: false })
    const wrapper = mountReview(review, ctx)
    await clickButton(wrapper, '确认执行')
    expect(respond).toHaveBeenCalledTimes(1)
    expect(command).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('rejected by host')
    wrapper.unmount()
  })
})
