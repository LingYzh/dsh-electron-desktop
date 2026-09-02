export const PLAN_PANEL_STORAGE_KEY = 'dsh:plan_panel'
export const DEFAULT_PLAN_PANEL_WIDTH = 360

const MIN_PLAN_PANEL_WIDTH = 280
const MIN_CONVERSATION_WORKSPACE_RATIO = 0.35
const MAX_CONVERSATION_WORKSPACE_MINIMUM = 450
const NARROW_CONVERSATION_WORKSPACE_MINIMUM = 200
const NARROW_PANEL_MIN_WIDTH = 200

interface StoredPlanPanelState {
  readonly width?: unknown
  readonly dismissedBySession?: unknown
}

/** User-controlled presentation preferences for the plan side panel. */
export interface PlanPanelState {
  readonly width: number
  readonly dismissedBySession: Readonly<Record<string, string>>
}

/**
 * Read saved panel preferences without retaining plan content in browser storage.
 * @param storage - Browser storage used by the renderer, when it is available.
 * @returns validated preferences or the default presentation state.
 */
export function readPlanPanelState(storage = browserStorage()): PlanPanelState {
  if (storage === undefined) return defaultPlanPanelState()
  try {
    const raw = storage.getItem(PLAN_PANEL_STORAGE_KEY)
    if (raw === null) return defaultPlanPanelState()
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return defaultPlanPanelState()
    const state = parsed as StoredPlanPanelState
    return {
      width: validWidth(state.width) ? state.width : DEFAULT_PLAN_PANEL_WIDTH,
      dismissedBySession: dismissedPlansOf(state.dismissedBySession),
    }
  } catch {
    return defaultPlanPanelState()
  }
}

/**
 * Persist presentation-only state for the plan panel.
 * @param state - Validated UI preference state to store.
 * @param storage - Browser storage used by the renderer, when it is available.
 */
export function writePlanPanelState(state: PlanPanelState, storage = browserStorage()): void {
  if (storage === undefined) return
  try {
    storage.setItem(PLAN_PANEL_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // UI preferences are optional; quota or privacy failures must not affect a conversation.
  }
}

/**
 * Determine whether the given plan revision should currently be visible.
 * @param state - Saved presentation preferences.
 * @param sessionId - Current conversation id.
 * @param planId - Durable tool-call id for the current plan revision.
 * @returns whether the panel should be shown.
 */
export function isPlanPanelOpen(state: PlanPanelState, sessionId: string, planId: string): boolean {
  return state.dismissedBySession[sessionId] !== planId
}

/**
 * Mark one plan revision as dismissed without affecting other conversations.
 * @param state - Current presentation preferences.
 * @param sessionId - Conversation whose plan was closed.
 * @param planId - Durable revision identity to hide.
 * @returns updated immutable preference state.
 */
export function dismissPlan(state: PlanPanelState, sessionId: string, planId: string): PlanPanelState {
  return {
    ...state,
    dismissedBySession: { ...state.dismissedBySession, [sessionId]: planId },
  }
}

/**
 * Clear the dismissal for one conversation so its current plan is shown again.
 * @param state - Current presentation preferences.
 * @param sessionId - Conversation whose plan was reopened.
 * @returns updated immutable preference state.
 */
export function reopenPlan(state: PlanPanelState, sessionId: string): PlanPanelState {
  if (state.dismissedBySession[sessionId] === undefined) return state
  const dismissedBySession = Object.fromEntries(
    Object.entries(state.dismissedBySession).filter(([key]) => key !== sessionId),
  )
  return { ...state, dismissedBySession }
}

/**
 * Constrain the visible panel width while keeping a usable conversation column.
 * @param width - Preferred width chosen by the user.
 * @param workspaceWidth - Available width of the conversation and plan columns.
 * @returns visible width valid for the current window.
 */
export function clampPlanPanelWidth(width: number, workspaceWidth: number): number {
  const maximum = Math.max(
    NARROW_PANEL_MIN_WIDTH,
    workspaceWidth - minimumConversationWorkspaceWidth(workspaceWidth),
  )
  const minimum = Math.min(MIN_PLAN_PANEL_WIDTH, maximum)
  return Math.round(Math.min(Math.max(width, minimum), maximum))
}

/**
 * Resolve a pointer drag into a valid panel width. Moving left expands the
 * right-hand panel, while moving right gives space back to the conversation.
 * @param startWidth - Panel width at pointer-down.
 * @param startClientX - Horizontal pointer position at pointer-down.
 * @param currentClientX - Latest horizontal pointer position.
 * @param workspaceWidth - Available width of the two-column workspace.
 * @returns the constrained width after the drag delta.
 */
export function resizePlanPanelWidth(
  startWidth: number,
  startClientX: number,
  currentClientX: number,
  workspaceWidth: number,
): number {
  return clampPlanPanelWidth(startWidth + startClientX - currentClientX, workspaceWidth)
}

function defaultPlanPanelState(): PlanPanelState {
  return { width: DEFAULT_PLAN_PANEL_WIDTH, dismissedBySession: {} }
}

function minimumConversationWorkspaceWidth(workspaceWidth: number): number {
  return Math.min(
    MAX_CONVERSATION_WORKSPACE_MINIMUM,
    Math.max(
      NARROW_CONVERSATION_WORKSPACE_MINIMUM,
      Math.round(workspaceWidth * MIN_CONVERSATION_WORKSPACE_RATIO),
    ),
  )
}

function browserStorage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage
}

function validWidth(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function dismissedPlansOf(value: unknown): Readonly<Record<string, string>> {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] =>
    typeof entry[1] === 'string' && entry[1] !== ''))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
