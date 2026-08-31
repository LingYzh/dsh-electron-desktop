/** DeepSeek model-source discovery for the configuration surface. */

import { discoverOpenAiModels } from '@deepseek-ai/dsh-llm'
import type { LlmDiscoveredModel, LlmModelDiscoveryRequest } from '@deepseek-ai/dsh-llm'
import type { DeepSeekCatalogModel } from './adapter.ts'

/** Project DeepSeek's shipped catalog into the provider-neutral discovery view. */
export function discoverBuiltinModels(
  models: readonly DeepSeekCatalogModel[],
): Promise<readonly LlmDiscoveredModel[]> {
  return Promise.resolve(models.map(model => ({
    id: model.id,
    ...model.name === undefined ? {} : { name: model.name },
    ...model.contextWindow === undefined ? {} : { contextWindow: model.contextWindow },
    ...model.maxTokens === undefined ? {} : { maxTokens: model.maxTokens },
  })))
}

/** Interrogate one DeepSeek-compatible endpoint for its advertised model list. */
export async function discoverEndpointModels(
  request: LlmModelDiscoveryRequest,
  storedApiKey: () => Promise<string | undefined>,
): Promise<readonly LlmDiscoveredModel[]> {
  return await discoverOpenAiModels(request, storedApiKey)
}
