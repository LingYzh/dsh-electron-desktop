/**
 * Browser language probe for first-page Vue copy. The locale plugin is not
 * loaded in this shell because it registers a React settings row.
 * @returns whether the browser prefers Simplified Chinese.
 */
export function isZh(): boolean {
  const language = globalThis.navigator?.language ?? 'en'
  return language.toLowerCase().startsWith('zh')
}
