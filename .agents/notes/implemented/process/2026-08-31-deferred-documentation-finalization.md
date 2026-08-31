# Agent Note: Defer documentation synchronization until change finalization

Status: implemented

English | [中文](2026-08-31-deferred-documentation-finalization.zh.md)

## Problem

Documentation requirements applied during every debugging edit cause repeated README, Agent Note, translation, sidecar, and generated-file work before behavior stabilizes. This spends maintainer time on abandoned or rewritten explanations and encourages stale intermediate prose.

## Decision

Documentation is finalized at the publish checkpoint rather than on every working-tree edit. Debugging iterations and intermediate local commits may leave affected README/JSDoc, Agent Notes, paired counterparts, and generated docs pending. Before a completed change is committed as its publishable state or pushed for review, the owner updates the affected source documents and counterparts, regenerates derived docs from their sources, records each `.i18n.yaml` pair with `pnpm run verify-translation-pairing --write <pair>`, and runs scoped checks followed by the full `pnpm run doc-sync`.

The finalization rule does not relax content ownership, bilingual completeness, generated freshness, or CI gates. A change that is abandoned or reverted needs no documentation update. Git hooks retain their fast staged checks; they do not author semantic documentation.

## Verification

The root and documentation instructions state the finalization timing, the development guide describes the publish checkpoint, and the bilingual contract keeps pairing strict when a completed change reaches review. The no-argument `doc-sync` command remains the full local and CI gate; scoped pairing checks remain a convenience for the finalization pass.

## Alternatives considered

**Synchronize after every debugging edit.** This keeps the working tree locally consistent but repeats translation and generated-document work for behavior that may be abandoned or substantially rewritten.

**Wait until after review or merge.** This avoids wasted intermediate work but lets a reviewable change carry missing contracts and makes CI failures arrive after the change is already published for review.

**Generate semantic documentation automatically from the source diff.** A diff can identify candidate owners, but it cannot reliably author accurate contracts, alternatives, consequences, or translations; semantic documentation remains an explicit finalization task.

## Consequences

Debugging can iterate on code and tests without repeatedly editing durable prose. The publish checkpoint carries one consolidated documentation pass, including bilingual records and derived outputs, so the final PR remains complete and mechanically checked. Intermediate local commits may omit documentation, while a completed change that reaches review still fails the ordinary documentation and CI gates when its required documents are absent or out of sync.
