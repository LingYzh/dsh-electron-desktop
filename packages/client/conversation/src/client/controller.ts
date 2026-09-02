import type { PromptContentPart, SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import type { ISessions, IWorkspaces, ObservableSnapshot, SessionFace } from '@deepseek-ai/dsh-client-runtime/client'

/** Browser image retained while a session draft is not yet accepted. */
export interface DraftImage {
  readonly id: string
  readonly file: File
  readonly previewUrl: string
}

/** Session-addressed input state published to Vue or another presentation layer. */
export interface ConversationInputSnapshot {
  readonly draft: string
  readonly images: readonly DraftImage[]
  readonly submitting: boolean
  readonly error: string | null
}

/** Result of a composer submission. */
export type ConversationSubmitResult = 'accepted' | 'empty' | 'failed'

const EMPTY_INPUT: ConversationInputSnapshot = {
  draft: '', images: [], submitting: false, error: null,
}

/**
 * Framework-neutral, session-addressed composer controller.
 * Draft and attachment state survives presentation remounts and session switches.
 */
export class ConversationController {
  private readonly states = new Map<SessionId, ConversationInputSnapshot>()
  private readonly faces = new Map<SessionId, ObservableSnapshot<ConversationInputSnapshot>>()
  private readonly listeners = new Map<SessionId, Set<() => void>>()
  private imageSequence = 0

  /**
     * @param sessions - Runtime session service.
     * @param workspaces - Runtime workspace service.
     */
  constructor(
    private readonly sessions: ISessions,
    readonly workspaces: IWorkspaces,
  ) {}

  /**
     * Return the stable observable input face for a session.
     * @param sessionId - Session whose draft is observed.
     * @returns identity-stable observable face.
     */
  face(sessionId: SessionId): ObservableSnapshot<ConversationInputSnapshot> {
    const existing = this.faces.get(sessionId)
    if (existing !== undefined) return existing
    const face: ObservableSnapshot<ConversationInputSnapshot> = {
      getSnapshot: () => this.states.get(sessionId) ?? EMPTY_INPUT,
      subscribe: (listener) => {
        const listeners = this.listeners.get(sessionId) ?? new Set()
        listeners.add(listener)
        this.listeners.set(sessionId, listeners)
        return () => {
          listeners.delete(listener)
          if (listeners.size === 0) this.listeners.delete(sessionId)
        }
      },
    }
    this.faces.set(sessionId, face)
    return face
  }

  /**
     * Update one session draft.
     * @param sessionId - Session whose draft changes.
     * @param draft - Complete replacement draft text.
     */
  setDraft(sessionId: SessionId, draft: string): void {
    this.update(sessionId, { draft, error: null })
  }

  /**
     * Add image files to one session draft.
     * @param sessionId - Session receiving the images.
     * @param files - Browser image files to retain until submission.
     */
  addImages(sessionId: SessionId, files: readonly File[]): void {
    const accepted = files.filter(file => imageMediaType(file.type) !== undefined)
    if (accepted.length !== files.length) {
      this.update(sessionId, { error: '仅支持 PNG、JPEG、WebP 和 GIF 图片。' })
      return
    }
    const images = accepted.map((file): DraftImage => ({
      id: `draft-image-${++this.imageSequence}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    const current = this.current(sessionId)
    this.update(sessionId, { images: [...current.images, ...images], error: null })
  }

  /**
     * Remove and release one draft image.
     * @param sessionId - Session whose image changes.
     * @param imageId - Controller-assigned draft image identifier.
     */
  removeImage(sessionId: SessionId, imageId: string): void {
    const current = this.current(sessionId)
    const removed = current.images.find(image => image.id === imageId)
    if (removed === undefined) return
    URL.revokeObjectURL(removed.previewUrl)
    this.update(sessionId, { images: current.images.filter(image => image.id !== imageId) })
  }

  /**
     * Stop the active turn for a session.
     * @param sessionId - Session whose active turn is cancelled.
     */
  async stop(sessionId: SessionId): Promise<void> {
    const session = this.requireSession(sessionId)
    const result = await session.cancel()
    if (!result.ok) this.update(sessionId, { error: result.error.message })
  }

  /**
     * Load an older history page for a session.
     * @param sessionId - Session whose preceding history is requested.
     */
  async loadOlder(sessionId: SessionId): Promise<void> {
    await this.requireSession(sessionId).loadOlder()
  }

  /**
     * Submit the current session draft as a command or prompt.
     * @param sessionId - Target session.
     * @param mode - Queue or steer admission.
     * @returns the admission result used by the presentation layer.
     */
  async submit(sessionId: SessionId, mode: 'queue' | 'steer'): Promise<ConversationSubmitResult> {
    const current = this.current(sessionId)
    const text = current.draft.trim()
    if (text === '' && current.images.length === 0) return 'empty'
    const session = this.requireSession(sessionId)
    this.update(sessionId, { submitting: true, error: null })
    try {
      if (text.startsWith('/') && current.images.length === 0) {
        const command = await session.command(text)
        if (!command.ok) {
          this.update(sessionId, { submitting: false, error: command.error.message })
          return 'failed'
        }
        if (command.value.matched) {
          this.states.set(sessionId, EMPTY_INPUT)
          this.emit(sessionId)
          return 'accepted'
        }
        // 未匹配到注册命令：可能是 skill（宿主 pre-step 识别开头的 /name 并注入
        // 技能正文），落入普通 prompt 路径 —— 与 React 输入管线同一语义。
      }
      const images = await Promise.all(current.images.map(serializeImage))
      const content: PromptContentPart[] = [
        ...images,
        ...(text === '' ? [] : [{ type: 'text' as const, text }]),
      ]
      const result = await session.prompt(content, mode)
      if (!result.ok) {
        this.update(sessionId, { submitting: false, error: result.error.message })
        return 'failed'
      }
      for (const image of current.images) URL.revokeObjectURL(image.previewUrl)
      this.states.set(sessionId, EMPTY_INPUT)
      this.emit(sessionId)
      return 'accepted'
    } catch (error) {
      this.update(sessionId, {
        submitting: false,
        error: error instanceof Error ? error.message : String(error),
      })
      return 'failed'
    }
  }

  private current(sessionId: SessionId): ConversationInputSnapshot {
    return this.states.get(sessionId) ?? EMPTY_INPUT
  }

  private update(sessionId: SessionId, patch: Partial<ConversationInputSnapshot>): void {
    this.states.set(sessionId, { ...this.current(sessionId), ...patch })
    this.emit(sessionId)
  }

  private emit(sessionId: SessionId): void {
    for (const listener of this.listeners.get(sessionId) ?? []) listener()
  }

  private requireSession(sessionId: SessionId): SessionFace {
    const session = this.sessions.binding(sessionId)?.session
    if (session === undefined) throw new Error(`conversation: session ${sessionId} is unavailable`)
    return session
  }
}

function imageMediaType(value: string): Extract<PromptContentPart, { type: 'image' }>['mediaType'] | undefined {
  switch (value) {
    case 'image/png':
    case 'image/jpeg':
    case 'image/webp':
    case 'image/gif':
      return value
    default:
      return undefined
  }
}

async function serializeImage(image: DraftImage): Promise<Extract<PromptContentPart, { type: 'image' }>> {
  const mediaType = imageMediaType(image.file.type)
  if (mediaType === undefined) throw new Error(`不支持的图片格式：${image.file.type || image.file.name}`)
  const bytes = new Uint8Array(await image.file.arrayBuffer())
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)))
  }
  return {
    type: 'image',
    mediaType,
    data: btoa(chunks.join('')),
    name: image.file.name,
  }
}
