import { describe, expect, it, vi } from 'vitest'
import { revealUserAgentPreset } from '../src/main/reveal-agent-preset.ts'

describe('revealUserAgentPreset', () => {
  it('resolves a custom preset before revealing its composition file', async () => {
    const resolve = vi.fn().mockResolvedValue({
      id: 'mine',
      trust: 'user',
      path: 'C:\\Users\\user\\.dsh\\agent-presets\\mine\\agent.cordis.yml',
    })
    const reveal = vi.fn()

    await revealUserAgentPreset({ resolve }, 'mine', reveal)

    expect(resolve).toHaveBeenCalledWith('mine')
    expect(reveal).toHaveBeenCalledWith('C:\\Users\\user\\.dsh\\agent-presets\\mine\\agent.cordis.yml')
  })

  it('refuses a shipped preset after resolving its id', async () => {
    const resolve = vi.fn().mockResolvedValue({
      id: 'standard',
      trust: 'system',
      path: 'C:\\Program Files\\DSH\\agent-presets\\standard\\agent.cordis.yml',
    })
    const reveal = vi.fn()

    await expect(revealUserAgentPreset({ resolve }, 'standard', reveal))
      .rejects.toThrow('only custom agent presets can be revealed')

    expect(reveal).not.toHaveBeenCalled()
  })

  it('rejects a non-string IPC payload before resolving a preset', async () => {
    const resolve = vi.fn()

    await expect(revealUserAgentPreset({ resolve }, { agentPreset: 'mine' }, vi.fn()))
      .rejects.toThrow('agent preset id must be a string')

    expect(resolve).not.toHaveBeenCalled()
  })

  it('reports an unavailable Host preset service', async () => {
    await expect(revealUserAgentPreset(undefined, 'mine', vi.fn()))
      .rejects.toThrow('agent preset service is unavailable')
  })
})
