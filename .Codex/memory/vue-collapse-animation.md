# Vue 折叠动画

需要平滑过渡的复杂内容折叠不要使用 Vuetify `v-expand-transition`。它会测量并写入 `height`，在表单或卡片详情挂载、卸载时容易让动画起止顿挫。

使用 Vue `<Transition>` 搭配 `grid-template-rows: 0fr → 1fr`；直接子项设 `min-height: 0; overflow: hidden`，内容仅辅助过渡 `opacity` 与 `transform`。

Provider 编辑器中的模型目录不设置内部 `max-height` 或滚动条，由外层页面承载滚动，确保添加模型时卡片高度连续增长。

模型页的界面测试覆盖行内 Provider 编辑器写入 API Key；已移除的 onboarding 弹窗不再作为断言目标。
