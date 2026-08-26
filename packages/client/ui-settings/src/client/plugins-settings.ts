/**
 * Host-plane plugin settings controllers shared by the React and Vue shells.
 * Presentation packages consume this service through ctx; they do not
 * construct the cards themselves.
 */

import type { IApiClient } from '@deepseek-ai/dsh-api-remotes/client'
import { AGENT_LOOP_NS, AgentLoopCardController } from './agent-loop-card-controller.ts'
import { SHELL_NS, BashCardController } from './bash-card-controller.ts'
import { WEB_SEARCH_NS, WebSearchCardController } from './web-search-card-controller.ts'
import type { SettingsScopeBinder } from './settings-scope.ts'

/** The three shipped configurable-plugin cards. */
export interface PluginsSettings {
  /** Shell (bash) limits card. */
  readonly bash: BashCardController
  /** Agent-loop parallelism card. */
  readonly agentLoop: AgentLoopCardController
  /** DeepSeek web-search card. */
  readonly webSearch: WebSearchCardController
}

/**
 * Bind the three shipped plugin cards onto the shared settings scope.
 * @param settingsScope - settings domain binder.
 * @param api - wire face; credentials may be absent in unit benches.
 * @returns live card controllers.
 */
export function createPluginsSettings(
  settingsScope: SettingsScopeBinder,
  api: Pick<IApiClient, 'credentials'>,
): PluginsSettings {
  return {
    bash: new BashCardController(settingsScope.bind({ namespace: SHELL_NS })),
    agentLoop: new AgentLoopCardController(settingsScope.bind({ namespace: AGENT_LOOP_NS })),
    webSearch: new WebSearchCardController(settingsScope.bind({ namespace: WEB_SEARCH_NS }), api),
  }
}

export { AGENT_LOOP_NS, SHELL_NS, WEB_SEARCH_NS }
