// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
import type { CardActions } from '@deepseek-ai/dsh-client-ui-settings/src/client/card-form.ts'
import type { ModelsSettingsState, ProviderRow } from '@deepseek-ai/dsh-client-ui-settings/src/client/models-store.ts'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AgentPresetsPage from '../src/AgentPresetsPage.vue'
import ModelListEditor from '../src/ModelListEditor.vue'
import ModelsPage from '../src/ModelsPage.vue'
import ProviderEditorCard from '../src/ProviderEditorCard.vue'
import PluginCard from '../src/PluginCard.vue'
import SettingsLayout from '../src/SettingsLayout.vue'

afterEach(() => {
  document.body.innerHTML = ''
})

const vuetifyStubs = {
  VAlert: { template: '<div><slot /><slot name="append" /></div>' },
  VBtn: { template: '<button type="button"><slot /></button>' },
  VCard: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VCardItem: { template: '<div><slot /></div>' },
  VCardSubtitle: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VChip: { template: '<span><slot /></span>' },
  VDialog: { template: '<div><slot /></div>' },
  VList: { template: '<div><slot /></div>' },
  VListItem: {
    props: ['title', 'disabled'],
    template: '<button type="button" :disabled="disabled" @click="$emit(\'click\')">{{ title }}<slot /><slot name="append" /></button>',
  },
  VMenu: {
    template: '<div><slot name="activator" :props="{}" /><slot /></div>',
  },
  VTabs: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div><slot /><button type="button" data-tab="plugins" @click="$emit(\'update:modelValue\', \'plugins\')">Plugins</button></div>',
  },
  VTab: { template: '<span><slot /></span>' },
  VContainer: { template: '<div><slot /></div>' },
  VDivider: { template: '<hr />' },
  VProgressLinear: { template: '<div />' },
  VSelect: { template: '<select><slot /></select>' },
  VCombobox: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  VSpacer: { template: '<span />' },
  VTextField: {
    props: ['modelValue', 'type', 'label'],
    emits: ['update:modelValue'],
    template:
      '<input :type="type || \'text\'" :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  VRow: { template: '<div><slot /></div>' },
  VCol: { template: '<div><slot /></div>' },
}

function officialRow(configured: boolean): ProviderRow {
  return {
    entry: {
      provider: 'deepseek-official',
      displayName: 'DeepSeek',
      settingsNs: 'llm-deepseek',
      settingsPath: [],
      active: true,
      supportsBuiltinModelCatalog: true,
      supportsEndpointModelDiscovery: true,
    },
    configured,
    removable: false,
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    credential: { configured, writable: true, source: configured ? 'user' : 'none' },
  } as ProviderRow
}

function discoveryContext(discoverModels: ReturnType<typeof vi.fn>): Context {
  return {
    get: (name: string) => name === 'connection'
      ? { api: { llm: { discoverModels } } }
      : undefined,
  } as unknown as Context
}

function modelsState(rows: readonly ProviderRow[]): ModelsSettingsState {
  return {
    status: 'ready',
    error: null,
    credentialError: null,
    writable: true,
    rows,
    namespaces: new Map(),
  }
}

function clickButton(wrapper: VueWrapper, label: string): Promise<void> {
  const button = wrapper.findAll('button').find(candidate => candidate.text().includes(label))
  if (button === undefined) throw new Error(`button ${JSON.stringify(label)} not found in ${wrapper.html()}`)
  return button.trigger('click')
}

