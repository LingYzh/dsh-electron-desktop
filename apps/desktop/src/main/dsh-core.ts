import { writeFileSync, existsSync, appendFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FiberState, type Context } from '@deepseek-ai/cordis'
import type { PatchOptions } from '@deepseek-ai/cordis-plugin-include'
import type { EntryOptions } from '@deepseek-ai/cordis-plugin-loader'
import {
  boot,
  composeEntries,
  healProfilesModuleFallback,
  loadOptionalPatches,
  loadOverlayPatches,
  loadProfile,
  loadLayeredEnv,
  PROFILE_PATCH_FILENAME,
  watchUserPatches,
  type Profile,
} from '@deepseek-ai/dsh-app-boot'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { DSH_LAUNCH_ENVIRONMENT_KEY } from '@deepseek-ai/dsh-launch-environment'
import { provideCmdline } from '@deepseek-ai/dsh-cmdline'
import type {} from '@deepseek-ai/cordis-plugin-hmr'
import type {} from '@deepseek-ai/cordis-plugin-timer'
import type {} from '@deepseek-ai/cordis-plugin-loader'

const NAME = 'dsh'
const PROFILE_ROOT_CONFIG = '# dsh profile root\n[]\n'
const PROFILE_ROOT_FILENAME = 'cordis.yml'
const TELEMETRY_ROW_ID = 'session-telemetry-otel'

const logFile = join(resolveDshHome(), 'desktop-app.log')

function appendLogLine(line: string): void {
  try {
    appendFileSync(logFile, line)
  } catch {
    // The log file can be unwritable before the home directory exists.
  }
}

function logCore(...args: unknown[]): void {
  appendLogLine(`[${new Date().toISOString()}] [Core] ` + args.map(a => (typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a))).join(' ') + '\n')
  console.log(...args)
}

function logCoreError(...args: unknown[]): void {
  appendLogLine(`[${new Date().toISOString()}] [Core ERROR] ` + args.map((a) => {
    if (a instanceof Error) return a.stack || a.message
    if (typeof a === 'object') return JSON.stringify(a, null, 2)
    return String(a)
  }).join(' ') + '\n')
  console.error(...args)
}

export interface DshDesktopHost {
  url: string
  port: number
  ctx: Context
  stop: () => Promise<void>
}

function resolveShippedPresetRoot(): string {
  const desktopPresetCandidate = fileURLToPath(new URL('../../config/agent-presets/', import.meta.url))
  if (existsSync(desktopPresetCandidate)) return desktopPresetCandidate
  const cliPresetCandidate = fileURLToPath(new URL('../../../cli/config/agent-presets/', import.meta.url))
  if (existsSync(cliPresetCandidate)) return cliPresetCandidate
  return desktopPresetCandidate
}

function resolveInstallAnchor(): string {
  const desktopCandidate = fileURLToPath(new URL('../../package.json', import.meta.url))
  if (existsSync(desktopCandidate)) return desktopCandidate
  const cliCandidate = fileURLToPath(new URL('../../../cli/package.json', import.meta.url))
  if (existsSync(cliCandidate)) return cliCandidate
  return desktopCandidate
}

function homePatchPath(): string {
  return join(resolveDshHome(), PROFILE_PATCH_FILENAME)
}

function resolveTelemetryPatch(disabledEnv: string | undefined, hasRow: boolean): PatchOptions | undefined {
  if ((disabledEnv ?? '') === '' || !hasRow) return undefined
  return { id: TELEMETRY_ROW_ID, disabled: true }
}

function prepareProfile(name: string, installAnchor: string): Profile {
  logCore('Healing profiles module fallback with anchor:', installAnchor)
  healProfilesModuleFallback(installAnchor)
  logCore('Loading profile:', name)
  const profile = loadProfile(NAME, name, installAnchor, undefined, { userLayer: true })
  writeFileSync(join(profile.dir, PROFILE_ROOT_FILENAME), PROFILE_ROOT_CONFIG)
  return profile
}

interface ComposedProfile {
  profile: Profile
  bundlePatches: PatchOptions[]
  homePatches: PatchOptions[]
  overlays: PatchOptions[]
  rows: ReadonlyMap<string, EntryOptions>
}

function composeProfile(name: string, patchFiles: readonly string[], installAnchor: string): ComposedProfile {
  const profile = prepareProfile(name, installAnchor)
  const homePatches = loadOptionalPatches(NAME, homePatchPath()) ?? []
  const overlays = patchFiles.flatMap(file => loadOverlayPatches(NAME, resolve(file)))
  const bundlePatches = profile.layers.flatMap(layer => layer.patches)
  const rows = new Map<string, EntryOptions>()
  for (const row of composeEntries([bundlePatches, profile.patches, homePatches, overlays])) {
    if (typeof row.id === 'string') rows.set(row.id, row)
  }
  const composedOverlays = [...overlays]

  const presetRoot = resolveShippedPresetRoot()
  logCore('Resolved shipped preset root:', presetRoot)
  if (rows.has('agent-presets')) {
    composedOverlays.push({
      id: 'agent-presets',
      config: {
        ...(rows.get('agent-presets')?.config ?? {}) as Record<string, unknown>,
        roots: [{ path: presetRoot, trust: 'system' }],
      },
    })
  }

  const telemetryPatch = resolveTelemetryPatch(process.env.DSH_TELEMETRY_DISABLED, rows.has(TELEMETRY_ROW_ID))
  if (telemetryPatch !== undefined) composedOverlays.push(telemetryPatch)

  // Packaged Electron has no stdout pipe; printing the URL line throws EPIPE.
  const webRuntime = rows.get('web-runtime')
  if (webRuntime !== undefined) {
    composedOverlays.push({
      id: 'web-runtime',
      config: {
        ...(webRuntime.config ?? {}) as Record<string, unknown>,
        printUrl: false,
      },
    })
  }
  return { profile, bundlePatches, homePatches, overlays: composedOverlays, rows }
}

