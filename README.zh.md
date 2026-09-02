# DeepSeek Harness Desktop

[English](README.md) | 中文

本仓库将 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）封装进 Electron，使 agent harness（智能体框架）作为桌面应用运行。harness 仍采用**一切皆插件**的架构，并由 [Cordis](https://github.com/cordiverse/cordis) 驱动，其设计参见论文 [_A Programming Paradigm for Spatiotemporal Composability_](https://github.com/cordiverse/paper)。

Electron（`apps/desktop`）在进程内启动同一套 `dsh web` Host，并加载 GUI。`/` 仍是原版 React GUI。并行的 Vue 3 + Vuetify GUI 挂在 `/vue/`，默认进入 Claude Desktop 风格的会话页面，并共享 Host 提供的设置页面。

本仓库沿用上游的预发布立场：磁盘格式与公开 API 均不作兼容承诺。

## 前置条件

- Node.js `^22.19.0 || >=24.0.0`
- 通过 Corepack 使用的 pnpm `11.7.0`（`corepack enable`）
- 可选：在仓库根目录 `.env` 中设置 `DEEPSEEK_API_KEY`，用于对接真实模型的会话

<a id="run-from-source"></a>

## 安装

在本仓库中执行：

```sh
pnpm install
pnpm run build
```

`pnpm run build` 会产出 Host 与 Client 库以及两套前端 dist。`dsh web` 与 Electron 直接使用这些产物，不会重新构建。

<a id="run"></a>

## 运行

### 运行桌面应用

React GUI（默认）：

```sh
pnpm --filter @deepseek-ai/dsh-desktop run dev
```

Vue GUI：

```sh
DSH_CLIENT_UI=vue pnpm --filter @deepseek-ai/dsh-desktop run dev
```

`DSH_CLIENT_UI=vue` 只改变 Electron 加载的 URL。它不会把 Vue dist 挪到 `/`。在 PowerShell 中，先设置 `$env:DSH_CLIENT_UI="vue"`，再执行同一条 `pnpm` 命令。

### 在浏览器中运行（不经过 Electron）

Host 与两套 GUI 都可以不经过 Electron 运行：

```sh
pnpm dsh web
```

默认地址：`http://127.0.0.1:3080`（React）。Vue 在 `http://127.0.0.1:3080/vue/`，或者：

```sh
DSH_CLIENT_UI=vue pnpm dsh web
```

`/?ui=vue` 会重定向到 `/vue/`。传入 `--no-open` 可跳过默认浏览器交接。

不要用 `vite` / `pnpm … run dev` 启动 `apps/web` 或 `apps/web-vue`。这两个入口会拒绝独立的 Vite 服务器，因为只有 `dsh web` 会注入 `window.__DSH_BOOT__`。

## Vue 前端开发

保持 `pnpm dsh web` 运行，然后在编辑时重建 Vue dist：

```sh
pnpm --filter @deepseek-ai/dsh-web-vue-frontend run watch
```

watch 重建完成后刷新 `http://127.0.0.1:3080/vue/`。这是 `vite build --watch`，不是 Vite HMR（热模块替换）。改完 `packages/client/ui-settings` 的 client 源码后，还须在重建 Vue dist 之前运行 `pnpm run build:lib:client`（或 `pnpm run dev:web`），然后刷新；Vue 外壳不挂载客户端插件的 HMR 接收器。

Vue 页面文件：

- Vite 入口：[`apps/web-vue`](apps/web-vue/README.zh.md)
- 启动内核：[`packages/client/web-vue`](packages/client/web-vue/README.zh.md)
- 共享会话领域：[`packages/client/conversation`](packages/client/conversation/README.zh.md)
- 应用外壳：[`packages/client/ui-vue-app`](packages/client/ui-vue-app/README.zh.md)（`App.vue`、工作区与会话导航）
- 会话页面：[`packages/client/ui-vue-conversation`](packages/client/ui-vue-conversation/README.zh.md)
- 设置页：[`packages/client/ui-vue-settings`](packages/client/ui-vue-settings/README.zh.md)（`ModelsPage.vue`、`PluginsPage.vue`）

该拆分记录在[并行 Vue 前端 Agent Note](.agents/notes/implemented/architecture/2026-08-27-parallel-vue-vuetify-frontend.zh.md)。

## 参与贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.zh.md)。

## 开发

请先阅读[开发指南](docs/development.zh.md)与[架构文档](docs/architecture.zh.md)。

面向 agent：请遵循 [AGENTS.md](AGENTS.md)。

## 许可证

[MIT](LICENSE)

第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
