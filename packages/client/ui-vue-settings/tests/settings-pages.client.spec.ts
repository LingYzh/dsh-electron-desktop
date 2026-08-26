// @vitest-environment jsdom
import type { Context } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
import type { CardActions } from '@deepseek-ai/dsh-client-ui-settings/src/client/card-form.ts'
import type { ModelsSettingsState, ProviderRow } from '@deepseek-ai/dsh-client-ui-settings/src/client/models-store.ts'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ModelsPage from '../src/ModelsPage.vue'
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
  VCardSubtitle: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VChip: { template: '<span><slot /></span>' },
  VDialog: { template: '<div><slot /></div>' },
  VList: { template: '<div><slot /></div>' },
  VListItem: { template: '<div><slot /><slot name="append" /></div>' },
  VTabs: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div><slot /><button type="button" data-tab="plugins" @click="$emit(\'update:modelValue\', \'plugins\')">Plugins</button></div>',
  },
  VTab: { template: '<span><slot /></span>' },
  VContainer: { template: '<div><slot /></div>' },
  VDivider: { template: '<hr />' },
  VSpacer: { template: '<span />' },
  VTextField: {
    props: ['modelValue', 'type'],
    emits: ['update:modelValue'],
    template:
      '<input :type="type || \'text\'" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
}

function officialRow(configured: boolean): ProviderRow {
  return {
    entry: {
      provider: 'deepseek-official',
      displayName: 'DeepSeek',
      settingsNs: 'llm-deepseek',
      settingsPath: [],
      active: true,
    },
    configured,
    removable: false,
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    credential: { configured, writable: true, source: configured ? 'user' : 'none' },
  } as ProviderRow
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
  it('writes the onboarding API key through modelsSettings.writeCredential', async () => {
    const writeCredential = vi.fn().mockResolvedValue(undefined)
    const store = createSnapshotStore(modelsState([officialRow(false)]))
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
    expect(wrapper.text()).toContain('Add an API key to get started')
    await wrapper.get('input[type="password"]').setValue('sk-test')
    await clickButton(wrapper, 'Save and continue')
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
