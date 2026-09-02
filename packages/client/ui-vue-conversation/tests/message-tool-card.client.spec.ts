// @vitest-environment jsdom
import type { ConversationNode, SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ConversationMessage from '../src/ConversationMessage.vue'
import ToolCallCard from '../src/ToolCallCard.vue'

const SESSION_ID = 'session-message' as SessionId

const messageStubs = {
  // 保留关键 props 的文本形态，断言卡片的存在与状态而不依赖 Vuetify 渲染
  ToolCallCard: {
    props: ['title', 'running', 'isError', 'preview', 'callView', 'resultView'],
    emits: ['inspect'],
    template: '<div class="tool-call-card" @click="$emit(\'inspect\')">{{ title }} · {{ running ? \'运行中\' : \'已结束\' }}</div>',
  },
  MarkdownText: { props: ['text'], template: '<div class="md">{{ text }}</div>' },
  ConversationImage: { template: '<img />' },
  VAlert: { props: ['text'], template: '<div>{{ text }}</div>' },
  VChip: { template: '<span><slot /></span>' },
  VExpansionPanel: { template: '<div><slot /></div>' },
  VExpansionPanelText: { template: '<div><slot /></div>' },
  VExpansionPanelTitle: { template: '<div><slot /></div>' },
  VExpansionPanels: { template: '<div><slot /></div>' },
  VIcon: { template: '<span />' },
}

function mountMessage(node: ConversationNode) {
  return mount(ConversationMessage, {
    props: { node, sessionId: SESSION_ID },
    global: { stubs: messageStubs },
  })
}

describe('ConversationMessage tool rows', () => {
  it('renders nothing for an assistant node holding only a tool-call head', () => {
    const node = {
      kind: 'assistant',
      seq: 1,
      time: 1,
      turn: 1,
      step: 1,
      blocks: [{ kind: 'tool-call', callId: 'c1', name: 'edit', argsRaw: '{}' }],
    } as unknown as ConversationNode
    const wrapper = mountMessage(node)
    expect(wrapper.find('article').exists()).toBe(false)
    wrapper.unmount()
  })

  it('renders the text of an assistant node but never the tool-call head card', () => {
    const node = {
      kind: 'assistant',
      seq: 1,
      time: 1,
      turn: 1,
      step: 1,
      blocks: [
        { kind: 'text', text: '先看一下文件' },
        { kind: 'tool-call', callId: 'c1', name: 'edit', argsRaw: '{}' },
      ],
    } as unknown as ConversationNode
    const wrapper = mountMessage(node)
    expect(wrapper.text()).toContain('先看一下文件')
    expect(wrapper.find('.tool-call-card').exists()).toBe(false)
    wrapper.unmount()
  })

  it('renders a settled tool result as one ToolCallCard with a preview', () => {
    const node = {
      kind: 'tool-result',
      seq: 2,
      time: 2,
      callId: 'c1',
      call: { name: 'edit', argsRaw: '{}' },
      callTime: 1,
      content: [{ type: 'text', text: 'The file has been updated successfully.' }],
      isError: false,
      callView: null,
      resultView: null,
      subCalls: [],
    } as unknown as ConversationNode
    const wrapper = mountMessage(node)
    const card = wrapper.get('.tool-call-card')
    expect(card.text()).toContain('edit')
    expect(card.text()).toContain('已结束')
    wrapper.unmount()
  })
})

describe('ToolCallCard', () => {
  const cardStubs = {
    VCard: { template: '<div><slot /></div>' },
    VCardText: { template: '<div><slot /></div>' },
    VCardTitle: { template: '<div><slot /></div>' },
    VChip: { template: '<span class="chip"><slot /></span>' },
    VIcon: { template: '<span />' },
    VProgressCircular: { template: '<span class="progress" />' },
  }

  it('shows a spinner and no state chip while running', () => {
    const wrapper = mount(ToolCallCard, {
      props: { title: 'edit', running: true },
      global: { stubs: cardStubs },
    })
    expect(wrapper.find('.progress').exists()).toBe(true)
    expect(wrapper.find('.chip').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the failure chip for a settled error', () => {
    const wrapper = mount(ToolCallCard, {
      props: { title: 'edit', isError: true },
      global: { stubs: cardStubs },
    })
    expect(wrapper.find('.progress').exists()).toBe(false)
    expect(wrapper.text()).toContain('失败')
    wrapper.unmount()
  })
})
