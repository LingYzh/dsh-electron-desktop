// 会话信息面板的纯计算：格式化与上下文分段。
// 移植自原型 packages/client/ui-conversation 的 StatsLine.tsx / message-chrome.ts，
// 行为保持一致（同一组数字在两端渲染出同一组文案）。

import type { ContextBreakdownProjection, ContextPressureProjection, TokenUsageProjection } from '@deepseek-ai/dsh-token-meter/client'

/**
 * Compact token count: 517 / 12.2K / 517K / 1.2M (one decimal under three digits).
 * @param n - token count.
 * @returns display string.
 */
export function formatTokens(n: number): string {
  const scaled = (v: number): string =>
    v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10)
  if (n < 1_000) return String(n)
  if (n < 1_000_000) return `${scaled(n / 1_000)}K`
  return `${scaled(n / 1_000_000)}M`
}

/**
 * Compact duration: 45.2s under a minute, 2m42s from there on.
 * @param ms - duration in milliseconds.
 * @returns display string.
 */
export function formatDuration(ms: number): string {
  const s = ms / 1_000
  if (s < 60) return `${Math.round(s * 10) / 10}s`
  const whole = Math.round(s)
  return `${Math.floor(whole / 60)}m${whole % 60}s`
}

/**
 * Decode throughput display: an integer at or above 10 tok/s, one decimal below.
 * @param tps - tokens per second.
 * @returns display string.
 */
export function formatTokensPerSecond(tps: number): string {
  const clamped = Math.max(0, tps)
  return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10)
}

/**
 * Sum the three disjoint prompt-side billing buckets.
 * @param usage - the session's token-usage projection value.
 * @returns billed input tokens.
 */
export function billedInputTokens(usage: TokenUsageProjection): number {
  return usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
}

/** Round a cache-read ratio to an integer percentage, with positive ties rounded up. */
function roundedIntegerPercent(cacheReadTokens: number, denominator: number): number {
  const denominatorQuotient = Math.floor(denominator / 200)
  const denominatorRemainder = denominator % 200
  let lower = 0
  let upper = 100
  while (lower < upper) {
    const candidate = Math.floor((lower + upper + 1) / 2)
    const factor = candidate * 2 - 1
    const threshold = factor * denominatorQuotient
            + Math.ceil(factor * denominatorRemainder / 200)
    if (cacheReadTokens >= threshold) {
      lower = candidate
    } else {
      upper = candidate - 1
    }
  }
  return lower
}

/**
 * Display-ready cache-hit share of prompt-side input over the whole durable log.
 * @param usage - the session's token-usage projection value.
 * @returns integer text when integer rounding stays below 100, otherwise the
 * minimum decimal precision that still rounds below 100; a full hit returns
 * 100, and no billed input returns null.
 */
export function cacheHitPercent(usage: TokenUsageProjection): string | null {
  const denominator = billedInputTokens(usage)
  if (denominator === 0) return null
  const missedInputTokens = usage.uncachedInputTokens + usage.cacheWriteTokens
  if (missedInputTokens === 0) return '100'

  const integerPercent = roundedIntegerPercent(usage.cacheReadTokens, denominator)
  if (integerPercent < 100) return String(integerPercent)

  // At the first distinguishing precision, the rounded result is 100 minus
  // one to five units in the final decimal place. Scale only while the next
  // multiplication remains at or below the denominator, then derive that
  // final digit through exact small-factor comparisons.
  let decimalPlaces = 1
  let scaledDoubleGap = missedInputTokens * 200
  const denominatorTens = Math.floor(denominator / 10)
  while (scaledDoubleGap <= denominatorTens) {
    scaledDoubleGap *= 10
    decimalPlaces += 1
  }
  const denominatorOnes = denominator % 10
  let roundedLoss = 5
  for (let loss = 1; loss < 5; loss += 1) {
    const factor = loss * 2 + 1
    const threshold = factor * denominatorTens + Math.floor(factor * denominatorOnes / 10)
    if (scaledDoubleGap <= threshold) {
      roundedLoss = loss
      break
    }
  }
  return `99.${'9'.repeat(decimalPlaces - 1)}${10 - roundedLoss}`
}

