// @vitest-environment jsdom
import type { SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import type { Context } from '@deepseek-ai/cordis'
import type { ConversationSnapshot, ISessions, IWorkspaces, SessionFace } from '@deepseek-ai/dsh-client-runtime/client'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConversationController } from '@deepseek-ai/dsh-client-conversation/src/client/controller.ts'
import ConversationComposer from '../src/ConversationComposer.vue'

const SESSION_ID = 'session-composer' as SessionId

const stubs = {
  ConversationControls: { template: '<div />' },
  ModelSelect: { template: '<div />' },
  SessionInfoMeter: { template: '<div />' },
  VAlert: { template: '<div><slot /></div>' },
  VBtn: {
    inheritAttrs: false,
    emits: ['click'],
    template: '<button v-bind="$attrs" type="button" @click="$emit(\'click\')"><slot /></button>',
  },
  VCard: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VChip: { template: '<span><slot /></span>' },
  VIcon: { template: '<span />' },
  VImg: { template: '<img />' },
  VList: { template: '<div><slot /></div>' },
  VListItem: {
    props: ['title', 'subtitle'],
    emits: ['click'],
    template: '<button type="button" @click="$emit(\'click\')">{{ title }} {{ subtitle }}</button>',
  },
  VListSubheader: { template: '<div><slot /></div>' },
  VMenu: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
  VOverlay: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
  VSelect: { template: '<select />' },
  VSpacer: { template: '<span />' },
  VTextarea: {
    props: ['modelValue'],
    emits: ['update:modelValue', 'keydown', 'compositionstart', 'compositionend', 'paste'],
    template: `<textarea
            :value="modelValue"
            @input="$emit('update:modelValue', $event.target.value)"
            @keydown="$emit('keydown', $event)"
            @compositionstart="$emit('compositionstart', $event)"
            @compositionend="$emit('compositionend', $event)"
            @paste="$emit('paste', $event)"
        />`,
  },
}

function createHarness() {
  const prompt = vi.fn().mockResolvedValue({ ok: true, value: undefined })
  const command = vi.fn().mockResolvedValue({ ok: true, value: { matched: true } })
  const session = {
    prompt,
    command,
  } as unknown as SessionFace
  const sessions = {
    binding: vi.fn(() => ({ session })),
  } as unknown as ISessions
  const controller = new ConversationController(sessions, {} as IWorkspaces)
  const conversation = {
    running: false,
    pending: [],
    promptError: null,
  } as unknown as ConversationSnapshot
  const commandsList = vi.fn().mockResolvedValue({ ok: true, value: [] })
  const skillsList = vi.fn().mockResolvedValue({ result: { ok: true, value: { skills: [] } } })
  const ctx = {
    sessions,
    connection: {
      api: {
        skills: { list: skillsList },
      },
    },
    remote: {
      commands: { list: commandsList },
      fileReferences: { list: vi.fn() },
      sessionReferenceResolver: { candidates: vi.fn() },
    },
  } as unknown as Context
  return { controller, conversation, prompt, command, commandsList, skillsList, ctx }
}

