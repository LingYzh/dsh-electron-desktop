# Electron Agent 预设目录定位

Electron 中打开自定义 Agent 预设目录时，不要从 Host 子进程启动 `explorer.exe` 或 `Invoke-Item`。

预加载桥只接受预设 id；主进程通过 `agentPresets.resolve(id)` 解析并拒绝非 `user` 预设，再用 `shell.showItemInFolder(preset.path)` 定位 `agent.cordis.yml`。

Vue 页面检测到该桥时优先使用它；普通浏览器继续使用 `agentPreset.openDocument`，并保留无原生桌面时显示路径的降级。
