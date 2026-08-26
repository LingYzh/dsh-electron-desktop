# @deepseek-ai/dsh-web-vue-frontend

English | [中文](README.zh.md)

Vite entry for the parallel Vue GUI. It is not a standalone application: only `dsh web` injects `window.__DSH_BOOT__`. The built `dist/` is served at `/vue/`.

## Model Experience

None, as this package is a build entry; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Default `/` stays React** — this dist is a named prefix, not a replacement for `apps/web`.
