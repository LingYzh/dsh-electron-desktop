# @deepseek-ai/dsh-client-ui-vue-app

[English](README.md) | 中文

并行 Vue 前端的 Vuetify 应用外壳：`v-app`、Claude Desktop 风格的响应式工作区与会话侧栏、设置模态框以及 `<router-view>`。默认路由是 `/vue/chat`。`mountVueShell(container, ctx, { root, router })` 是对 tsdown 安全的工厂；Vite 从 `./src/*` 编译 `.vue` 文件。

## 模型体验

无。该包只绘制应用外壳；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **主题 token 使用 Vuetify 自带方案** — 外壳不依赖 React 的 `--dsw-*` 产品 token。
