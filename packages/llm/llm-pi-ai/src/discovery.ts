/**
 * Model-source discovery for the pi-ai configuration surface.
 *
 * The installed catalog answers `builtin` requests without a network call;
 * endpoint requests intentionally bypass that catalog so an edited endpoint
 * can report its own current model list.
 * @module dsh-llm-pi-ai/discovery
 */

import { discoverOpenAiModels, LlmError } from '@deepseek-ai/dsh-llm'
import type { LlmDiscoveredModel, LlmModelDiscoveryRequest } from '@deepseek-ai/dsh-llm'
import { catalogModels } from './catalog.ts'

/** Protocols whose endpoint model listing has the OpenAI `GET /models` shape. */
const LISTABLE_PROTOCOLS: ReadonlySet<string> = new Set([
  'openai-completions',
  'openai-responses',
])

/** Return one installed provider's catalog for the local source. */
export function discoverBuiltinModels(request: LlmModelDiscoveryRequest): Promise<readonly LlmDiscoveredModel[]> {
  const provider = request.provider
  if (provider === undefined) {
    return Promise.reject(new LlmError(
      'builtin model discovery needs a provider',
      'INVALID_DISCOVERY',
    ))
  }
  const installed = catalogModels(provider)
  if (installed.size === 0) {
    return Promise.reject(new LlmError(
      `pi-ai ships no local model catalog for provider "${request.provider}"`,
      'DISCOVERY_UNSUPPORTED',
    ))
  }
  return Promise.resolve([...installed.values()].map(model => ({
    id: model.id,
    name: model.name,
    contextWindow: model.contextWindow,
    maxTokens: model.maxTokens,
  })))
}

/**
 * Read an edited endpoint rather than its installed provider catalog.
 * @param request - endpoint draft with an explicit discovery source.
 * @param storedApiKey - route credential used only when the draft has none.
 * @returns endpoint models in advertised order.
 */
export async function discoverEndpointModels(
  request: LlmModelDiscoveryRequest,
  storedApiKey?: () => Promise<string | undefined>,
): Promise<readonly LlmDiscoveredModel[]> {
  const api = request.api ?? 'openai-completions'
  if (!LISTABLE_PROTOCOLS.has(api)) {
    throw new LlmError(
      `pi-ai protocol "${api}" has no model listing this build can read; enter this provider's models by hand`,
      'DISCOVERY_UNSUPPORTED',
    )
  }
  return await discoverOpenAiModels(request, storedApiKey)
}
