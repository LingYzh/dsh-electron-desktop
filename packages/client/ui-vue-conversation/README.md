# @deepseek-ai/dsh-client-ui-vue-conversation

English | [中文](README.zh.md)

Claude Desktop-style Vuetify conversation presentation for `/vue/chat`. It reads the shared session and workspace snapshots, uses `@deepseek-ai/dsh-client-conversation` for composer behavior, and talks to the existing Host APIs for workspace creation, agent presets, model selection, permissions, Plan, history, interactions, rename, archive, and fork.

The page renders durable user and assistant messages, Markdown, code, tables, math, reasoning, image attachments, generic tool records, streaming partials, queued prompts, approval and question takeover, details, and a compact trajectory timeline. Unsupported feature data is hidden or rendered through a generic diagnostic card.

## Model Experience

Indirectly, through existing Host-owned session operations that submit user-selected content and change model-facing session settings.

#### KV Cache effect

No additional model-visible prefix is added. User submissions have the same cache behavior as the React client.

## Known Limitations and Deferred Work

- `/` commands and `@` workspace or session references use Host-backed suggestions. React-only decorated suggestion extensions remain outside the Vue boot; model and permission choices are provided by the Vue controls.
- The Vue trajectory view is a compact event timeline rather than the React virtualized ledger.
