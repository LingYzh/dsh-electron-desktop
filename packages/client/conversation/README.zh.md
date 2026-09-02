# @deepseek-ai/dsh-client-conversation

[English](README.md) | 中文

React 与 Vue 客户端共享的无框架浏览器会话领域包。客户端插件注册 Chat 事件投影；`ConversationController` 负责按会话寻址的草稿、图片生命周期、命令或提示词提交、停止与更早历史加载。展示包订阅稳定快照，不在本包中放置框架组件。

## 扩展点

- 在业务归属包中通过 `ConversationNodeDefinition` 注册无框架 Chat 投影。
- 使用 `ConversationController.face(sessionId)` 保留各会话独立的输入状态。
- React 与 Vue 渲染分别留在各自的 `ui-*` 展示包中。

## 模型体验

间接影响，通过现有 `SessionFace` 操作提交用户选择的提示词和图片。

#### KV Cache 影响

除用户原始输入外无影响；控制器和投影不会改变提供方请求。

## 已知限制与暂缓事项

- 触发建议目录仍归各领域所有；控制器只识别并提交已经输入完整的斜杠命令行。
