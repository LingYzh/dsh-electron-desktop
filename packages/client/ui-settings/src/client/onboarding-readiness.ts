/* jscpd:ignore-start */
/**
 * First-run Models onboarding projection. Kept off the snapshot store module
 * so the Vue settings page can import it without pulling `createSnapshotStore`.
 */

/** One joined provider row as the onboarding projection reads it. */
export interface OnboardingProviderRow {
  readonly entry: {
    readonly provider: string
    readonly settingsNs: string
    readonly settingsPath: readonly string[]
    readonly active: boolean
  }
  readonly apiKeyEnv: string | undefined
  readonly credential: { readonly configured: boolean; readonly writable: boolean } | undefined
}

/** Models join snapshot as the onboarding projection reads it. */
export interface OnboardingModelsState {
  readonly status: 'idle' | 'loading' | 'ready' | 'error'
  readonly credentialError: string | null
  readonly writable: boolean
  readonly rows: readonly OnboardingProviderRow[]
}

/**
 * Whether a joined row can serve model requests as it stands: the route is
 * registered with the adapter registry, and whatever credential its resolved
 * profile names is stored. A profile naming no reference authenticates through
 * the provider's own path, as does a live route with no settings address.
 * @param row - one joined provider row.
 * @returns whether the user already has this provider to talk to.
 */
export function providerUsable(row: OnboardingProviderRow): boolean {
  if (!row.entry.active) return false
  if (row.apiKeyEnv === undefined) return true
  return row.credential?.configured === true
}

/** First-run onboarding readiness derived only from the shared Models join. */
export type OnboardingReadiness =
  | { kind: 'loading' }
  | { kind: 'adapter-absent' }
  | { kind: 'provider-ready' }
  | { kind: 'credential-missing' }
  | {
    kind: 'unavailable'
    reason:
      | 'load-failed'
      | 'provider-inactive'
      | 'credentials-unavailable'
      | 'settings-read-only'
      | 'credential-read-only'
  }

/**
 * Project first-run readiness from the provider/settings/credential join used
 * by the Models page. ANY usable provider ends it; only when none exists does
 * the official DeepSeek route decide whether prompting can help.
 * @param state - current shared Models join snapshot.
 * @returns the onboarding state without reading a parallel fact source.
 */
export function onboardingReadiness(state: OnboardingModelsState): OnboardingReadiness {
  if ((state.status === 'idle' || state.status === 'loading') && state.rows.length === 0) {
    return { kind: 'loading' }
  }
  if (state.status === 'error') {
    return {
      kind: 'unavailable',
      reason: 'load-failed',
    }
  }
  if (state.rows.some(providerUsable)) return { kind: 'provider-ready' }
  const row = state.rows.find(candidate =>
    candidate.entry.provider === 'deepseek-official'
    && candidate.entry.settingsNs === 'llm-deepseek'
    && candidate.entry.settingsPath.length === 0)
  if (row === undefined) return { kind: 'adapter-absent' }
  if (!row.entry.active) {
    return {
      kind: 'unavailable',
      reason: 'provider-inactive',
    }
  }
  if (state.credentialError !== null || row.credential === undefined) {
    return {
      kind: 'unavailable',
      reason: 'credentials-unavailable',
    }
  }
  if (!state.writable) {
    return {
      kind: 'unavailable',
      reason: 'settings-read-only',
    }
  }
  if (!row.credential.writable) {
    return {
      kind: 'unavailable',
      reason: 'credential-read-only',
    }
  }
  return { kind: 'credential-missing' }
}
/* jscpd:ignore-end */