describe('ConversationComposer', () => {
  it('shows the command/reference hint as the idle placeholder', () => {
    const { controller, conversation, ctx } = createHarness()
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    expect(wrapper.get('textarea').attributes('placeholder')).toBe('输入 / 使用命令，输入 @ 引用文件')
    wrapper.unmount()
  })

  it('does not submit Enter while an IME composition is active', async () => {
    const { controller, conversation, prompt, ctx } = createHarness()
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    const textarea = wrapper.get('textarea')
    await textarea.setValue('中文内容')
    await textarea.trigger('compositionstart')
    await textarea.trigger('keydown', { key: 'Enter' })

    expect(prompt).not.toHaveBeenCalled()

    await textarea.trigger('compositionend')
    await textarea.trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => {
      expect(prompt).toHaveBeenCalledTimes(1)
    })
    wrapper.unmount()
  })

  it('lists slash command suggestions with exactly one remote argument', async () => {
    const { controller, conversation, commandsList, ctx } = createHarness()
    commandsList.mockResolvedValue({
      ok: true,
      value: [{ name: 'plan', description: 'Enter plan mode' }],
    })
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    await wrapper.get('textarea').setValue('/')
    await flushPromises()

    // 该远端方法未声明 cancellation：多传 AbortSignal 会被 api-gateway 的参数个数检查抛错
    expect(commandsList).toHaveBeenCalledWith(SESSION_ID)
    expect(commandsList.mock.calls[0]).toHaveLength(1)
    expect(wrapper.text()).toContain('/plan')
    wrapper.unmount()
  })

  it('uses Shift+Enter for a newline without submitting', async () => {
    const { controller, conversation, prompt, ctx } = createHarness()
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    const textarea = wrapper.get('textarea')
    await textarea.setValue('line one')
    await textarea.trigger('keydown', { key: 'Enter', shiftKey: true })

    expect(prompt).not.toHaveBeenCalled()
    expect(controller.face(SESSION_ID).getSnapshot().draft).toBe('line one')
    wrapper.unmount()
  })

  it('loads slash-command suggestions and inserts the selected command', async () => {
    const { controller, conversation, prompt, ctx } = createHarness()
    vi.mocked(ctx.remote.commands.list).mockResolvedValue({
      ok: true,
      value: [{ name: 'plan', description: 'Create an implementation plan' }],
    })
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    const textarea = wrapper.get('textarea')
    await textarea.setValue('/pl')
    await flushPromises()

    expect(wrapper.text()).toContain('/plan')
    await textarea.trigger('keydown', { key: 'Enter' })

    expect(controller.face(SESSION_ID).getSnapshot().draft).toBe('/plan ')
    expect(prompt).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('lists commands and skills in separate sections', async () => {
    const { controller, conversation, commandsList, skillsList, ctx } = createHarness()
    commandsList.mockResolvedValue({
      ok: true,
      value: [{ name: 'plan', description: 'Create an implementation plan' }],
    })
    skillsList.mockResolvedValue({
      result: { ok: true, value: { skills: [{ name: 'review', description: 'Code review', modelInvocable: true }] } },
    })
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    await wrapper.get('textarea').setValue('/')
    await flushPromises()

    // 断言限定在建议菜单内，避免页面上其他文案干扰
    const text = wrapper.get('.trigger-menu').text()
    const commandsAt = text.indexOf('命令')
    const skillsAt = text.indexOf('技能')
    expect(commandsAt).toBeGreaterThanOrEqual(0)
    expect(skillsAt).toBeGreaterThan(commandsAt)
    expect(text.indexOf('/plan')).toBeGreaterThan(commandsAt)
    expect(text.indexOf('/plan')).toBeLessThan(skillsAt)
    expect(text.indexOf('/review')).toBeGreaterThan(skillsAt)
    wrapper.unmount()
  })

  it('shows only the skills section when no commands match', async () => {
    const { controller, conversation, skillsList, ctx } = createHarness()
    skillsList.mockResolvedValue({
      result: { ok: true, value: { skills: [{ name: 'review', description: 'Code review', modelInvocable: true }] } },
    })
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    await wrapper.get('textarea').setValue('/')
    await flushPromises()

    const menu = wrapper.get('.trigger-menu')
    expect(menu.text()).not.toContain('命令')
    expect(menu.text()).toContain('技能')
    expect(menu.text()).toContain('/review')
    wrapper.unmount()
  })

  it('inserts the picked suggestion on mouse click', async () => {
    const { controller, conversation, commandsList, ctx } = createHarness()
    commandsList.mockResolvedValue({
      ok: true,
      value: [{ name: 'plan', description: 'Create an implementation plan' }],
    })
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })
    await wrapper.get('textarea').setValue('/pl')
    await flushPromises()

    const item = wrapper.findAll('button').find(button => button.text().includes('/plan'))
    expect(item).toBeDefined()
    await item!.trigger('click')
    await flushPromises()

    expect(controller.face(SESSION_ID).getSnapshot().draft).toBe('/plan ')
    wrapper.unmount()
  })

  it('replaces the composer with an approval request and submits the decision', async () => {
    const { controller, conversation, ctx } = createHarness()
    const respond = vi.fn().mockResolvedValue({ accepted: true })
    const pendingConversation = {
      ...conversation,
      pending: [{
        kind: 'approval',
        sessionId: SESSION_ID,
        payload: { approvalId: 'approval-1', toolName: 'Bash', reason: 'Run a command' },
        respond,
      }],
    } as unknown as ConversationSnapshot
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation: pendingConversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    expect(wrapper.text()).toContain('需要你的批准')
    await wrapper.get('button:nth-of-type(2)').trigger('click')
    await flushPromises()

    expect(respond).toHaveBeenCalledWith({
      ok: true,
      value: { sessionId: SESSION_ID, approvalId: 'approval-1', outcome: 'allowed-once' },
    })
    wrapper.unmount()
  })

  it('renders plan review actions in the composer and handles approval', async () => {
    const { controller, conversation, ctx } = createHarness()
    const respond = vi.fn().mockResolvedValue({ accepted: true })
    const pendingConversation = {
      ...conversation,
      pending: [{
        kind: 'question',
        sessionId: SESSION_ID,
        key: 'q:plan-1',
        payload: {
          questions: [{
            id: 'plan-review',
            question: 'Review the plan before execution',
            detail: '# Implementation Plan\n\n- Step 1: Research\n- Step 2: Code\n- Step 3: Verify',
            options: [
              { label: 'Approve', description: 'Proceed with execution' },
              { label: 'Decline', description: 'Keep planning' },
            ],
            intent: { kind: 'plan-review', approve: 'Approve' },
          }],
        },
        respond,
      }],
    } as unknown as ConversationSnapshot

    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation: pendingConversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    expect(wrapper.text()).toContain('计划审核')
    expect(wrapper.text()).toContain('Review the plan before execution')

    // 验证没有渲染常规下拉选择框
    expect(wrapper.find('select').exists()).toBe(false)

    const card = wrapper.find('.plan-review-card')
    expect(card.exists()).toBe(true)
    expect(card.attributes('data-plan-review-key')).toBe('q:plan-1')
    expect(wrapper.text()).not.toContain('Step 1: Research')

    // 默认状态呈现三按钮：提出意见、拒绝、确认执行
    const buttons = wrapper.findAll('button')
    const feedbackBtn = buttons.find(b => b.text().includes('提出意见'))
    const declineBtn = buttons.find(b => b.text().includes('拒绝'))
    const approveBtn = buttons.find(b => b.text().includes('确认执行'))
    expect(feedbackBtn).toBeDefined()
    expect(declineBtn).toBeDefined()
    expect(approveBtn).toBeDefined()

    // 点击确认执行
    await approveBtn!.trigger('click')
    await flushPromises()

    expect(respond).toHaveBeenCalledWith({
      ok: true,
      value: {
        sessionId: SESSION_ID,
        answer: {
          answers: [{ id: 'plan-review', selected: ['Approve'] }],
        },
      },
    })
    wrapper.unmount()
  })

  it('handles decline without feedback', async () => {
    const { controller, conversation, ctx } = createHarness()
    const respond = vi.fn().mockResolvedValue({ accepted: true })
    const pendingConversation = {
      ...conversation,
      pending: [{
        kind: 'question',
        sessionId: SESSION_ID,
        key: 'q:plan-2',
        payload: {
          questions: [{
            id: 'plan-review',
            question: 'Review the plan before execution',
            detail: '# Plan',
            options: [
              { label: 'Approve', description: 'Proceed with execution' },
              { label: 'Decline', description: 'Keep planning' },
            ],
            intent: { kind: 'plan-review', approve: 'Approve' },
          }],
        },
        respond,
      }],
    } as unknown as ConversationSnapshot

    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation: pendingConversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    const declineBtn = wrapper.findAll('button').find(b => b.text().includes('拒绝'))
    expect(declineBtn).toBeDefined()
    await declineBtn!.trigger('click')
    await flushPromises()

    expect(respond).toHaveBeenCalledWith({
      ok: true,
      value: {
        sessionId: SESSION_ID,
        answer: {
          answers: [{ id: 'plan-review', selected: ['Decline'] }],
        },
      },
    })
    wrapper.unmount()
  })

  it('enters inline feedback mode, hides decline, enables submit on input, and submits custom-only feedback', async () => {
    const { controller, conversation, ctx } = createHarness()
    const respond = vi.fn().mockResolvedValue({ accepted: true })
    const pendingConversation = {
      ...conversation,
      pending: [{
        kind: 'question',
        sessionId: SESSION_ID,
        key: 'q:plan-3',
        payload: {
          questions: [{
            id: 'plan-review',
            question: 'Review the plan before execution',
            detail: '# Plan',
            options: [
              { label: 'Approve', description: 'Proceed with execution' },
              { label: 'Decline', description: 'Keep planning' },
            ],
            intent: { kind: 'plan-review', approve: 'Approve' },
          }],
        },
        respond,
      }],
    } as unknown as ConversationSnapshot

    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation: pendingConversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    // 点击提出意见
    const feedbackBtn = wrapper.findAll('button').find(b => b.text().includes('提出意见'))
    await feedbackBtn!.trigger('click')

    // 验证标题变化与输入框出现
    expect(wrapper.text()).toContain('提出修改意见')
    const feedbackBox = wrapper.find('.plan-review-body')
    expect(feedbackBox.find('textarea').exists()).toBe(true)

    // 验证在提意见状态下，拒绝按钮不显示，提供返回与提交按钮
    expect(wrapper.findAll('button').some(b => b.text().includes('拒绝'))).toBe(false)
    const backBtn = wrapper.findAll('button').find(b => b.text().includes('返回'))
    const submitFeedbackBtn = wrapper.findAll('button').find(b => b.text().includes('提交'))
    expect(backBtn).toBeDefined()
    expect(submitFeedbackBtn).toBeDefined()

    // 未填写意见时，提交按钮置灰
    expect(submitFeedbackBtn!.attributes('disabled')).toBeDefined()

    // 测试返回按钮能够退出提意见状态
    await backBtn!.trigger('click')
    expect(wrapper.find('.plan-review-body textarea').exists()).toBe(false)
    expect(wrapper.findAll('button').some(b => b.text().includes('拒绝'))).toBe(true)

    // 再次点击提出意见并输入文字
    const feedbackBtnAgain = wrapper.findAll('button').find(b => b.text().includes('提出意见'))
    await feedbackBtnAgain!.trigger('click')

    const textarea = wrapper.find('.plan-review-body textarea')
    await textarea.setValue('请补充测试用例并简化步骤')

    const activeSubmitBtn = wrapper.findAll('button').find(b => b.text().includes('提交'))
    expect(activeSubmitBtn!.attributes('disabled')).toBeUndefined()

    await activeSubmitBtn!.trigger('click')
    await flushPromises()

    expect(respond).toHaveBeenCalledWith({
      ok: true,
      value: {
        sessionId: SESSION_ID,
        answer: {
          answers: [{
            id: 'plan-review',
            selected: [],
            custom: '请补充测试用例并简化步骤',
          }],
        },
      },
    })
    wrapper.unmount()
  })

  it('keeps the feedback editor open and shows a rejected response reason', async () => {
    const { controller, conversation, ctx } = createHarness()
    const respond = vi.fn().mockResolvedValue({ accepted: false, reason: 'bad-request' })
    const pendingConversation = {
      ...conversation,
      pending: [{
        kind: 'question',
        sessionId: SESSION_ID,
        key: 'q:plan-error',
        payload: {
          questions: [{
            id: 'plan-review',
            question: 'Review the plan before execution',
            detail: '# Plan',
            options: [{ label: 'Approve' }, { label: 'Decline' }],
            intent: { kind: 'plan-review', approve: 'Approve' },
          }],
        },
        respond,
      }],
    } as unknown as ConversationSnapshot
    const wrapper = mount(ConversationComposer, {
      props: { controller, sessionId: SESSION_ID, conversation: pendingConversation },
      global: { stubs, provide: { dshCtx: ctx } },
    })

    const feedbackBtn = wrapper.findAll('button').find(button => button.text().includes('提出意见'))
    await feedbackBtn!.trigger('click')
    await wrapper.get('.plan-review-body textarea').setValue('请补充验收条件')
    const submitBtn = wrapper.findAll('button').find(button => button.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('bad-request')
    expect(wrapper.find('.plan-review-body textarea').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('image attachments', () => {
  // jsdom 没有实现 URL.createObjectURL/revokeObjectURL，用 mock 补上并在每例后移除
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview-url')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    delete (URL as unknown as Record<string, unknown>).createObjectURL
    delete (URL as unknown as Record<string, unknown>).revokeObjectURL
  })

  function mountComposer() {
    const harness = createHarness()
    const wrapper = mount(ConversationComposer, {
      props: { controller: harness.controller, sessionId: SESSION_ID, conversation: harness.conversation },
      global: { stubs, provide: { dshCtx: harness.ctx } },
    })
    return { ...harness, wrapper }
  }

  function addImage(controller: ConversationController): void {
    controller.addImages(SESSION_ID, [new File(['x'], 'shot.png', { type: 'image/png' })])
  }

  it('opens a preview when a thumbnail is clicked and closes via the close control', async () => {
    const { controller, wrapper } = mountComposer()
    addImage(controller)
    await nextTick()

    await wrapper.get('.attachment-thumb').trigger('click')

    expect(wrapper.get('.preview-overlay .preview-image').attributes('src')).toBe('blob:preview-url')

    await wrapper.get('.preview-close').trigger('click')
    expect(wrapper.find('.preview-overlay').exists()).toBe(false)
    wrapper.unmount()
  })

  it('removes an image from the corner button without opening the preview', async () => {
    const { controller, wrapper } = mountComposer()
    addImage(controller)
    await nextTick()

    await wrapper.get('.attachment-remove').trigger('click')

    expect(controller.face(SESSION_ID).getSnapshot().images).toHaveLength(0)
    expect(wrapper.find('.preview-overlay').exists()).toBe(false)
    wrapper.unmount()
  })

  it('closes the preview when the previewed image is removed', async () => {
    const { controller, wrapper } = mountComposer()
    addImage(controller)
    await nextTick()

    await wrapper.get('.attachment-thumb').trigger('click')
    expect(wrapper.find('.preview-overlay').exists()).toBe(true)

    await wrapper.get('.attachment-remove').trigger('click')
    expect(wrapper.find('.preview-overlay').exists()).toBe(false)
    wrapper.unmount()
  })
})
