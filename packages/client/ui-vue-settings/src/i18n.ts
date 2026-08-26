/* jscpd:ignore-start */
/** First-page Vue settings copy. Keys match the React Models/Plugins dictionaries. */

/** Models page keys used by the Vue surface. */
export type ModelsCopyKey =
  | 'nav' | 'title' | 'intro' | 'edit' | 'remove' | 'close' | 'cancel' | 'apply'
  | 'applying' | 'retry' | 'keyInput' | 'keyPlaceholder' | 'keyStored'
  | 'credentialConfigured' | 'credentialMissing' | 'readOnly' | 'loadFailed'
  | 'deleteTitle' | 'deleteDescriptionWithCredential' | 'deleteConfirm'
  | 'onboardingTitle' | 'onboardingDescription' | 'onboardingLater'
  | 'onboardingSave' | 'onboardingSaving' | 'keyRequired' | 'keyBlank'
  | 'keyIllegalCharacters'

/** Plugins page keys used by the Vue surface. */
export type PluginsCopyKey =
  | 'nav' | 'title' | 'intro' | 'save' | 'saving' | 'discard' | 'unsaved'
  | 'saveFailed' | 'invalidNumber' | 'readOnly' | 'overridden' | 'reset'
  | 'bashTitle' | 'bashDescription' | 'bashTimeoutMs' | 'bashTimeoutMsHint'
  | 'bashMaxOutputBytes' | 'bashMaxOutputBytesHint'
  | 'agentLoopTitle' | 'agentLoopDescription' | 'agentLoopMaxParallel'
  | 'agentLoopMaxParallelHint'
  | 'webSearchTitle' | 'webSearchDescription' | 'webSearchApiKey'
  | 'webSearchApiKeyHint' | 'webSearchApiKeySet' | 'webSearchApiKeyUnset'
  | 'webSearchBaseUrl' | 'webSearchBaseUrlHint' | 'webSearchMaxUses'
  | 'webSearchMaxUsesHint'

const modelsEn: Record<ModelsCopyKey, string> = {
  nav: 'Models',
  title: 'Models',
  intro: 'Enter your API keys to use models from the following providers.',
  edit: 'Edit',
  remove: 'Delete',
  close: 'Close',
  cancel: 'Cancel',
  apply: 'Apply',
  applying: 'Applying…',
  retry: 'Retry',
  keyInput: 'API key',
  keyPlaceholder: 'Enter your API key',
  keyStored: 'Configured — enter a new value to replace',
  credentialConfigured: 'API key configured',
  credentialMissing: 'API key missing',
  readOnly: 'The settings document is read-only in this deployment.',
  loadFailed: 'Loading the provider directory failed',
  deleteTitle: 'Delete {provider}?',
  deleteDescriptionWithCredential: 'Deleting {provider} removes its configuration and stored API key.',
  deleteConfirm: 'Delete {provider}',
  onboardingTitle: 'Add an API key to get started',
  onboardingDescription: 'Configure the official DeepSeek provider to start building.',
  onboardingLater: 'Configure later',
  onboardingSave: 'Save and continue',
  onboardingSaving: 'Saving…',
  keyRequired: 'Enter an API key to continue.',
  keyBlank: 'Enter the API key, or leave the field empty to keep the stored one.',
  keyIllegalCharacters: 'This API key is not in a valid format. Please check it.',
}

const modelsZh: Record<ModelsCopyKey, string> = {
  nav: '模型',
  title: '模型',
  intro: '填入各提供方的 API 密钥即可使用其模型。',
  edit: '编辑',
  remove: '删除',
  close: '关闭',
  cancel: '取消',
  apply: '应用',
  applying: '正在应用…',
  retry: '重试',
  keyInput: 'API 密钥',
  keyPlaceholder: '输入 API 密钥',
  keyStored: '已配置 — 输入新值以替换',
  credentialConfigured: '已配置 API 密钥',
  credentialMissing: '缺少 API 密钥',
  readOnly: '本部署的设置为只读。',
  loadFailed: '加载提供方目录失败',
  deleteTitle: '删除 {provider}？',
  deleteDescriptionWithCredential: '删除 {provider} 会移除其配置和存储的 API 密钥。',
  deleteConfirm: '删除 {provider}',
  onboardingTitle: '添加一个 API Key 开始使用',
  onboardingDescription: '配置 DeepSeek 官方模型，即可开始使用。',
  onboardingLater: '稍后配置',
  onboardingSave: '保存并继续',
  onboardingSaving: '保存中…',
  keyRequired: '请输入 API 密钥后继续。',
  keyBlank: '请输入 API 密钥；留空表示保留已存储的密钥。',
  keyIllegalCharacters: '此 API 密钥格式无效，请检查。',
}