describe('ModelsPage', () => {
  it('writes an API key through the inline provider editor', async () => {
    const writeCredential = vi.fn().mockResolvedValue(undefined)
    const store = createSnapshotStore(modelsState([officialRow(true)]))
    const modelsSettings = {
      store,
      load: vi.fn(),
      writeCredential,
      removeProvider: vi.fn(),
    }
    const ctx = {
      modelsSettings,
      get: (name: string) => name === 'modelsSettings' ? modelsSettings : undefined,
    } as unknown as Context
    const wrapper = mount(ModelsPage, {
      attachTo: document.body,
      global: {
        stubs: vuetifyStubs,
        provide: { dshCtx: ctx },
      },
    })
    await flushPromises()
    await wrapper.get('button[aria-label="Edit"]').trigger('click')
    await wrapper.get('input[type="password"]').setValue('sk-test')
    await clickButton(wrapper, 'Apply')
    await flushPromises()
    expect(writeCredential).toHaveBeenCalledWith('DEEPSEEK_API_KEY', 'sk-test')
    wrapper.unmount()
  })

  it('throws when the Cordis context provide is missing', () => {
    expect(() => mount(ModelsPage, {
      global: { stubs: vuetifyStubs },
    })).toThrow(/dshCtx is missing/)
  })
})

describe('ModelListEditor', () => {
  it('shows four built-in actions and keeps endpoint candidates outside the model directory', async () => {
    const discoverModels = vi.fn(({ source }: { source: string }) => Promise.resolve({
      result: {
        ok: true,
        value: {
          models: source === 'builtin'
            ? [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }]
            : [{ id: 'endpoint-only', name: 'Endpoint only' }],
        },
      },
    }))
    const wrapper = mount(ModelListEditor, {
      props: {
        modelValue: [],
        usingDefaultModels: true,
        provider: 'deepseek-official',
        settingsNs: 'llm-deepseek',
        baseURL: 'https://models.example.test/v1',
        supportsBuiltinCatalog: true,
        supportsEndpointDiscovery: true,
      },
      global: { stubs: vuetifyStubs, provide: { dshCtx: discoveryContext(discoverModels) } },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Get endpoint models')
    expect(wrapper.text()).toContain('Restore default models')
    expect(wrapper.text()).toContain('Add model')
    expect(wrapper.text()).toContain('Add models in bulk')

    await clickButton(wrapper, 'Get endpoint models')
    await flushPromises()
    expect(discoverModels).toHaveBeenLastCalledWith(expect.objectContaining({
      source: 'endpoint',
      baseURL: 'https://models.example.test/v1',
    }))
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.text()).toContain('1 endpoint candidates are cached')
    wrapper.unmount()
  })

  it('omits the local restore action for a custom provider and bulk-adds without duplicate IDs', async () => {
    const discoverModels = vi.fn(({ source }: { source: string }) => Promise.resolve({
      result: {
        ok: true,
        value: {
          models: source === 'builtin'
            ? []
            : [{ id: 'custom-a' }, { id: 'custom-b' }],
        },
      },
    }))
    const wrapper = mount(ModelListEditor, {
      props: {
        modelValue: [{ id: 'custom-a' }],
        usingDefaultModels: false,
        provider: 'custom',
        settingsNs: 'llm-pi-ai',
        baseURL: 'https://models.example.test/v1',
        supportsBuiltinCatalog: false,
        supportsEndpointDiscovery: true,
      },
      global: { stubs: vuetifyStubs, provide: { dshCtx: discoveryContext(discoverModels) } },
    })
    await clickButton(wrapper, 'Get endpoint models')
    await flushPromises()
    expect(wrapper.text()).not.toContain('Restore default models')
    await clickButton(wrapper, 'Add endpoint list')
    expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual([{ id: 'custom-a' }, { id: 'custom-b' }])
    wrapper.unmount()
  })
})

