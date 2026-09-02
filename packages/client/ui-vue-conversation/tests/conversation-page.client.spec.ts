// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import type { ConversationSnapshot } from '@deepseek-ai/dsh-client-runtime/client'
import ConversationPage from '../src/ConversationPage.vue'
import { PLAN_PANEL_STORAGE_KEY } from '../src/plan-panel-state.ts'

const SESSION_ID = 'plan-session' as SessionId
const pointerCaptures = new WeakMap<HTMLElement, number>()
const originalSetPointerCapture = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'setPointerCapture')
const originalReleasePointerCapture = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'releasePointerCapture')
const originalHasPointerCapture = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hasPointerCapture')
const originalScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo')

const stubs = {
  ConversationComposer: { template: '<div />' },
  ConversationMessage: { template: '<div />' },
  MarkdownText: { template: '<div />' },
  PlanSidebar: { template: '<div />' },
  VAlert: { template: '<div><slot /></div>' },
  VBtn: {
    emits: ['click'],
    template: '<button type="button" @click="$emit(\'click\')"><slot /></button>',
  },
  VCard: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VChip: { template: '<span><slot /></span>' },
  VDialog: { template: '<div><slot /></div>' },
  VDivider: { template: '<hr />' },
  VExpansionPanel: { template: '<div><slot /></div>' },
  VExpansionPanelText: { template: '<div><slot /></div>' },
  VExpansionPanelTitle: { template: '<div><slot /></div>' },
  VExpansionPanels: { template: '<div><slot /></div>' },
  VIcon: { template: '<span />' },
  VList: { template: '<div><slot /></div>' },
  VListItem: { template: '<button type="button"><slot /></button>' },
  VMenu: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
  VNavigationDrawer: { template: '<div><slot /></div>' },
  VProgressCircular: { template: '<span />' },
  VSelect: { template: '<select />' },
  VSpacer: { template: '<span />' },
  VTab: { template: '<button type="button"><slot /></button>' },
  VTabs: { template: '<div><slot /></div>' },
  VTextField: { template: '<input />' },
  VTimeline: { template: '<div><slot /></div>' },
  VTimelineItem: { template: '<div><slot /></div>' },
  VWindow: { template: '<div><slot /></div>' },
  VWindowItem: { template: '<div><slot /></div>' },
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
    configurable: true,
    value(this: HTMLElement, pointerId: number) {
      pointerCaptures.set(this, pointerId)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'releasePointerCapture', {
    configurable: true,
    value(this: HTMLElement, pointerId: number) {
      if (pointerCaptures.get(this) === pointerId) pointerCaptures.delete(this)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', {
    configurable: true,
    value(this: HTMLElement, pointerId: number) {
      return pointerCaptures.get(this) === pointerId
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value() {},
  })
})

afterEach(() => {
  localStorage.clear()
})

afterAll(() => {
  restorePointerMethod('setPointerCapture', originalSetPointerCapture)
  restorePointerMethod('releasePointerCapture', originalReleasePointerCapture)
  restorePointerMethod('hasPointerCapture', originalHasPointerCapture)
  restorePointerMethod('scrollTo', originalScrollTo)
})

describe('ConversationPage plan panel', () => {
  it('resizes from the separator and persists the final width on pointer-up', async () => {
    const wrapper = mountPage()
    const handle = wrapper.get('.plan-resize-handle')

    await dispatchPointer(handle.element, 'pointerdown', { pointerId: 1, clientX: 500 })
    expect(handle.classes()).toContain('is-resizing')
    await dispatchPointer(handle.element, 'pointermove', { pointerId: 1, clientX: 450 })
    expect(wrapper.get('.conversation-main').attributes('style')).toContain('--plan-panel-width: 410px')

    await dispatchPointer(handle.element, 'pointerup', { pointerId: 1, clientX: 450 })
    expect(handle.classes()).not.toContain('is-resizing')
    expect(JSON.parse(localStorage.getItem(PLAN_PANEL_STORAGE_KEY) ?? '{}')).toMatchObject({ width: 410 })
    wrapper.unmount()
  })

  it('releases an active pointer capture when the page unmounts', async () => {
    const wrapper = mountPage()
    const handle = wrapper.get('.plan-resize-handle')

    await dispatchPointer(handle.element, 'pointerdown', { pointerId: 2, clientX: 500 })
    expect(handle.element.hasPointerCapture(2)).toBe(true)
    wrapper.unmount()

    expect(handle.element.hasPointerCapture(2)).toBe(false)
  })

  it('renders in-flight tool calls as running tool cards in the message list', async () => {
    const wrapper = mountPage({
      runningCalls: [{
        callId: 'c1',
        name: 'edit',
        argsRaw: '{}',
        turn: 1,
        step: 1,
        time: 1,
        callView: null,
        subCalls: [],
      }],
    } as Partial<ConversationSnapshot>)
    const cards = wrapper.findAll('.running-tool')
    expect(cards).toHaveLength(1)
    expect(cards[0]?.text()).toContain('edit')
    wrapper.unmount()
  })
})

function mountPage(conversationOverrides: Partial<ConversationSnapshot> = {}) {
  return mount(ConversationPage, {
    global: {
      provide: { dshCtx: pageContext(conversationOverrides) },
      stubs,
    },
  })
}

function pageContext(conversationOverrides: Partial<ConversationSnapshot> = {}): Context {
  const conversation = { ...conversationSnapshot(), ...conversationOverrides }
  const session = snapshotSource(conversation)
  const sessionList = snapshotSource({
    current: SESSION_ID,
    byId: { [SESSION_ID]: { displayTitle: 'Plan session' } },
  })
  const workspaceList = snapshotSource({ items: [] })
  return {
    connection: {
      api: {
        agentPresets: {
          list: vi.fn().mockResolvedValue({ result: { ok: true, value: { presets: [] } } }),
        },
      },
    },
    sessions: {
      list: sessionList,
      binding: vi.fn(() => ({ session })),
      fork: vi.fn(),
      open: vi.fn(),
    },
    workspaces: {
      list: workspaceList,
      archiveSession: vi.fn(),
      connectWorkspace: vi.fn(),
      create: vi.fn(),
      pickDirectory: vi.fn(),
      startSession: vi.fn(),
    },
  } as unknown as Context
}

function conversationSnapshot(): ConversationSnapshot {
  const root = {
    callId: 'plan-call',
    name: 'exit_plan_mode',
    argsRaw: JSON.stringify({ plan: '# Persistent plan' }),
  }
  const node = { kind: 'tool-call', data: { root } }
  return {
    chat: {
      order: ['tool:plan'],
      nodes: {
        get: (key: string) => key === 'tool:plan' ? node : undefined,
        values: () => [node],
      },
    },
    nodes: [],
    partial: null,
    runningCalls: [],
    queue: [],
    composerPhase: 'engaged',
    hasMore: false,
    loadingOlder: false,
    openState: 'open',
    openError: null,
    blank: false,
    removed: false,
  } as unknown as ConversationSnapshot
}

function snapshotSource<T>(value: T): { getSnapshot(): T; subscribe(listener: () => void): () => void } {
  return {
    getSnapshot: () => value,
    subscribe: () => () => {},
  }
}

function restorePointerMethod(name: string, descriptor: PropertyDescriptor | undefined): void {
  if (descriptor === undefined) {
    Reflect.deleteProperty(HTMLElement.prototype, name)
    return
  }
  Object.defineProperty(HTMLElement.prototype, name, descriptor)
}

async function dispatchPointer(
  target: Element,
  type: string,
  values: { button?: number; pointerId: number; clientX: number },
): Promise<void> {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(event, {
    button: { value: values.button ?? 0 },
    pointerId: { value: values.pointerId },
    clientX: { value: values.clientX },
  })
  target.dispatchEvent(event)
  await nextTick()
}