const pluginsEn: Record<PluginsCopyKey, string> = {
  nav: 'Plugins',
  title: 'Plugins',
  intro: 'Configure and inspect the plugins installed in this deployment.',
  save: 'Save',
  saving: 'Saving…',
  discard: 'Discard',
  unsaved: 'Unsaved',
  saveFailed: 'The deployment did not accept these values; they were left for you to correct.',
  invalidNumber: 'Enter a number, or leave blank to use the default.',
  readOnly: 'This deployment stores settings read-only.',
  overridden: 'Overridden',
  reset: 'Reset to default',
  bashTitle: 'Shell',
  bashDescription: 'Limits every command the agent runs.',
  bashTimeoutMs: 'Command timeout (ms)',
  bashTimeoutMsHint: 'How long one command may run before it is terminated.',
  bashMaxOutputBytes: 'Output cap per stream (bytes)',
  bashMaxOutputBytesHint: 'Output beyond this spills to a temporary file rather than being lost.',
  agentLoopTitle: 'Agent loop',
  agentLoopDescription: 'How the agent dispatches tool calls.',
  agentLoopMaxParallel: 'Parallel tool calls',
  agentLoopMaxParallelHint: 'Upper bound on parallel-safe calls running at once within one step.',
  webSearchTitle: 'Web search',
  webSearchDescription: 'The DeepSeek search provider.',
  webSearchApiKey: 'API key',
  webSearchApiKeyHint: 'Stored outside the settings file. Leave blank to keep the current key.',
  webSearchApiKeySet: 'A key is configured.',
  webSearchApiKeyUnset: 'No key is configured; search is unavailable until one is.',
  webSearchBaseUrl: 'Endpoint',
  webSearchBaseUrlHint: 'Leave blank to use the provider default.',
  webSearchMaxUses: 'Max searches per request',
  webSearchMaxUsesHint: 'How many times one request may search before it must answer.',
}

const pluginsZh: Record<PluginsCopyKey, string> = {
  nav: '插件',
  title: '插件',
  intro: '配置和查看本部署已安装的插件。',
  save: '保存',
  saving: '保存中…',
  discard: '放弃修改',
  unsaved: '未保存',
  saveFailed: '本部署没有接受这些值，已保留供你修改。',
  invalidNumber: '请填数字；留空表示使用默认值。',
  readOnly: '本部署的设置为只读。',
  overridden: '已覆盖',
  reset: '恢复默认',
  bashTitle: '终端',
  bashDescription: '限制 agent 运行的每一条命令。',
  bashTimeoutMs: '命令超时（毫秒）',
  bashTimeoutMsHint: '单条命令允许运行多久，超时即终止。',
  bashMaxOutputBytes: '单流输出上限（字节）',
  bashMaxOutputBytesHint: '超出部分会转存到临时文件，而不是被丢弃。',
  agentLoopTitle: 'Agent 循环',
  agentLoopDescription: 'Agent 如何派发工具调用。',
  agentLoopMaxParallel: '并行工具调用数',
  agentLoopMaxParallelHint: '同一步内最多同时运行多少个可并行的调用。',
  webSearchTitle: '网页搜索',
  webSearchDescription: 'DeepSeek 搜索提供方。',
  webSearchApiKey: 'API Key',
  webSearchApiKeyHint: '不写入设置文件。留空表示保持当前密钥。',
  webSearchApiKeySet: '已配置密钥。',
  webSearchApiKeyUnset: '未配置密钥；配置之前搜索不可用。',
  webSearchBaseUrl: '接口地址',
  webSearchBaseUrlHint: '留空则使用提供方默认地址。',
  webSearchMaxUses: '单次请求最多搜索次数',
  webSearchMaxUsesHint: '一次请求在必须作答前最多可以搜索多少次。',
}

/**
 * Whether the browser prefers Simplified Chinese.
 * @param language - BCP 47 tag; defaults to `navigator.language`.
 * @returns true for zh* locales.
 */
export function isZh(language = globalThis.navigator?.language ?? 'en'): boolean {
  return language.toLowerCase().startsWith('zh')
}

/**
 * Translate a Models copy key.
 * @param key - dictionary key.
 * @returns localized string.
 */
export function translateModels(key: ModelsCopyKey, language?: string): string {
  return (isZh(language) ? modelsZh : modelsEn)[key]
}

/**
 * Translate a Plugins copy key.
 * @param key - dictionary key.
 * @returns localized string.
 */
export function translatePlugins(key: PluginsCopyKey, language?: string): string {
  return (isZh(language) ? pluginsZh : pluginsEn)[key]
}
/* jscpd:ignore-end */
