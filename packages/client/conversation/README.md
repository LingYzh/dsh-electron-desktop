# @deepseek-ai/dsh-client-conversation

English | [中文](README.zh.md)

Framework-neutral browser conversation domain shared by the React and Vue clients. The client plugin registers the Chat event projections, while `ConversationController` owns session-addressed drafts, image lifetimes, command or prompt admission, cancellation, and older-history loading. Presentation packages subscribe to its stable snapshot faces and keep framework components outside this package.

## Extension Points

- Add framework-neutral Chat projections through `ConversationNodeDefinition` registrations in the owning domain package.
- Use `ConversationController.face(sessionId)` for persistent per-session composer state.
- Keep React and Vue rendering in their respective `ui-*` presentation packages.

## Model Experience

Indirectly, through the existing `SessionFace` operations that submit user-selected prompts and images.

#### KV Cache effect

None beyond the user's original prompt; the controller and projections do not change provider requests.

## Known Limitations and Deferred Work

- Trigger suggestion catalogs remain domain-owned; the controller only recognizes and submits a completed slash-command line.
