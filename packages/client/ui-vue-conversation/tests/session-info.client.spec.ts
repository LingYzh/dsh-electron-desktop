// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  billedInputTokens, cacheHitPercent, contextOccupancy, contextSegments,
  formatDuration, formatTokens, formatTokensPerSecond,
} from '../src/session-info.ts'

describe('formatTokens', () => {
  it('renders raw counts, K and M tiers', () => {
    expect(formatTokens(517)).toBe('517')
    expect(formatTokens(12_233)).toBe('12.2K')
    expect(formatTokens(495_000)).toBe('495K')
    expect(formatTokens(1_200_000)).toBe('1.2M')
  })
})

describe('formatDuration', () => {
  it('renders seconds with one decimal under a minute, minutes from there on', () => {
    expect(formatDuration(45_200)).toBe('45.2s')
    expect(formatDuration(162_000)).toBe('2m42s')
    expect(formatDuration(1_200)).toBe('1.2s')
  })
})

describe('formatTokensPerSecond', () => {
  it('renders an integer at or above 10 tok/s and one decimal below', () => {
    expect(formatTokensPerSecond(107.3)).toBe('107')
    expect(formatTokensPerSecond(9.84)).toBe('9.8')
  })
})

describe('cacheHitPercent', () => {
  it('renders an integer percentage', () => {
    expect(cacheHitPercent({
      uncachedInputTokens: 60_000,
      cacheReadTokens: 180_000,
      cacheWriteTokens: 10_000,
      outputTokens: 0,
    })).toBe('72')
  })

  it('renders 100 on a full hit', () => {
    expect(cacheHitPercent({
      uncachedInputTokens: 0,
      cacheReadTokens: 100,
      cacheWriteTokens: 0,
      outputTokens: 5,
    })).toBe('100')
  })

  it('keeps a near-full hit below 100 at the first distinguishing decimal', () => {
    // 9996 / 10000 = 99.96%：整数舍入会谎报成 100
    expect(cacheHitPercent({
      uncachedInputTokens: 4,
      cacheReadTokens: 9_996,
      cacheWriteTokens: 0,
      outputTokens: 0,
    })).toBe('99.96')
  })

  it('returns null without billed input', () => {
    expect(cacheHitPercent({
      uncachedInputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      outputTokens: 7,
    })).toBeNull()
  })
})

describe('billedInputTokens', () => {
  it('sums the three disjoint prompt-side buckets', () => {
    expect(billedInputTokens({
      uncachedInputTokens: 1,
      cacheReadTokens: 2,
      cacheWriteTokens: 4,
      outputTokens: 8,
    })).toBe(7)
  })
})

describe('contextOccupancy', () => {
  it('prefers projectedTokens over the bare provider sample and clamps at 100', () => {
    expect(contextOccupancy({ pressureTokens: 90, projectedTokens: 1_500, contextWindow: 1_000 }))
      .toEqual({ percent: 100, usedTokens: 1_500, contextWindow: 1_000 })
    expect(contextOccupancy({ pressureTokens: 250, contextWindow: 1_000 }))
      .toEqual({ percent: 25, usedTokens: 250, contextWindow: 1_000 })
  })

  it('returns null until both usage and capacity are known', () => {
    expect(contextOccupancy(undefined)).toBeNull()
    expect(contextOccupancy({ pressureTokens: 250 })).toBeNull()
    expect(contextOccupancy({ contextWindow: 1_000 })).toBeNull()
  })
})

describe('contextSegments', () => {
  it('splits the window into messages/tools/system/other/free, absorbing the estimation gap into other', () => {
    const segments = contextSegments(
      { percent: 50, usedTokens: 1_000, contextWindow: 2_000 },
      { systemTokens: 100, toolsTokens: 200, messageTokens: 500 },
    )
    expect(segments.map(segment => [segment.key, segment.tokens])).toEqual([
      ['messages', 500],
      ['tools', 200],
      ['system', 100],
      ['other', 200],
      ['free', 1_000],
    ])
    expect(segments[0]?.percentOfWindow).toBe(25)
    expect(segments[4]?.percentOfWindow).toBe(50)
  })

  it('shrinks the estimated categories proportionally when they overshoot the measured usage', () => {
    const segments = contextSegments(
      { percent: 25, usedTokens: 500, contextWindow: 2_000 },
      { systemTokens: 200, toolsTokens: 200, messageTokens: 600 },
    )
    expect(segments.map(segment => [segment.key, segment.tokens])).toEqual([
      ['messages', 300],
      ['tools', 100],
      ['system', 100],
      ['other', 0],
      ['free', 1_500],
    ])
  })

  it('falls back to other/free when no heuristic breakdown is served', () => {
    const segments = contextSegments(
      { percent: 25, usedTokens: 500, contextWindow: 2_000 },
      undefined,
    )
    expect(segments.map(segment => [segment.key, segment.tokens])).toEqual([
      ['other', 500],
      ['free', 1_500],
    ])
  })
})
