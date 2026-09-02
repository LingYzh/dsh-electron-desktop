# Agent Note: Vue conversation composer parity

Status: implemented

English | [中文](2026-09-02-vue-conversation-composer.zh.md)

## Problem

The parallel Vue frontend ([parallel Vue frontend note](2026-08-27-parallel-vue-vuetify-frontend.md)) shipped a `/vue/chat` page whose composer lagged the React prototype: no session statistics surface at all, tool calls rendered as separate running and settled cards, model selection lacked reasoning effort, the `/` menu listed only commands, and pasted images had no preview. The composer also sat absolutely positioned over the transcript, so a plan-review card covered conversation content instead of pushing it aside.

## Decision

### Session information lives in a meter popover, not a text strip

`SessionInfoMeter` renders a 14px SVG occupancy ring left of the submit button; clicking opens a two-section panel. The context-window section carries a stacked bar spanning the whole window plus legend rows; the session-stats section lists turns/steps, LLM and tool wall time, average TTFT, decode throughput, cache hit, and input/output tokens. All figures ride four session projections read through `session.projections.faceOf` — `sessionStats`, `tokenUsage`, `contextPressure`, `contextBreakdown` — so paging and compaction cannot change them. The bar anchors to the provider-reported occupancy: the three heuristic `contextBreakdown` categories (messages, tool schemas, system prompt) proportion their segments, an `other` segment absorbs the estimation gap (the token-meter contract forbids presenting the heuristic composition as a total), and `free` is the remainder; a heuristic overshoot shrinks the three categories proportionally. The meter renders nothing until any projection has data, and without occupancy it shows an empty ring with only the stats section. `session-info.ts` ports the React `StatsLine`/`message-chrome` folds verbatim — including `cacheHitPercent`, whose exact rounding keeps a 99.96% hit from displaying as 100.

### One merged mode control

`ConversationControls` merges two host switches into three presentation modes: Accept Edits ↔ the `workspace-write` preset, Auto ↔ `danger-full-access`, Plan ↔ plan mode plus `read-only`. The merge is purely presentational; host semantics stay separate. Plan approval carries an explicit execution-mode choice (Accept Edits or Auto), and the `/permission` switch is issued only after the host accepts the approval.

### Tool calls render one card across running and settled

`ToolCallCard` owns the whole lifecycle: assistant nodes skip their tool-call head blocks (the React `AssistantMarkdown` contract), so the single card flips from running to settled in place instead of leaving a stale running row behind.

### Document-flow composer region

The composer region is a flex child that pushes the transcript up by its content height — no absolute overlay, no padding reserve; a ResizeObserver re-anchors the scrollport while the user follows the tail. The card itself holds only the textarea plus a top-right submit cluster (the stop button joins while running; the queue/steer selector moves to the controls row), and the mode, model, and meter controls sit below the card. The card keeps the default small radius and a light elevation matching the takeover card.

### Trigger menus split commands and skills

`/` lists commands and skills as two titled groups; picking a skill inserts literal `/name` text, which the controller submits as a plain prompt when no command matches — the host pre-step recognizes and injects the skill, so no dedicated invocation channel exists. `@` keeps one group of file and session references. `commands.list` is called without an `AbortSignal`: that remote declares no cancellation, and the api-gateway arity check throws on the extra argument — the composer swallowed that throw, which is why the menu never opened until the argument was dropped.

### Image attachments preview full-screen

Clicking a thumbnail opens a `v-overlay` lightbox teleported to `body` — escaping the composer card's `backdrop-filter`, which would otherwise trap fixed-position descendants; Escape, scrim click, and the close control dismiss it, and removing the previewed image closes the overlay. The remove control is an 18px circle inside the thumbnail corner. The `+` file-picker menu is removed; paste remains the intake path.

## Alternatives considered

**Port the prototype's pipe-separated StatsLine.** The same projections are presented graphically (ring plus popover) instead; the requested reference is the context-window panel, not the text strip.

**v-dialog or an image-viewer component for preview.** `v-overlay` carries no dialog chrome to strip and closes on Escape and scrim clicks natively.

**Window-fold fallbacks (`deriveStats`) for missing projections.** Not ported: this assembly always mounts `session-stats` and `token-meter`, so every figure rides the durable whole-log projections.

**A fixed permission preset after plan approval.** The user picks the execution mode at approval time instead.

## Consequences

The Vue package keeps its own copies of the formatting folds in `session-info.ts` because the React UI package is not importable from the Vue boot; the folds are verbatim ports, so the two GUIs render identical strings. The skills catalog caches per composer mount, so a mid-session preset switch refreshes it only on the next session switch. All composer figures come from durable projections and therefore survive paging and compaction without drift. jsdom suites stub Vuetify, and `URL.createObjectURL` (absent in jsdom) is mocked where drafts gain images.