describe('ProviderEditorCard', () => {
  it('unsets a user model override after restoring the built-in catalog', async () => {
    const mutate = vi.fn().mockResolvedValue({ result: { ok: true } })
    const discoverModels = vi.fn(() => Promise.resolve({
      result: { ok: true, value: { models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }] } },
    }))
    const view = {
      ns: 'llm-deepseek',
      value: { baseURL: 'https://api.deepseek.com', models: [{ id: 'legacy-model' }] },
      user: { baseURL: 'https://api.deepseek.com', models: [{ id: 'legacy-model' }] },
    }
    const initial = modelsState([{ ...officialRow(true), entry: {
      ...officialRow(true).entry,
      supportsBuiltinModelCatalog: true,
      supportsEndpointModelDiscovery: true,
    } }])
    initial.namespaces = new Map([['llm-deepseek', view as never]])
    const store = createSnapshotStore(initial)
    const modelsSettings = {
      store,
      load: vi.fn(),
      writeCredential: vi.fn(),
      removeProvider: vi.fn(),
    }
    const ctx = {
      modelsSettings,
      get: (name: string) => name === 'modelsSettings'
        ? modelsSettings
        : name === 'connection'
          ? { api: { settings: { mutate }, llm: { discoverModels } } }
          : undefined,
    } as unknown as Context
    const wrapper = mount(ProviderEditorCard, {
      props: { row: store.getSnapshot().rows[0] },
      global: { stubs: vuetifyStubs, provide: { dshCtx: ctx } },
    })
    await flushPromises()
    await clickButton(wrapper, 'Customized settings')
    await flushPromises()
    await clickButton(wrapper, 'Restore default models')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mutate).toHaveBeenCalledWith(expect.objectContaining({
      ns: 'llm-deepseek',
      ops: expect.arrayContaining([{ op: 'unset', path: ['models'] }]),
    }))
    wrapper.unmount()
  })

  it('discards the key draft when Cancel closes the editor', async () => {
    const writeCredential = vi.fn()
    const mutate = vi.fn()
    const store = createSnapshotStore(modelsState([officialRow(false)]))
    const modelsSettings = { store, load: vi.fn(), writeCredential, removeProvider: vi.fn() }
    const ctx = {
      modelsSettings,
      get: (name: string) => name === 'modelsSettings'
        ? modelsSettings
        : name === 'connection'
          ? { api: { settings: { mutate }, llm: { discoverModels: vi.fn() } } }
          : undefined,
    } as unknown as Context
    const wrapper = mount(ProviderEditorCard, {
      props: { row: store.getSnapshot().rows[0] },
      global: { stubs: vuetifyStubs, provide: { dshCtx: ctx } },
    })
    await wrapper.get('input[type="password"]').setValue('sk-discard')
    await clickButton(wrapper, 'Cancel')
    expect(writeCredential).not.toHaveBeenCalled()
    expect(mutate).not.toHaveBeenCalled()
    expect(wrapper.emitted('close')?.[0]).toEqual([false])
    wrapper.unmount()
  })
})

