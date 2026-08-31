import type { AgentPresets } from '@deepseek-ai/dsh-agent-presets'

/**
 * Reveal one user-authored Agent preset through the desktop file manager.
 *
 * The renderer supplies only the roster id. The desktop main process resolves
 * it before handing the composition file to Electron, so an IPC caller cannot
 * choose an arbitrary filesystem target.
 * @param agentPresets - Host preset service for resolving the requested id.
 * @param agentPreset - Untrusted IPC payload naming the requested preset.
 * @param reveal - Electron file-manager operation over the resolved composition file.
 * @returns after Electron receives the resolved user preset file.
 * @throws when the Host is unavailable, the payload is not an id, or the preset ships with the product.
 */
export async function revealUserAgentPreset(
  agentPresets: Pick<AgentPresets, 'resolve'> | undefined,
  agentPreset: unknown,
  reveal: (path: string) => void,
): Promise<void> {
  if (typeof agentPreset !== 'string') {
    throw new TypeError('agent preset id must be a string')
  }
  if (agentPresets === undefined) {
    throw new Error('agent preset service is unavailable')
  }
  const preset = await agentPresets.resolve(agentPreset)
  if (preset.trust !== 'user') {
    throw new Error('only custom agent presets can be revealed')
  }
  reveal(preset.path)
}
