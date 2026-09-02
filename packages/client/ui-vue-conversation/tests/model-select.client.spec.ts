// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import type { SessionModels } from '@deepseek-ai/dsh-api-remotes/client'
import type { SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ModelSelect from '../src/ModelSelect.vue'

const SESSION_ID = 'session-model' as SessionId

const DIRECTORY: SessionModels = {
  current: { provider: 'deepseek-official', model: 'deepseek-reasoner', reasoningEffort: 'low' },
  routable: true,
  groups: [{
    id: 'deepseek-official',
    name: 'DeepSeek',
    models: [
      {
        id: 'deepseek-reasoner',
        name: 'DeepSeek Reasoner',
        reasoning: {
          efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }],
          defaultEffort: 'high',
        },
      },
      { id: 'deepseek-chat', name: 'DeepSeek Chat', description: 'General chat' },
    ],
  }],
  failures: [],
}

const stubs = {
  VMenu: { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
  VCard: { template: '<div><slot /></div>' },
  VChip: { inheritAttrs: false, template: '<span v-bind="$attrs"><slot /></span>' },
  VList: { template: '<div><slot /></div>' },
  VListItem: {
    props: ['title', 'subtitle', 'active', 'disabled', 'prependIcon'],
    emits: ['click'],
    template: '<button type="button" :disabled="disabled" @click="$emit(\'click\')">{{ title }} {{ subtitle }}<slot name="append" /></button>',
  },
  VListSubheader: { template: '<div><slot /></div>' },
  VDivider: { template: '<hr />' },
  VAlert: { template: '<div class="alert"><slot /></div>' },
  VBtn: { emits: ['click'], template: '<button type="button" @click="$emit(\'click\')"><slot /></button>' },
  VIcon: { template: '<span />' },
}

function createHarness(options: { directory?: SessionModels; loadError?: string } = {}) {
  const directory = options.directory ?? DIRECTORY
  const modelsApi = options.loadError === undefined
    ? vi.fn().mockResolvedValue({ result: { ok: true, value: directory } })
    : vi.fn().mockResolvedValue({ result: { ok: false, error: { message: options.loadError } } })
  const selectModel = vi.fn().mockResolvedValue({
    result: { ok: true, value: { selected: directory.current } },
  })
  const ctx = {
    connection: { api: { sessions: { models: modelsApi, selectModel } } },
  } as unknown as Context
  return { ctx, modelsApi, selectModel }
}

function mountSelect(ctx: Context) {
  return mount(ModelSelect, {
    props: { sessionId: SESSION_ID },
    global: { stubs, provide: { dshCtx: ctx } },
  })
}

/** 按前缀找菜单按钮并点击（根面板行带当前值后缀，用前缀匹配）。 */
async function clickItem(wrapper: ReturnType<typeof mountSelect>, prefix: string): Promise<void> {
  const item = wrapper.findAll('button').find(button => button.text().trim().startsWith(prefix))
  expect(item, `menu item "${prefix}"`).toBeDefined()
  await item!.trigger('click')
  await flushPromises()
}

describe('ModelSelect', () => {
  it('loads the directory on mount and shows model · effort in the trigger', async () => {
    const { ctx, modelsApi } = createHarness()
    const wrapper = mountSelect(ctx)
    await flushPromises()
    expect(modelsApi).toHaveBeenCalledWith({ sessionId: SESSION_ID })
    expect(wrapper.text()).toContain('DeepSeek Reasoner')
    expect(wrapper.text()).toContain('Low')
    wrapper.unmount()
  })

  it('switches models without an effort so the provider default applies', async () => {
    const { ctx, selectModel } = createHarness()
    const wrapper = mountSelect(ctx)
    await flushPromises()
    await clickItem(wrapper, '模型')
    await clickItem(wrapper, 'DeepSeek Chat')
    expect(selectModel).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      provider: 'deepseek-official',
      model: 'deepseek-chat',
    })
    wrapper.unmount()
  })

  it('submits the picked reasoning effort with the current route', async () => {
    const { ctx, selectModel } = createHarness()
    const wrapper = mountSelect(ctx)
    await flushPromises()
    await clickItem(wrapper, '思考强度')
    await clickItem(wrapper, 'High')
    expect(selectModel).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      provider: 'deepseek-official',
      model: 'deepseek-reasoner',
      reasoningEffort: 'high',
    })
    wrapper.unmount()
  })

  it('hides the effort row when the current model carries no reasoning metadata', async () => {
    const { ctx } = createHarness({
      directory: { ...DIRECTORY, current: { provider: 'deepseek-official', model: 'deepseek-chat' } },
    })
    const wrapper = mountSelect(ctx)
    await flushPromises()
    expect(wrapper.text()).not.toContain('思考强度')
    wrapper.unmount()
  })

  it('offers the provider-default row only when the model has no default effort', async () => {
    const directory: SessionModels = {
      ...DIRECTORY,
      current: { provider: 'deepseek-official', model: 'deepseek-reasoner' },
      groups: [{
        id: 'deepseek-official',
        name: 'DeepSeek',
        models: [{
          id: 'deepseek-reasoner',
          name: 'DeepSeek Reasoner',
          reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }] },
        }],
      }],
    }
    const { ctx } = createHarness({ directory })
    const wrapper = mountSelect(ctx)
    await flushPromises()
    await clickItem(wrapper, '思考强度')
    expect(wrapper.text()).toContain('服务商默认')
    wrapper.unmount()
  })

  it('shows a load failure inline and retries from the error row', async () => {
    const { ctx, modelsApi } = createHarness({ loadError: 'catalog down' })
    const wrapper = mountSelect(ctx)
    await flushPromises()
    expect(wrapper.text()).toContain('catalog down')

    modelsApi.mockResolvedValue({ result: { ok: true, value: DIRECTORY } })
    await clickItem(wrapper, '重试')
    expect(modelsApi).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('DeepSeek Reasoner')
    wrapper.unmount()
  })
})
