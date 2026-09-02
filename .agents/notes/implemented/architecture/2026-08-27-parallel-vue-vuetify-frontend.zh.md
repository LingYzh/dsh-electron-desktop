# Agent Note: `/vue/` 上的并行 Vue 3 + Vuetify 前端

Status: implemented

[English](2026-08-27-parallel-vue-vuetify-frontend.md) | 中文

## Problem

产品 GUI 是由 `ui-renderer` 组装的 React slot 树。需要一套 Vue 3 加 Vuetify 的产品外壳，但不能替换这棵树，不能把 Vue 组件混进 React slot，也不能在 Vue boot 里加载 React UI 插件。两套展示复用同一个 Host 会话领域。

## Decision

React 编译壳仍是 `/` 上的默认入口。同一 `dsh web` Host 在 `/vue/` 再提供第二套编译壳。[Client 壳分层 Note](2026-08-15-client-shells-and-dynamic-packages.zh.md) 仍负责 React 内核与 `PLATFORM_MODULES` 基座；本 Note 负责 Vue 拆分、allowlist，以及 settings store 上收。

### 并行宿主，两套编译壳

这些 package 构成 Vue 编译路径：

- `apps/web-vue`（`@deepseek-ai/dsh-web-vue-frontend`）— Vite `base: '/vue/'`
- `packages/client/web-vue`（`@deepseek-ai/dsh-client-web-vue`）— `staticLinked` 内核、allowlist 化的 Cordis boot，无 `ui-renderer`
- `packages/client/conversation`（`@deepseek-ai/dsh-client-conversation`）— 无框架 Chat 投影与输入控制器
- `packages/client/ui-vue-app`（`@deepseek-ai/dsh-client-ui-vue-app`）— Vuetify `v-app` 与 Claude Desktop 风格工作区/会话导航
- `packages/client/ui-vue-conversation`（`@deepseek-ai/dsh-client-ui-vue-conversation`）— `/vue/chat` 消息、输入、交互与详情
- `packages/client/ui-vue-settings`（`@deepseek-ai/dsh-client-ui-vue-settings`）— Models 与 Plugins 页

`packages/bundle/web-app` 把 `/vue` 映射到 Vue dist（`vueLookupPath`），对 `/?ui=vue` 返回 `302 Location: /vue/`，并在 `DSH_CLIENT_UI=vue` 时打印或打开 `/vue/`。该 flag 不会把 Vue dist 挪到 `/`。缺少 Vue dist 时记录 `web-app: Vue frontend dist not built` 并跳过该前缀。Electron `loadURL` 按同一 flag 加载 `.../vue/`。根脚本 `build:web-vue` 已纳入 `scripts/build.ts` 与 `scripts/run-gates.ts`。

### Vue boot allowlist

`getStaticModules()` 只播种 Cordis 与 `ui-slots`。内核按图安全顺序激活下列 Host graph 子集：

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

Locale 以及每一个 React slot 插件都不进入 Vue boot。Vue SFC 不得对另一插件的 `/client` barrel 做值导入：`lib/client.js` 是 CJS 模块加载器工厂。Vue 会话包导入纯控制器源码并读取 runtime 的 observable snapshot。无框架会话插件仍是动态 allowlist 条目，用于向 `conversationEvents` 与 `conversationViews` 注册 Chat 投影。

### 把 settings store 放在 ui-settings

`packages/client/ui-settings` 拥有 `ModelsSettingsStore`、schema 操作、凭证辅助、插件卡片控制器，以及 `createPluginsSettings()`。`apply()` provide `modelsSettings` 与 `pluginsSettings`。React 的 `ui-settings-models` 与 `ui-settings-plugins` 消费这些 service。写入仍走 Host 的 `connection.api` 与 `settingsScope`，与[插件自有设置表面](2026-08-12-plugin-owned-settings-surface.zh.md)以及[settings describe 镜像](2026-08-17-settings-describe-mirror.zh.md)一致。

外壳消费已构建的 `lib/client.js`。改动 `ui-settings` 的 client 源码后，必须重建该 face（`pnpm run build:lib:client`，或 `pnpm exec tsdown --env.DSH_BUILD_FACE client --config packages/client/ui-settings/tsdown.config.ts`），否则 `/vue/` 的 Models 与 Plugins 会挂成空页。

### Vue 产品表面

Vue SPA 的默认路由是 `/chat`；Models 与 Plugins 仍是设置兄弟路由。会话页复用现有 session、workspace、模型、权限、Plan、preset、附件、审批、提问、重命名、归档与分叉操作。`Cowork / Code` 只是本地视觉状态，不修改 preset 或 Host 会话。设置页 tabs 使用 `v-tabs` 的 `v-model` 再 `router.push('/settings/' + value)`，因为 Vuetify 的 `v-tab :to` 不会导航。DeepSeek 的 onboarding 是 Models 页上的 `v-dialog`。

## Alternatives considered

**把 Vue 挂进 React slot 树。** Slot renderer 与 `ui-renderer` 是 React。在 slot 边界混用框架会在 Vue boot 里加载 React 插件，并把两棵树绑到同一个 mount。

**用 Vue 替换 `apps/web`，或把 `/` 默认切到 Vue。** React GUI 仍是产品默认。并行前缀保住它，并让 Vue 表面按页增长。

**把 settings store 只留在 `ui-settings-models` / `ui-settings-plugins`。** Vue 不能导入那些 React 包。把 store 上收到已在 Vue allowlist 上的 `ui-settings`，两边 UI 就有同一个由 Host 支撑的所有者。

**钉死 Vue 3 LTS 和更旧的 Vuetify。** 要求的栈是 Vue `^3.5` 与 Vuetify `^4.1`，并使用 `vite-plugin-vuetify`。

## Consequences

`/` 仍是 React GUI。`/vue/` 是第二套 SPA。`DSH_CLIENT_UI=vue` 只改变 CLI 打印或 Electron 加载的 URL。根目录 [AGENTS.md](../../../../AGENTS.md) 写出这条站立规则（禁止把 Vue 混进 slot、禁止独立 Vite serve）。

React 与 Vue 通过各自的展示包渲染同一批 Host 会话。只有提供非 React service 的包才允许扩进 allowlist。功能专用 React 渲染器继续留在 Vue 链之外；Vue 对缺失能力隐藏控件，或用通用卡片展示无框架数据。

Vue 设置测试 stub 掉 Vuetify。jsdom 不得导入 `createVueVuetify`（其 CSS `.css` 导入会在那里失败）。上收 store 在隔离的 `ui-settings` 覆盖率为 100%；这些源文件仍留在覆盖率图里。

### 后续工作

- 用新的 `ui-vue-*` 包按页继续；不要把 Vue 混进 React slot。
- Chat 投影与输入状态留在 `client/conversation`；框架渲染分别留在 `ui-conversation` 与 `ui-vue-conversation`。
- 不要把 `/` 默认切到 Vue，也不要删除 React 包。
- 改完 `ui-settings` 的 client 源码后重建 `lib/client.js`，再跑 `pnpm run build:web-vue` 生成 `/vue/` 资源。
- Vue 页面导入 `onboarding-readiness.ts` 与 `api-key.ts`，不要导入 `models-store.ts`。
- 设置页 tab 导航继续用 `v-model` 加 `router.push`。
- 可选文档跟进：在 `ui-settings` README 对中写 `modelsSettings`。
