import { describe, expect, it } from 'vitest'
import { filterVueClientPlugins, VUE_CLIENT_ALLOWLIST } from '../src/allowlist.ts'
import { getStaticModules } from '../src/seed.ts'
import { PLATFORM_MODULES } from '../src/platform.ts'

describe('filterVueClientPlugins', () => {
  it('keeps allowlisted ids in Host order and drops React slot plugins', () => {
    expect(filterVueClientPlugins([
      '@deepseek-ai/dsh-client-ui-layout',
      '@deepseek-ai/dsh-client-modules',
      '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-ui-renderer',
      '@deepseek-ai/dsh-client-ui-settings',
    ])).toEqual([
      '@deepseek-ai/dsh-client-modules',
      '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-ui-settings',
    ])
  })

  it('returns an empty list when the graph has no Vue-safe rows', () => {
    expect(filterVueClientPlugins(['@deepseek-ai/dsh-client-ui-layout'])).toEqual([])
  })

  it('names the first-page allowlist in graph-safe order', () => {
    expect(VUE_CLIENT_ALLOWLIST).toEqual([
      '@deepseek-ai/dsh-client-modules',
      '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-typert-registry',
      '@deepseek-ai/dsh-api-gateway',
      '@deepseek-ai/dsh-api-remotes',
      '@deepseek-ai/dsh-client-runtime',
      '@deepseek-ai/dsh-client-conversation',
      '@deepseek-ai/dsh-client-ui-settings',
    ])
  })
})

describe('getStaticModules', () => {
  it('seeds Cordis and ui-slots only', () => {
    const table = getStaticModules()
    expect(Object.keys(table)).toEqual([...PLATFORM_MODULES])
    expect(table).not.toHaveProperty('react')
    expect(table).not.toHaveProperty('@deepseek-ai/dsh-client-ui-renderer')
  })
})
