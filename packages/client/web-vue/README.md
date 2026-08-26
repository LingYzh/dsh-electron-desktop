# @deepseek-ai/dsh-client-web-vue

English | [中文](README.zh.md)

Vue boot kernel: `new AppVueEntry(el, { mountApp, seams? }).run()` mounts the parallel Vue shell through two stages. The module stage calls the Host-installed `window.__ModuleLoader__.create()` with `window.__DSH_BOOT__`, a React-free static table (Cordis and `ui-slots` only), and any test transport override. The plugin stage activates only the allowlisted client graph (`connection`, `runtime`, `ui-settings`, and their inject chain) so React slot plugins never load. It then removes the framework-free boot page and calls the Vite-owned `mountApp` seam, which creates the Vuetify application.

The optional override parameter `seams` forwards the module system's `loadBundle` transport override (`BootSeams`) for environments where external `<script>` execution cannot reach the page context. Ordinary browser callers omit it.

## Model Experience

None, as the entry shell boots the browser plugin tree; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Chat is not on this graph** — the allowlist excludes conversation, layout, and tool plugins, so this shell cannot render a session until those surfaces are rewritten as Vue packages.
