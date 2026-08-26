# @deepseek-ai/dsh-client-ui-vue-settings

[English](README.md) | 中文

Vuetify 模型与插件设置页。它们注入 `dshCtx`，并读取 `ui-settings` 提供的 `ctx.modelsSettings` / `ctx.pluginsSettings`。写入仍然走 Host 的 `connection.api` 与共享 store；本包不另写一份设置文件。

## 模型体验

无。该包是设置展示面；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **不含清单页** — 第一页只交付三张可配置插件卡；只读清单表留到后续一刀。
