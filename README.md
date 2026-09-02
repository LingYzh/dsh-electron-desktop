# DeepSeek Harness Desktop

English | [中文](README.zh.md)

This repository wraps [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`) in Electron so the agent harness runs as a desktop application. The harness still uses an architecture where **everything is a plugin**, powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://github.com/cordiverse/paper).

Electron (`apps/desktop`) starts the same `dsh web` Host in-process and loads the GUI. `/` remains the original React GUI. A parallel Vue 3 + Vuetify GUI is served at `/vue/`, with a Claude Desktop-style conversation as its default route and shared Host-backed settings pages.

This tree follows the upstream pre-release stance: there is no compatibility promise for on-disk formats or public APIs.

## Prerequisites

- Node.js `^22.19.0 || >=24.0.0`
- pnpm `11.7.0` via Corepack (`corepack enable`)
- Optional: `DEEPSEEK_API_KEY` in the repository-root `.env` for live-model sessions

<a id="run-from-source"></a>

## Setup

From this repository:

```sh
pnpm install
pnpm run build
```

`pnpm run build` emits Host and Client libraries plus both frontend dists. `dsh web` and Electron serve those artifacts; they do not rebuild them.

<a id="run"></a>

## Run

### Run the desktop app

React GUI (default):

```sh
pnpm --filter @deepseek-ai/dsh-desktop run dev
```

Vue GUI:

```sh
DSH_CLIENT_UI=vue pnpm --filter @deepseek-ai/dsh-desktop run dev
```

`DSH_CLIENT_UI=vue` only changes the URL Electron loads. It does not move the Vue dist onto `/`. On PowerShell, set `$env:DSH_CLIENT_UI="vue"` before the same `pnpm` command.

### Run in the browser (no Electron)

The Host and both GUIs run without Electron:

```sh
pnpm dsh web
```

Default URL: `http://127.0.0.1:3080` (React). Vue is at `http://127.0.0.1:3080/vue/`, or:

```sh
DSH_CLIENT_UI=vue pnpm dsh web
```

`/?ui=vue` redirects to `/vue/`. Pass `--no-open` to skip the default-browser handoff.

Do not start `apps/web` or `apps/web-vue` with `vite` / `pnpm … run dev`. Those entries reject a standalone Vite server because only `dsh web` injects `window.__DSH_BOOT__`.

## Vue frontend development

Keep `pnpm dsh web` running, then rebuild the Vue dist on edit:

```sh
pnpm --filter @deepseek-ai/dsh-web-vue-frontend run watch
```

Refresh `http://127.0.0.1:3080/vue/` after the watch rebuild. That is `vite build --watch`, not Vite HMR. After changing `packages/client/ui-settings` client source, also run `pnpm run build:lib:client` (or `pnpm run dev:web`) before the Vue dist rebuild, then refresh; the Vue shell does not mount the client-plugin HMR receiver.

Vue page files:

- Vite entry: [`apps/web-vue`](apps/web-vue/README.md)
- Boot kernel: [`packages/client/web-vue`](packages/client/web-vue/README.md)
- Shared conversation domain: [`packages/client/conversation`](packages/client/conversation/README.md)
- Application chrome: [`packages/client/ui-vue-app`](packages/client/ui-vue-app/README.md) (`App.vue`, workspace/session navigation)
- Conversation page: [`packages/client/ui-vue-conversation`](packages/client/ui-vue-conversation/README.md)
- Settings pages: [`packages/client/ui-vue-settings`](packages/client/ui-vue-settings/README.md) (`ModelsPage.vue`, `PluginsPage.vue`)

The split is recorded in the [parallel Vue frontend Agent Note](.agents/notes/implemented/architecture/2026-08-27-parallel-vue-vuetify-frontend.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

For agents, follow [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
