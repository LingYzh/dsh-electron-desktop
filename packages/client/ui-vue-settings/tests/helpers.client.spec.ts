// @vitest-environment jsdom
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
import { interpolate } from '../src/copy.ts'
import { isZh, translateModels, translatePlugins } from '../src/i18n.ts'
import { credentialRefOf, deriveKeyRef } from '../src/provider-key.ts'
import { useSnapshot } from '../src/use-snapshot.ts'

describe('interpolate', () => {
  it('replaces named tokens and leaves unknown tokens intact', () => {
    expect(interpolate('Delete {provider}?', { provider: 'OpenAI' })).toBe('Delete OpenAI?')
    expect(interpolate('kept {missing}', {})).toBe('kept {missing}')
  })
})

describe('i18n', () => {
  it('selects Chinese copy for zh* tags and English otherwise', () => {
    expect(translateModels('nav', 'zh-CN')).toBe('模型')
    expect(translateModels('nav', 'en')).toBe('Models')
    expect(translatePlugins('save', 'zh-TW')).toBe('保存')
    expect(translatePlugins('save', 'en-US')).toBe('Save')
    expect(isZh('ZH')).toBe(true)
    expect(isZh('fr')).toBe(false)
  })
})

describe('credentialRefOf', () => {
  it('prefers the row-named ref and otherwise derives the conventional name', () => {
    expect(deriveKeyRef('minimax-cn')).toBe('MINIMAX_CN_API_KEY')
    const named = {
      entry: { provider: 'openai' },
      apiKeyEnv: 'OPENAI_API_KEY',
    }
    const derived = {
      entry: { provider: 'anthropic' },
    }
    const empty = {
      entry: { provider: 'ghost' },
      apiKeyEnv: '',
    }
    expect(credentialRefOf(named)).toBe('OPENAI_API_KEY')
    expect(credentialRefOf(derived)).toBe('ANTHROPIC_API_KEY')
    expect(credentialRefOf(empty)).toBe('GHOST_API_KEY')
  })
})

describe('useSnapshot', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('keeps a Vue ref aligned with snapshot-store notifications', async () => {
    const store = createSnapshotStore({ n: 1 })
    const Comp = defineComponent({
      setup() {
        const snap = useSnapshot(store)
        return () => h('span', String(snap.value.n))
      },
    })
    const wrapper = mount(Comp)
    expect(wrapper.text()).toBe('1')
    store.update((draft) => { draft.n = 2 })
    await flushPromises()
    expect(wrapper.text()).toBe('2')
    wrapper.unmount()
  })
})
