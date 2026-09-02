# Agent Note: Parallel Vue 3 + Vuetify frontend at /vue/

Status: implemented

English | [中文](2026-08-27-parallel-vue-vuetify-frontend.zh.md)

## Problem

The product GUI is a React slot tree assembled by `ui-renderer`. A Vue 3 plus Vuetify product shell is required without replacing that tree, without mixing Vue components into React slots, and without loading React UI plugins in a Vue boot. Both presentations reuse one Host-backed conversation domain.

## Decision

The React compilation shell remains the default at `/`. A second compilation shell is served by the same `dsh web` Host at `/vue/`. The [client shell layering note](2026-08-15-client-shells-and-dynamic-packages.md) still owns the React kernel and `PLATFORM_MODULES` baseline; this note owns the Vue split, the allowlist, and the settings-store lift.

### Parallel host, two compilation shells

These packages are the Vue compilation path:

- `apps/web-vue` (`@deepseek-ai/dsh-web-vue-frontend`) — Vite `base: '/vue/'`
- `packages/client/web-vue` (`@deepseek-ai/dsh-client-web-vue`) — `staticLinked` kernel, allowlisted Cordis boot, no `ui-renderer`
- `packages/client/conversation` (`@deepseek-ai/dsh-client-conversation`) — framework-neutral Chat projections and composer controller
- `packages/client/ui-vue-app` (`@deepseek-ai/dsh-client-ui-vue-app`) — Vuetify `v-app` and Claude Desktop-style workspace/session navigation
- `packages/client/ui-vue-conversation` (`@deepseek-ai/dsh-client-ui-vue-conversation`) — `/vue/chat` messages, composer, interactions, and details
- `packages/client/ui-vue-settings` (`@deepseek-ai/dsh-client-ui-vue-settings`) — Models and Plugins pages

`packages/bundle/web-app` maps `/vue` onto the Vue dist (`vueLookupPath`), issues `302 Location: /vue/` for `/?ui=vue`, and prints or opens `/vue/` when `DSH_CLIENT_UI=vue`. That flag does not move the Vue dist onto `/`. Missing Vue dist logs `web-app: Vue frontend dist not built` and skips the prefix. Electron `loadURL` follows the same flag to `.../vue/`. Root `build:web-vue` is part of `scripts/build.ts` and `scripts/run-gates.ts`.

### Vue boot allowlist

`getStaticModules()` seeds Cordis and `ui-slots` only. The kernel activates this Host-graph subset, in graph-safe order:

```
@deepseek-ai/dsh-client-modules
@deepseek-ai/dsh-client-connection
@deepseek-ai/dsh-typert-registry
@deepseek-ai/dsh-api-gateway
@deepseek-ai/dsh-api-remotes
@deepseek-ai/dsh-client-runtime
@deepseek-ai/dsh-client-conversation
@deepseek-ai/dsh-client-ui-settings
```

Locale and every React slot plugin stay out of the Vue boot. Vue SFCs must not value-import another plugin's `/client` barrel: `lib/client.js` is a CJS module-loader factory. The Vue conversation package imports the pure controller source and reads the runtime's observable snapshots. The framework-neutral conversation plugin remains a dynamic allowlisted entry so it can register Chat projections against `conversationEvents` and `conversationViews`.

### Settings stores on ui-settings

`packages/client/ui-settings` owns `ModelsSettingsStore`, schema operations, credential helpers, plugin card controllers, and `createPluginsSettings()`. `apply()` provides `modelsSettings` and `pluginsSettings`. React `ui-settings-models` and `ui-settings-plugins` consume those services. Writes still go through Host `connection.api` and `settingsScope`, matching the [plugin-owned settings surface](2026-08-12-plugin-owned-settings-surface.md) and the [settings describe mirror](2026-08-17-settings-describe-mirror.md).

The shell consumes built `lib/client.js`. After changing `ui-settings` client source, rebuild that face (`pnpm run build:lib:client`, or `pnpm exec tsdown --env.DSH_BUILD_FACE client --config packages/client/ui-settings/tsdown.config.ts`) or `/vue/` Models and Plugins mount empty.

### Vue product surfaces

The Vue SPA default route is `/chat`; Models and Plugins remain settings sibling routes. The conversation uses existing session, workspace, model, permission, Plan, preset, attachment, approval, question, rename, archive, and fork operations. `Cowork / Code` is local visual state and never mutates a preset or Host session. Settings tabs use `v-tabs` `v-model` plus `router.push('/settings/' + value)` because Vuetify `v-tab :to` does not navigate. Onboarding for DeepSeek is a `v-dialog` on the Models page.

## Alternatives considered

**Mount Vue inside the React slot tree.** Slot renderers and `ui-renderer` are React. Mixing frameworks at the slot boundary would load React plugins in Vue boot and couple both trees to one mount.

**Replace `apps/web` with Vue, or default `/` to Vue.** The React GUI remains the product default. Parallel prefix preserves it and lets the Vue surface grow page by page.

**Keep settings stores only in `ui-settings-models` / `ui-settings-plugins`.** Vue cannot import those React packages. Lifting the stores onto `ui-settings` (already on the Vue allowlist) gives both UIs one Host-backed owner.

**Pin Vue 3 LTS and an older Vuetify.** The required stack is Vue `^3.5` and Vuetify `^4.1` with `vite-plugin-vuetify`.

## Consequences

`/` stays the React GUI. `/vue/` is a second SPA. `DSH_CLIENT_UI=vue` only changes the URL the CLI prints or Electron loads. Root [AGENTS.md](../../../../AGENTS.md) states that standing order (no Vue-in-slot mixing, no standalone Vite serve).

React and Vue render the same Host-backed sessions through separate presentation packages. Expanding the allowlist is allowed only for packages that provide non-React services. Feature-specific React renderers stay out; Vue hides absent features or renders their framework-neutral data through generic cards.

Vue settings tests stub Vuetify. jsdom must not import `createVueVuetify` (its CSS `.css` import fails there). Isolated `ui-settings` coverage of lifted stores is 100%; those sources stay in the coverage graph.

### Follow-on

- Continue page by page with new `ui-vue-*` packages; do not mix Vue into React slots.
- Keep Chat projections and composer state in `client/conversation`; keep framework rendering in `ui-conversation` and `ui-vue-conversation`.
- Do not default `/` to Vue and do not delete React packages.
- Rebuild `ui-settings` `lib/client.js` after its client source changes, then `pnpm run build:web-vue` for `/vue/` assets.
- Import `onboarding-readiness.ts` and `api-key.ts` from Vue pages, not `models-store.ts`.
- Keep settings tab navigation on `v-model` plus `router.push`.
- Optional docs follow-up: `modelsSettings` on the `ui-settings` README pair.