export interface ContextOccupancy {
  percent: number
  usedTokens: number
  contextWindow: number
}

/**
 * Approximate context occupancy. The numerator is `projectedTokens` — the
 * provider sample carried forward over the surface's movement since — so
 * compaction shows immediately; it falls back to the bare sample only for a
 * log whose projection predates that field. A reference figure, not an exact
 * measurement of one request (see the token-meter README).
 * @param pressure - the session's context-pressure projection value.
 * @returns occupancy with its numerator and denominator, or null until both values are known.
 */
export function contextOccupancy(
  pressure: ContextPressureProjection | undefined,
): ContextOccupancy | null {
  const usedTokens = pressure?.projectedTokens ?? pressure?.pressureTokens
  if (usedTokens === undefined || pressure?.contextWindow === undefined) return null
  return {
    percent: Math.min(100, Math.round(usedTokens / pressure.contextWindow * 100)),
    usedTokens,
    contextWindow: pressure.contextWindow,
  }
}

/** 堆叠条一段：key 即图例行身份，percentOfWindow 同时是条宽与图例百分比。 */
export interface ContextSegment {
  key: 'messages' | 'tools' | 'system' | 'other' | 'free'
  tokens: number
  percentOfWindow: number
}

/**
 * Split the whole context window into 消息/工具 Schema/系统提示/其他/空闲 segments.
 *
 * The three estimated categories come from the heuristic `contextBreakdown`
 * (it deliberately underprices CJK and JSON schemas), so they are anchored to
 * the provider-reported occupancy by construction: `other` absorbs the
 * estimation gap, and a heuristic overshoot shrinks the three categories
 * proportionally instead of overflowing the bar.
 * @param occupancy - provider-anchored occupancy (null-safe: no window → no segments).
 * @param breakdown - heuristic composition of the next request; absent → only 其他/空闲.
 * @returns segments in bar order; zero-width segments are dropped by the caller.
 */
export function contextSegments(
  occupancy: ContextOccupancy,
  breakdown: ContextBreakdownProjection | undefined,
): ContextSegment[] {
  const { usedTokens, contextWindow } = occupancy
  const used = Math.min(usedTokens, contextWindow)
  const free = Math.max(0, contextWindow - used)
  const toPercent = (tokens: number): number => tokens / contextWindow * 100

  if (breakdown === undefined) {
    return [
      { key: 'other', tokens: used, percentOfWindow: toPercent(used) },
      { key: 'free', tokens: free, percentOfWindow: toPercent(free) },
    ]
  }

  const estimated = {
    messages: breakdown.messageTokens,
    tools: breakdown.toolsTokens,
    system: breakdown.systemTokens,
  }
  const estimatedTotal = estimated.messages + estimated.tools + estimated.system
  // 估算总和超过实测占用时按比例收缩，保证三段 + other 恰好等于实测占用
  const scale = estimatedTotal > used && estimatedTotal > 0 ? used / estimatedTotal : 1
  const messages = Math.round(estimated.messages * scale)
  const tools = Math.round(estimated.tools * scale)
  const system = Math.round(estimated.system * scale)
  const other = Math.max(0, used - messages - tools - system)

  return [
    { key: 'messages', tokens: messages, percentOfWindow: toPercent(messages) },
    { key: 'tools', tokens: tools, percentOfWindow: toPercent(tools) },
    { key: 'system', tokens: system, percentOfWindow: toPercent(system) },
    { key: 'other', tokens: other, percentOfWindow: toPercent(other) },
    { key: 'free', tokens: free, percentOfWindow: toPercent(free) },
  ]
}
