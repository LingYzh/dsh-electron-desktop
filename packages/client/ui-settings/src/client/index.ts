/**
 * Settings domain base plugin, browser half. Provides `ctx.settingsScope`, the
 * settings-namespace scope service every preference row binds its durable
 * section through, and owns the one `settings.describe` reader in the browser:
 * the describe mirror, whose invalidation subscriptions
 * (`settings/document-updated`, `connection/reset`) live here so every derived
 * surface refreshes from a single wire read. It depends on no `ui-*`
 * presentation package, so any feature that owns a preference can reach it:
 * the settings SHELL — the `sidebar.settings` occupant, its navigation, and
 * the chrome — lives in ui-settings-general, because a shell dependency on
 * ui-sidebar would close a reference cycle through ui-layout and ui-theme.
 * Export discipline: packages/client/AGENTS.md.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-api-remotes/client'
// Type-only pair supplying `$on` and its key face without dragging a build
// artifact into the Host graph (rationale beside the same pair in
// settings-scope.ts).
import type {} from '@deepseek-ai/dsh-api-remotes/types'
import type {} from '@deepseek-ai/dsh-settings/types'
import { SettingsSchemaService } from './schema.ts'
import { SettingsScopeBinder } from './settings-scope.ts'
import { SettingsDescribeMirror } from './settings-mirror.ts'
import { createSettingsSchemaOperations } from './schema-operations.ts'
import { ModelsSettingsStore } from './models-store.ts'
import { createPluginsSettings, type PluginsSettings } from './plugins-settings.ts'

export type {
  SettingsGeneralItemOwnerProps, SettingsHeaderOwnerProps, SettingsOnboardingOwnerProps,
  SettingsPluginsTabOwnerProps, SettingsSectionOwnerProps, SettingsTriggerOwnerProps,
} from './contract/slots.ts'
export type { SettingsScopeController, SettingsScopeBinder } from './settings-scope.ts'
export type { SettingsSchemaService } from './schema.ts'
export type { SchemaNode } from './schema.ts'
export type { SettingsDescribeFace, SettingsDescribeView, SettingsMirrorSnapshot } from './settings-mirror.ts'
export type { SettingsSchemaOperations } from './schema-operations.ts'
export { createSettingsSchemaOperations } from './schema-operations.ts'
export {
  ModelsSettingsStore, deriveKeyRef, messageOf, onboardingReadiness, protocolChoices,
  providerUsable,
} from './models-store.ts'
export type { ModelsSettingsState, OnboardingReadiness, ProviderRow } from './models-store.ts'
export { apiKeyFailure } from './api-key.ts'
export type { ApiKeyFailureKey } from './api-key.ts'
export type { PluginsSettings } from './plugins-settings.ts'
export {
  AGENT_LOOP_NS, SHELL_NS, WEB_SEARCH_NS, createPluginsSettings,
} from './plugins-settings.ts'
export type {
  AgentLoopCardFace, AgentLoopCardState, AgentLoopSettings,
} from './agent-loop-card-controller.ts'
export type { BashCardFace, BashCardState, BashSettings } from './bash-card-controller.ts'
export type {
  WebSearchCardFace, WebSearchCardState, WebSearchSettings,
} from './web-search-card-controller.ts'
export type {
  CardActions, CardFieldSpec, CardFieldState, CardSecretSpec, CardShell,
} from './card-form.ts'

/**
 * Required services: the wire handle for the mirror's reads and the forwarded
 * settings invalidation the mirror refreshes on.
 */
export const inject = ['connection', 'remote']

/**
 * Provide the settings-namespace scope service over one shared describe
 * mirror, and keep that mirror fresh on the two signals that can move the
 * settings document: a document commit and a (re)connect.
 *
 * Constructing the service in this plugin's fiber keeps its traced methods
 * bound to each consuming plugin's context.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  const schema = new SettingsSchemaService(ctx)
  const connection = ctx.get('connection') as ConnectionHandle
  const mirror = new SettingsDescribeMirror(
    connection.api,
    connection.isLoopback ? 'host' : 'memory',
  )
  ctx.effect(() => {
    const disposers = [
      (ctx.get('remote') as ClientContext['remote']).$on('settings/document-updated', () => { void mirror.load() }),
      ctx.on('connection/reset', () => { void mirror.load() }),
    ]
    // The first connection also emits connection/reset, so startup normally
    // costs two reads (budgeted in startup-rpc-budget.e2e.ts). The in-flight
    // fold does not merge them into one; it guarantees at most one pending
    // read at a time and that no invalidation arriving mid-read is lost.
    void mirror.ensure()
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-settings: describe mirror invalidations')
  const settingsScope = new SettingsScopeBinder(ctx, { mirror, schema })
  const schemaOps = createSettingsSchemaOperations(schema)
  const modelsSettings = new ModelsSettingsStore(connection.api, schemaOps, settingsScope.describe())
  ctx.effect(() => {
    const refreshModels = (): void => {
      if (modelsSettings.store.getSnapshot().status === 'idle') return
      void modelsSettings.load()
    }
    const remote = ctx.get('remote') as ClientContext['remote']
    const disposers = [
      remote.$on('settings/document-updated', refreshModels),
      remote.$on('credentials/reference-updated', refreshModels),
      remote.$on('llm/adapters-updated', refreshModels),
      ctx.on('connection/reset', refreshModels),
    ]
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-settings: models join invalidations')
  const pluginsSettings = createPluginsSettings(settingsScope, connection.api)
  ctx.effect(
    () => (ctx.get('remote') as ClientContext['remote'])
      .$on('credentials/reference-updated', (ref) => { pluginsSettings.webSearch.refreshCredential(ref) }),
    'ui-settings: plugin credential invalidations',
  )
  ctx.provide('modelsSettings', modelsSettings)
  ctx.provide('pluginsSettings', pluginsSettings)
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Shared Models page join (directory × namespaces × credentials). */
    modelsSettings: ModelsSettingsStore
    /** Shipped configurable-plugin card controllers. */
    pluginsSettings: PluginsSettings
  }
}
