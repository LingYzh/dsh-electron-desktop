// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import type { PermissionSelect } from '@deepseek-ai/dsh-permission-presets/client'
import type { PlanProjection } from '@deepseek-ai/dsh-plan-mode/client'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ConversationControls from '../src/ConversationControls.vue'

const SESSION_ID = 'session-controls' as SessionId

const PERMISSIONS: PermissionSelect = {
  options: [
    { value: 'read-only', name: 'read-only', description: 'Read only.' },
    { value: 'workspace-write', name: 'workspace-write', description: 'Write inside the workspace.' },
    { value: 'danger-full-access', name: 'danger-full-access', description: 'Full access.' },
  ],
  currentValue: 'workspace-write',
}

const stubs = {
  VChip: { inheritAttrs: false, template: '<span v-bind="$attrs"><slot /></span>' },
  VIcon: { template: '<span />' },
  VList: { template: '<div><slot /></div>' },
  VListItem: {
    props: ['title', 'subtitle', 'active', 'prependIcon', 'disabled'],
    emits: ['click'],
    template: '<button type="button" :disabled="disabled" @click="$emit(\'click\')">{{ title }}</button>',
  },
  VListSubheader: { template: '<div><slot /></div>' },
  VMenu: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
  VTooltip: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
}

function faceOf(snapshot: unknown) {
  return { getSnapshot: () => snapshot, subscribe: () => () => {} }
}

function createHarness(options: {
  permissions?: PermissionSelect
  plan?: PlanProjection
  command?: ReturnType<typeof vi.fn>
}) {
  const command = options.command ?? vi.fn().mockResolvedValue({ ok: true, value: { matched: true } })
  const session = {
    projections: {
      faceOf: (key: string) => faceOf(
        key === 'permissions' ? options.permissions
          : key === 'plan' ? options.plan
            : undefined,
      ),
    },
    command,
  }
  const ctx = {
    sessions: { binding: vi.fn(() => ({ session })) },
  } as unknown as Context
  return { ctx, command }
}

function mountControls(ctx: Context) {
  return mount(ConversationControls, {
    props: { sessionId: SESSION_ID },
    global: { stubs, provide: { dshCtx: ctx } },
  })
}

/** 按菜单项标题找到对应按钮并点击。 */
async function clickItem(wrapper: ReturnType<typeof mountControls>, title: string): Promise<void> {
  const item = wrapper.findAll('button').find(button => button.text() === title)
  expect(item, `menu item "${title}"`).toBeDefined()
  await item!.trigger('click')
  await flushPromises()
}

describe('ConversationControls merged mode select', () => {
  it('derives the current mode from plan state and the permission preset', async () => {
    const { ctx } = createHarness({
      permissions: PERMISSIONS,
      plan: { active: false, pending: false },
    })
    const wrapper = mountControls(ctx)
    await flushPromises()
    expect(wrapper.text()).toContain('Accept Edits')

    const { ctx: planningCtx } = createHarness({
      permissions: { ...PERMISSIONS, currentValue: 'read-only' },
      plan: { active: true, pending: false },
    })
    const planning = mountControls(planningCtx)
    await flushPromises()
    expect(planning.text()).toContain('Plan')
    wrapper.unmount()
    planning.unmount()
  })

  it('enters plan mode through read-only first, then /plan', async () => {
    const { ctx, command } = createHarness({
      permissions: PERMISSIONS,
      plan: { active: false, pending: false },
    })
    const wrapper = mountControls(ctx)
    await flushPromises()
    await clickItem(wrapper, 'Plan')
    expect(command.mock.calls.map(call => call[0])).toEqual(['/permission read-only', '/plan'])
    wrapper.unmount()
  })

  it('leaves plan mode before switching the preset when picking an execution mode', async () => {
    const { ctx, command } = createHarness({
      permissions: { ...PERMISSIONS, currentValue: 'read-only' },
      plan: { active: true, pending: false },
    })
    const wrapper = mountControls(ctx)
    await flushPromises()
    await clickItem(wrapper, 'Accept Edits')
    expect(command.mock.calls.map(call => call[0])).toEqual(['/plan off', '/permission workspace-write'])
    wrapper.unmount()
  })

  it('stops the chain when a command fails', async () => {
    const command = vi.fn().mockResolvedValue({ ok: false, error: { message: 'boom' } })
    const { ctx } = createHarness({
      permissions: PERMISSIONS,
      plan: { active: false, pending: false },
      command,
    })
    const wrapper = mountControls(ctx)
    await flushPromises()
    await clickItem(wrapper, 'Plan')
    expect(command.mock.calls.map(call => call[0])).toEqual(['/permission read-only'])
    wrapper.unmount()
  })

  it('sends no commands when the picked mode is already effective', async () => {
    const { ctx, command } = createHarness({
      permissions: PERMISSIONS,
      plan: { active: false, pending: false },
    })
    const wrapper = mountControls(ctx)
    await flushPromises()
    await clickItem(wrapper, 'Accept Edits')
    expect(command).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
