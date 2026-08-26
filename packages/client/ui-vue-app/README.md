# @deepseek-ai/dsh-client-ui-vue-app

English | [中文](README.zh.md)

Vuetify application chrome for the parallel Vue frontend: `v-app` with an app bar, a permanent navigation drawer (Settings default, Chat placeholder), and `<router-view>`. `mountVueShell(container, ctx, { root, router })` is the tsdown-safe factory; Vite compiles the `.vue` files from `./src/*`.

## Model Experience

None, as this package draws application chrome; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Theme tokens are Vuetify's** — the first page does not map `--dsw-*` product tokens; that mapping waits for a later shell migration.
