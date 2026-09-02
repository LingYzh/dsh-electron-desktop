# Agent Note: Vue conversation composer parity

Status: implemented

[English](2026-09-02-vue-conversation-composer.md) | 中文

## Problem

并行 Vue 前端（见[并行 Vue 前端笔记](2026-08-27-parallel-vue-vuetify-frontend.md)）交付的 `/vue/chat` 页面在 composer 上落后于 React 原型：完全没有会话统计展示，工具调用的运行态与完成态分成两张卡，模型选择缺少思考强度，`/` 菜单只有命令，粘贴的图片无法预览。composer 还绝对定位压在对话区上方，计划审核卡出现时会遮盖对话内容，而不是把它挤开。

## Decision

### 会话信息放在环形指示弹层，而不是文字条

`SessionInfoMeter` 在提交按钮左侧渲染一个 14px 的 SVG 占用圆环，点击弹出两分区面板。上下文窗口区有一条铺满整个窗口的堆叠条和分类图例行；会话统计区列出轮次/步数、LLM 与工具耗时、平均首 token、解码吞吐、缓存命中和输入/输出 token。所有数字都取自经 `session.projections.faceOf` 读取的四个会话投影——`sessionStats`、`tokenUsage`、`contextPressure`、`contextBreakdown`——分页与压缩都改变不了它们。堆叠条以服务商实测占用为锚：`contextBreakdown` 的三个启发式分类（消息、工具 Schema、系统提示）按比例分配各自分段，「其他」段吸收估算差值（token-meter 的契约禁止把启发式构成呈现为精确总计），「空闲」为剩余部分；估算超出实测时三个分类按比例收缩。任一投影有数据才渲染入口；没有占用数据时画空环、面板只显示统计区。`session-info.ts` 原样移植 React `StatsLine`/`message-chrome` 的计算——包括 `cacheHitPercent` 的精确舍入，保证 99.96% 的命中率不会显示成 100。

### 合并为一个三态模式控件

`ConversationControls` 把宿主的两个开关合并成三个表现层模式：Accept Edits ↔ `workspace-write` 预设，Auto ↔ `danger-full-access`，Plan ↔ plan 模式加 `read-only`。合并纯在表现层，宿主语义保持独立。计划审批带显式的执行模式二选一（Accept Edits 或 Auto），`/permission` 切换在宿主接受批准之后才下发。

### 工具调用跨运行/完成共用一张卡

`ToolCallCard` 拥有整个生命周期：assistant 节点渲染时跳过自己的 tool-call 头块（React `AssistantMarkdown` 的契约），于是同一张卡原地从运行态翻成完成态，不再残留一行陈旧的运行态卡片。

### composer 区域进入文档流

composer 区域是按内容高度挤压对话区的 flex 子项——不再绝对定位、不再预留 padding；用户跟随最新消息时由 ResizeObserver 重新锚定滚动口。卡片内只留文本框和右上角的提交簇（运行时加入停止按钮；排队/转向选择移到下方控件行），模式、模型、环形指示控件排在卡片下方一行。卡片保持默认小圆角和与接管卡一致的轻阴影。

### 触发菜单把命令和技能分成两组

`/` 把命令和技能列成两个带标题的分组；选中技能插入字面量 `/name` 文本，命令未命中时 controller 把它作为普通 prompt 提交——宿主 pre-step 识别并注入技能正文，因此没有专用调用通道。`@` 保持单组的文件与会话引用。`commands.list` 调用不传 `AbortSignal`：该远端方法未声明 cancellation，多传实参会被 api-gateway 的参数个数检查抛错——composer 吞掉了这个异常，这正是菜单一度完全不弹出的原因。

### 图片附件全屏预览

点击缩略图打开 teleport 到 `body` 的 `v-overlay` 预览层——避开 composer 卡片的 `backdrop-filter`，否则 fixed 定位的后代会被圈进卡片盒内；Esc、遮罩点击、关闭按钮均可关闭，移除预览中的图片时预览层自动关闭。移除按钮是缩略图内右上角的 18px 圆点。`+` 文件选择菜单已删除，粘贴仍是添加入口。

## Alternatives considered

**移植原型的竖线分隔 StatsLine 文字条。** 同一批投影改用图形化呈现（圆环加弹层）；用户指定的参照是上下文窗口面板，不是文字条。

**用 v-dialog 或图片查看器组件做预览。** `v-overlay` 没有需要拆掉的对话框外观，且原生自带 Esc 与遮罩点击关闭。

**移植窗口折叠 fallback（`deriveStats`）应对投影缺失。** 未移植：本程序集固定挂载 `session-stats` 与 `token-meter` 单元，所有数字只取自全量持久投影。

**批准计划后跟随固定权限预设。** 改为用户在批准时显式选择执行模式。

## Consequences

Vue 包在 `session-info.ts` 自留一份格式化计算的副本，因为 Vue 引导不能 import React UI 包；这些函数是逐行移植，两个 GUI 渲染相同文案。技能目录按 composer 挂载缓存，会话中途切换预设要等下次切换会话才刷新。所有 composer 数字取自持久投影，分页与压缩后都不漂移。jsdom 测试对 Vuetify 用 stub；jsdom 缺少 `URL.createObjectURL`，凡涉及草稿图片的用例都 mock 了它。
