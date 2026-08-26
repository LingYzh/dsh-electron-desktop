# @deepseek-ai/dsh-web-vue-frontend

[English](README.md) | 中文

并行 Vue GUI 的 Vite 入口。它不是独立应用：只有 `dsh web` 会注入 `window.__DSH_BOOT__`。构建出的 `dist/` 挂在 `/vue/`。

## 模型体验

无。该包是构建入口；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **默认 `/` 仍是 React** — 这份 dist 是具名前缀，不是 `apps/web` 的替换。
