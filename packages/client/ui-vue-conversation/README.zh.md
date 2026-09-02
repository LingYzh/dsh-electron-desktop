# @deepseek-ai/dsh-client-ui-vue-conversation

[English](README.md) | 中文

`/vue/chat` 使用的 Claude Desktop 风格 Vuetify 会话展示包。页面读取共享的会话与工作区快照，输入行为复用 `@deepseek-ai/dsh-client-conversation`，工作区创建、Agent preset、模型选择、权限、Plan、历史、交互、重命名、归档和分叉均调用现有 Host API。

页面展示持久化的用户与 Assistant 消息、Markdown、代码、表格、数学公式、推理、图片附件、通用工具记录、流式片段、排队消息、审批和提问接管、详情与紧凑 Trajectory 时间线。无法识别的功能数据会隐藏，或使用通用诊断卡降级展示。

## 模型体验

间接影响，通过现有 Host 所有的会话操作提交用户选择的内容，并修改面向模型的会话设置。

#### KV Cache 影响

不增加模型可见前缀。用户输入与 React 客户端具有相同的缓存行为。

## 已知限制与暂缓事项

- `/` 命令以及 `@` 工作区或会话引用使用 Host 提供的建议。仅包含 React 装饰展示的建议扩展不进入 Vue 启动链；模型和权限选择由 Vue 控件直接提供。
- Vue Trajectory 是紧凑事件时间线，不是 React 的虚拟化明细表。
