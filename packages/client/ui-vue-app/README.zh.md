# @deepseek-ai/dsh-client-ui-vue-app

[English](README.md) | 中文

并行 Vue 前端的 Vuetify 应用外壳：带顶栏的 `v-app`、永久导航抽屉（默认设置、会话占位）以及 `<router-view>`。`mountVueShell(container, ctx, { root, router })` 是对 tsdown 安全的工厂；Vite 从 `./src/*` 编译 `.vue` 文件。

## 模型体验

无。该包只绘制应用外壳；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **主题 token 使用 Vuetify 自带方案** — 第一页不映射 `--dsw-*` 产品 token；该映射留到后续外壳迁移。
