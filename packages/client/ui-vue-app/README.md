# @deepseek-ai/dsh-client-ui-vue-app

English | [中文](README.zh.md)

Vuetify application chrome for the parallel Vue frontend: `v-app`, a responsive Claude Desktop-style workspace and session drawer, settings modal, and `<router-view>`. `/vue/chat` is the default route. `mountVueShell(container, ctx, { root, router })` is the tsdown-safe factory; Vite compiles the `.vue` files from `./src/*`.

## Model Experience

None, as this package draws application chrome; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Theme tokens are Vuetify's** — the shell does not depend on React `--dsw-*` product tokens.
