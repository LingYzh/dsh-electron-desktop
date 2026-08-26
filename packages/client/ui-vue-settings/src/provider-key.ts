/**
 * Conventional credential reference for a provider route.
 * @param provider - provider route id.
 * @returns the derived reference name.
 */
export function deriveKeyRef(provider: string): string {
  return `${provider.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_API_KEY`
}

/** The row fields the Vue Models page needs to address a credential. */
export interface ProviderKeyRow {
  readonly apiKeyEnv?: string
  readonly entry: { readonly provider: string }
}

/**
 * Credential reference this page may write or delete for a row.
 * @param row - joined provider row.
 * @returns the row's named ref, or the conventional page-managed ref.
 */
export function credentialRefOf(row: ProviderKeyRow): string | undefined {
  if (row.apiKeyEnv !== undefined && row.apiKeyEnv.length > 0) return row.apiKeyEnv
  return deriveKeyRef(row.entry.provider)
}
