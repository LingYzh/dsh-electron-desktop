/** Framework-neutral browser conversation projections. */
import type { Context } from '@deepseek-ai/cordis'
import { registerConversationNodes } from './conversation-nodes/register.ts'

export type {} from './conversation-nodes/assistant.ts'
export type {} from './conversation-nodes/command.ts'
export type {} from './conversation-nodes/compaction.ts'
export type {} from './conversation-nodes/fallback.ts'
export type {} from './conversation-nodes/message.ts'
export type {} from './conversation-nodes/retry.ts'
export type {} from './conversation-nodes/tool.ts'
export type {} from './conversation-nodes/turn-error.ts'
export type {} from './conversation-nodes/turn-max-tokens.ts'
export type {} from './conversation-nodes/turn-tail.ts'

/** Services required by the conversation projection plugin. */
export const inject = ['conversationEvents', 'conversationViews']

/** Register framework-neutral conversation projections. */
export function apply(ctx: Context): void {
  registerConversationNodes(ctx)
}

export { registerConversationNodes }
export { ConversationController } from './controller.ts'
export type {
  ConversationInputSnapshot, ConversationSubmitResult, DraftImage,
} from './controller.ts'
export { assistantStepReading, deriveTurnMetrics } from './chat/turn-metrics.ts'
export type {
  AssistantChatData, ChatNode, ChatNodeDataMap, ChatNodeKind, FinalAssistantChatData,
  ManualCompactionChatData, RetryChatData, ToolChatData, TurnTailChatData,
} from './contract/chat-nodes.ts'
