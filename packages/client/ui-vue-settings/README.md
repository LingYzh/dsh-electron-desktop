# @deepseek-ai/dsh-client-ui-vue-settings

English | [中文](README.zh.md)

Vuetify Models and Plugins settings pages. They inject `dshCtx` and read `ctx.modelsSettings` / `ctx.pluginsSettings` provided by `ui-settings`. Writes still go through Host `connection.api` and the shared stores; this package does not own a second settings file.

## Model Experience

None, as this package is a settings presentation surface; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Inventory is omitted** — the first page ships the three configurable plugin cards; the read-only inventory table waits for a later pass.
