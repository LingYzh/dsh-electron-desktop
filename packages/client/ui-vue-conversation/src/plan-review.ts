import type {
  ChatConversationViewNode, ConversationSnapshot, PendingInteraction, ToolCallBlock,
} from '@deepseek-ai/dsh-client-runtime/client'

const EXIT_PLAN_MODE = 'exit_plan_mode'

/** A plan document available for persistent display in the conversation UI. */
export interface PlanDocument {
  /** Stable revision identity used to remember a user-dismissed plan. */
  readonly id: string
  /** Complete Markdown submitted by the plan-mode exit tool. */
  readonly markdown: string
}

/** A pending plan review with the response labels chosen by the host. */
export interface PlanReview extends PlanDocument {
  readonly wait: Extract<PendingInteraction, { kind: 'question' }>
  readonly question: string
  readonly questionId: string
  readonly approveLabel: string
  readonly declineLabel?: string
}

/**
 * Recognize the one-question plan review emitted by plan mode.
 * @param pending - Current interaction blocking the composer.
 * @returns a review model when the interaction is a valid plan review.
 */
export function planReviewOf(pending: PendingInteraction | undefined): PlanReview | undefined {
  if (pending?.kind !== 'question' || pending.payload.questions.length !== 1) return undefined
  const question = pending.payload.questions[0]
  const markdown = question?.detail
  const intent = question?.intent
  if (question === undefined || intent?.kind !== 'plan-review' || markdown === undefined || markdown.trim() === '') {
    return undefined
  }
  if (question.multiSelect === true) return undefined
  const options = question.options ?? []
  if (options.length > 2) return undefined
  const approveOption = options.find(option => option.label === intent.approve)
  if (approveOption === undefined) return undefined
  const declineOption = options.find(option => option.label !== approveOption.label)
  return {
    id: `pending:${pending.key}`,
    markdown,
    wait: pending,
    question: question.question,
    questionId: question.id,
    approveLabel: approveOption.label,
    ...(declineOption === undefined ? {} : { declineLabel: declineOption.label }),
  }
}

/**
 * Read the newest durable plan from the Chat tool-call projection.
 * @param conversation - Current immutable session projection.
 * @returns the most recently submitted plan, when its tool row is available.
 */
export function latestPlanOf(conversation: ConversationSnapshot): PlanDocument | undefined {
  for (const key of [...conversation.chat.order].reverse()) {
    const node = conversation.chat.nodes.get(key)
    const plan = planOfNode(node)
    if (plan !== undefined) return plan
  }
  return undefined
}

function planOfNode(node: ChatConversationViewNode | undefined): PlanDocument | undefined {
  if (node === undefined || node.kind !== 'tool-call') return undefined
  const root = (node.data as { root?: unknown }).root
  if (!isToolCallBlock(root)) return undefined
  const call = callOf(root)
  if (call === undefined || call.name !== EXIT_PLAN_MODE) return undefined
  const args = parseArguments(call.argsRaw)
  return typeof args?.plan === 'string' && args.plan.trim() !== ''
    ? { id: call.callId, markdown: args.plan }
    : undefined
}

function callOf(block: ToolCallBlock): { callId: string; name: string; argsRaw: string } | undefined {
  if ('kind' in block) {
    return block.call === null
      ? undefined
      : { callId: block.callId, name: block.call.name, argsRaw: block.call.argsRaw }
  }
  return { callId: block.callId, name: block.name, argsRaw: block.argsRaw }
}

function isToolCallBlock(value: unknown): value is ToolCallBlock {
  if (!isRecord(value) || typeof value.callId !== 'string') return false
  if ('kind' in value) {
    if (value.kind !== 'tool-result') return false
    return value.call === null || (isRecord(value.call)
            && typeof value.call.name === 'string'
            && typeof value.call.argsRaw === 'string')
  }
  return typeof value.name === 'string' && typeof value.argsRaw === 'string'
}

function parseArguments(raw: string): { plan?: unknown } | undefined {
  try {
    const value: unknown = JSON.parse(raw)
    return typeof value === 'object' && value !== null ? value : undefined
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