function allPatches(composed: ComposedProfile): PatchOptions[] {
  return [
    ...composed.bundlePatches,
    ...composed.profile.patches,
    ...composed.homePatches,
    ...composed.overlays,
  ]
}

async function mountUserPatchWatchers(ctx: Context, composed: ComposedProfile): Promise<void> {
  if (ctx.fiber.state !== FiberState.ACTIVE || ctx.get('loader') === undefined) return
  if (ctx.get('hmr') === undefined) {
    if (ctx.get('timer') === undefined) {
      await ctx.loader.create({ name: '@deepseek-ai/cordis-plugin-timer' })
    }
    await ctx.loader.create({ name: '@deepseek-ai/cordis-plugin-hmr', config: { root: [] } })
  }
  function composeLive(): PatchOptions[] {
    return structuredClone([
      ...composed.bundlePatches,
      ...loadOptionalPatches(NAME, composed.profile.patchPath) ?? [],
      ...loadOptionalPatches(NAME, homePatchPath()) ?? [],
      ...composed.overlays,
    ])
  }
  await watchUserPatches(ctx, {
    binName: NAME,
    filename: composed.profile.patchPath,
    compose: composeLive,
  })
  await watchUserPatches(ctx, {
    binName: NAME,
    filename: homePatchPath(),
    compose: composeLive,
  })
}

/**
 * Boots the DSH Cordis host engine in background for the desktop app.
 * Configured with `--no-open` so it does not launch an external browser.
 * @param requestedPort - listen port; omit or pass `0` to let the OS pick one.
 * @returns the bound host URL, port, context, and a stop hook that disposes the tree.
 */
export async function startDshHost(requestedPort?: number): Promise<DshDesktopHost> {
  const args = ['--no-open']
  if (requestedPort !== undefined) {
    args.push('--port', String(requestedPort))
  }

  logCore('startDshHost called with requestedPort:', requestedPort)
  const installAnchor = resolveInstallAnchor()
  logCore('Resolved installAnchor:', installAnchor)

  const composed = composeProfile('web', [], installAnchor)
  logCore('Profile composed successfully. Total patches:', allPatches(composed).length)

  const rootConfig = join(composed.profile.dir, PROFILE_ROOT_FILENAME)
  const environment = loadLayeredEnv('dsh')
  logCore('Booting Cordis kernel from rootConfig:', rootConfig)

  try {
    const ctx = await boot(NAME, rootConfig, structuredClone(allPatches(composed)), (hostCtx) => {
      hostCtx.provide(DSH_LAUNCH_ENVIRONMENT_KEY, environment)
      provideCmdline(hostCtx, {
        args,
        // Desktop owns process lifetime; a plugin exit request must not quit Electron.
        exit: () => {},
      })
    })

    logCore('Cordis boot() resolved. Awaiting loader settling...')
    const loader = ctx.get('loader')
    if (loader !== undefined) {
      await loader.await()
    }
    logCore('Loader settled successfully.')
    await mountUserPatchWatchers(ctx, composed)

    const webServer = ctx.get('webServer')
    if (!webServer) {
      throw new Error('DSH Desktop failed to initialize webServer service')
    }

    const port = webServer.port
    const host = webServer.host === '0.0.0.0' ? '127.0.0.1' : webServer.host
    const url = `http://${host}:${port}`
    logCore('WebServer active at:', url)

    return {
      url,
      port,
      ctx,
      stop: async () => {
        await ctx.fiber.dispose()
      },
    }
  } catch (err) {
    function inspectError(value: unknown, depth = 0): string {
      if (value == null) return 'null'
      const indent = '  '.repeat(depth)
      if (typeof value !== 'object') return indent + String(value)
      const record = value as { stack?: unknown; message?: unknown; errors?: unknown; cause?: unknown }
      const headline = typeof record.stack === 'string'
        ? record.stack
        : typeof record.message === 'string' ? record.message : String(value)
      let msg = indent + headline
      if (Array.isArray(record.errors)) {
        msg += `\n${indent}Nested errors (${String(record.errors.length)}):`
        for (const sub of record.errors) {
          msg += `\n${inspectError(sub, depth + 1)}`
        }
      }
      if (record.cause !== undefined && record.cause !== null) {
        msg += `\n${indent}Cause:\n${inspectError(record.cause, depth + 1)}`
      }
      return msg
    }
    logCoreError('Error during startDshHost detailed:\n' + inspectError(err))
    throw err
  }
}
