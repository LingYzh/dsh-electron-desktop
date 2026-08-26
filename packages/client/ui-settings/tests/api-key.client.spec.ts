/** API-key draft judgement used by both the React and Vue settings shells. */
import { describe, expect, it } from 'vitest'
import { apiKeyFailure } from '../src/client/api-key.ts'

describe('apiKeyFailure', () => {
  it('allows an empty field so a stored key can be kept', () => {
    expect(apiKeyFailure('')).toBeUndefined()
  })

  it('allows a printable ASCII key', () => {
    expect(apiKeyFailure('sk-test_123')).toBeUndefined()
  })

  it('rejects whitespace-only input as a blank key rather than keeping the stored one', () => {
    expect(apiKeyFailure('   ')).toBe('keyBlank')
  })

  it('rejects an environment-assignment paste and a quoted paste', () => {
    expect(apiKeyFailure('DEEPSEEK_API_KEY=sk-test')).toBe('keyIllegalCharacters')
    expect(apiKeyFailure('"sk-test"')).toBe('keyIllegalCharacters')
    expect(apiKeyFailure("'sk-test'")).toBe('keyIllegalCharacters')
    expect(apiKeyFailure('`sk-test`')).toBe('keyIllegalCharacters')
  })

  it('rejects a key with spaces or other non-printable characters', () => {
    expect(apiKeyFailure('sk test')).toBe('keyIllegalCharacters')
  })

  it('treats a single quote or an unmatched quote as ordinary characters', () => {
    expect(apiKeyFailure('"')).toBeUndefined()
    expect(apiKeyFailure('"a')).toBeUndefined()
  })
})