describe('PluginCard', () => {
  it('saves a dirty card through the injected controller face', async () => {
    const save = vi.fn()
    const edit = vi.fn()
    const store = createSnapshotStore({
      available: true,
      writable: true,
      dirty: true,
      invalid: false,
      saving: false,
      failed: false,
      timeoutMs: { text: '120000', overridden: true, invalid: false },
    })
    const face: CardActions & { hooks: { bashCard: typeof store } } = {
      hooks: { bashCard: store },
      edit,
      save,
      discard: vi.fn(),
      resetField: vi.fn(),
    }
    const wrapper = mount(PluginCard, {
      attachTo: document.body,
      props: {
        title: 'Shell',
        description: 'Limits every command the agent runs.',
        face,
        fields: [{ field: 'timeoutMs', label: 'Command timeout (ms)', hint: 'How long one command may run.' }],
      },
      global: { stubs: vuetifyStubs },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Shell')
    await clickButton(wrapper, 'Save')
    expect(save).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})

describe('AgentPresetsPage', () => {
  /** A roster row exactly as `agentPreset.list` reports it. */
  function preset(id: string, trust: 'system' | 'user', isDefault = false): Record<string, unknown> {
    return { id, trust, isDefault }
  }

  /** Click the button whose trimmed label is exactly `label`. */
  function clickExact(wrapper: VueWrapper, label: string): Promise<void> {
    const button = wrapper.findAll('button').find(candidate => candidate.text().trim() === label)
    if (button === undefined) throw new Error(`button ${JSON.stringify(label)} not found in ${wrapper.html()}`)
    return button.trigger('click')
  }

  function presetsContext(agentPresets: Record<string, unknown>, update = vi.fn()): Context {
    return {
      get: (name: string) => name === 'connection'
        ? { api: { agentPresets, settings: { update } } }
        : undefined,
    } as unknown as Context
  }

  /**
   * Mount options over one agent-preset wire face, filling every method the
   * page may reach so an unstubbed call surfaces as a failed expectation
   * rather than a TypeError inside the component.
   */
  function mountOptions(face: Record<string, unknown>): Record<string, unknown> {
    const agentPresets = { read: vi.fn(), copy: vi.fn(), openDocument: vi.fn(), remove: vi.fn(), ...face }
    return {
      attachTo: document.body,
      global: { stubs: vuetifyStubs, provide: { dshCtx: presetsContext(agentPresets) } },
    }
  }

  /** One `agentPreset.list` reply over the given rows. */
  function roster(
    presets: readonly Record<string, unknown>[],
    authorable = true,
    hasDocument = false,
  ): { result: { ok: true; value: Record<string, unknown> } } {
    return { result: { ok: true, value: { presets, authorable, hasDocument } } }
  }

  /**
   * Type the copy dialog's id and name fields, then submit. The fields are
   * addressed by their Vuetify `label`, which is what the dialog now renders
   * instead of a separate span.
   */
  async function submitCopy(wrapper: VueWrapper, id: string, name?: string): Promise<void> {
    await wrapper.get('button[aria-label="Duplicate"]').trigger('click')
    await wrapper.get('input[aria-label="Identifier"]').setValue(id)
    if (name !== undefined) await wrapper.get('input[aria-label="Name"]').setValue(name)
    await clickExact(wrapper, 'Create')
    await flushPromises()
  }

  it('copies a built-in preset and lands the user in the new preset files', async () => {
    // The roster gains the copy on re-read, which is how the page learns the
    // custom row exists — the copy reply carries only the id.
    const list = vi.fn()
      .mockResolvedValueOnce(roster([preset('standard', 'system', true)]))
      .mockResolvedValue(roster([preset('standard', 'system', true), preset('my-agent', 'user')]))
    const copy = vi.fn().mockResolvedValue({ result: { ok: true, value: { agentPreset: 'my-agent' } } })
    const path = '/home/u/.dsh/agent-presets/my-agent'
    const openDocument = vi.fn().mockResolvedValue({ result: { ok: true, value: { opened: false, path } } })
    const wrapper = mount(AgentPresetsPage, mountOptions({ list, copy, openDocument }))
    await flushPromises()
    expect(wrapper.text()).toContain('Standard mode')

    await submitCopy(wrapper, 'my-agent', 'My agent')

    expect(copy).toHaveBeenCalledWith({ from: 'standard', agentPreset: 'my-agent', name: 'My agent' })
    // No opener on this deployment, so the page reveals the directory instead.
    expect(openDocument).toHaveBeenCalledWith({ agentPreset: 'my-agent' })
    expect(wrapper.text()).toContain(path)
    wrapper.unmount()
  })

  it('omits the display name when the field is left blank', async () => {
    const list = vi.fn().mockResolvedValue(roster([preset('standard', 'system', true)], true, true))
    const copy = vi.fn().mockResolvedValue({ result: { ok: true, value: { agentPreset: 'bare' } } })
    const openDocument = vi.fn().mockResolvedValue({ result: { ok: true, value: { opened: true } } })
    const wrapper = mount(AgentPresetsPage, mountOptions({ list, copy, openDocument }))
    await flushPromises()
    await submitCopy(wrapper, 'bare')
    expect(copy).toHaveBeenCalledWith({ from: 'standard', agentPreset: 'bare' })
    wrapper.unmount()
  })

  it('refuses an id already on the roster and never calls the wire', async () => {
    const list = vi.fn().mockResolvedValue(roster([preset('standard', 'system', true)]))
    const copy = vi.fn()
    const wrapper = mount(AgentPresetsPage, mountOptions({ list, copy }))
    await flushPromises()
    await submitCopy(wrapper, 'standard')
    expect(copy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('disables duplication where the deployment has no writable preset root', async () => {
    const list = vi.fn().mockResolvedValue(roster([preset('standard', 'system', true)], false))
    const wrapper = mount(AgentPresetsPage, mountOptions({ list }))
    await flushPromises()
    expect(wrapper.get('button[aria-label="Duplicate"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('previews a custom preset composition through the read-only viewer', async () => {
    const list = vi.fn().mockResolvedValue(roster([preset('mine', 'user', true)], true, true))
    const read = vi.fn().mockResolvedValue({
      result: { ok: true, value: { agentPreset: 'mine', trust: 'user', name: 'Mine', content: 'plugins:\n  bash: {}' } },
    })
    const wrapper = mount(AgentPresetsPage, mountOptions({ list, read }))
    await flushPromises()
    // The custom row carries its own View button, not only the built-in rows.
    await wrapper.get('button[aria-label="View"]').trigger('click')
    await flushPromises()
    expect(read).toHaveBeenCalledWith({ agentPreset: 'mine' })
    expect(wrapper.text()).toContain('plugins:')
    wrapper.unmount()
  })

  it('uses the Electron bridge to reveal a custom preset file', async () => {
    const desktop = globalThis as typeof globalThis & {
      dshDesktop?: { isDesktop: true; revealAgentPreset?: (id: string) => Promise<void> }
    }
    const originalBridge = desktop.dshDesktop
    const revealAgentPreset = vi.fn().mockResolvedValue(undefined)
    desktop.dshDesktop = { isDesktop: true, revealAgentPreset }
    let wrapper: VueWrapper | undefined
    try {
      const list = vi.fn().mockResolvedValue(roster([preset('mine', 'user', true)], true, false))
      const openDocument = vi.fn()
      wrapper = mount(AgentPresetsPage, mountOptions({ list, openDocument }))
      await flushPromises()
      await wrapper.get('button[aria-label="Open folder"]').trigger('click')
      await flushPromises()

      expect(revealAgentPreset).toHaveBeenCalledWith('mine')
      expect(openDocument).not.toHaveBeenCalled()
      expect(wrapper.text()).toContain('Opened in the file manager')
    } finally {
      wrapper?.unmount()
      if (originalBridge === undefined) Reflect.deleteProperty(desktop, 'dshDesktop')
      else desktop.dshDesktop = originalBridge
    }
  })

  it('confirms a native open, since the file manager window can sit behind this one', async () => {
    const list = vi.fn().mockResolvedValue(roster([preset('mine', 'user', true)], true, true))
    const openDocument = vi.fn().mockResolvedValue({ result: { ok: true, value: { opened: true } } })
    const wrapper = mount(AgentPresetsPage, mountOptions({ list, openDocument }))
    await flushPromises()
    await wrapper.get('button[aria-label="Open folder"]').trigger('click')
    await flushPromises()
    expect(openDocument).toHaveBeenCalledWith({ agentPreset: 'mine' })
    expect(wrapper.text()).toContain('Opened in the file manager')
    wrapper.unmount()
  })
})

describe('SettingsLayout', () => {
  it('pushes the plugins route when the Plugins tab is selected', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/settings',
          component: SettingsLayout,
          children: [
            { path: 'models', component: { template: '<div>models-page</div>' } },
            { path: 'plugins', component: { template: '<div>plugins-page</div>' } },
          ],
        },
      ],
    })
    await router.push('/settings/models')
    await router.isReady()
    const wrapper = mount(SettingsLayout, {
      attachTo: document.body,
      global: { plugins: [router], stubs: vuetifyStubs },
    })
    await wrapper.get('[data-tab="plugins"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/settings/plugins')
    wrapper.unmount()
  })
})
