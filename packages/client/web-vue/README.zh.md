# @deepseek-ai/dsh-client-web-vue

[English](README.md) | 中文

Vue 启动内核：`new AppVueEntry(el, { mountApp, seams? }).run()` 分两个阶段挂载并行 Vue 外壳。模块阶段调用 Host 安装的 `window.__ModuleLoader__.create()`，传入 `window.__DSH_BOOT__`、不含 React 的静态模块表（仅 Cordis 与 `ui-slots`）以及可选测试传输覆盖。插件阶段只激活 allowlist 中的客户端图（`connection`、`runtime`、`ui-settings` 及其 inject 链），因此不会加载 React slot 插件。随后它移除不依赖框架的启动页，并调用 Vite 拥有的 `mountApp` 接缝以创建 Vuetify 应用。

可选的覆盖参数 `seams` 会为外部 `<script>` 执行无法到达页面上下文的环境转发模块系统的 `loadBundle` 传输覆盖（`BootSeams`）；普通浏览器调用方省略此参数。

## 模型体验

无。入口外壳负责启动浏览器插件树；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **此图不含会话** — allowlist 排除了会话、布局和工具插件，因此在这些表面被改写成 Vue 包之前，此外壳无法渲染会话。
