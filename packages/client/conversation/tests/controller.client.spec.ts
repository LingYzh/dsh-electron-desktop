// @vitest-environment jsdom
import type { SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import type { ISessions, IWorkspaces, SessionFace } from '@deepseek-ai/dsh-client-runtime/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConversationController } from '../src/client/controller.ts'

const FIRST_SESSION = 'session-first' as SessionId
const SECOND_SESSION = 'session-second' as SessionId

function createHarness() {
  const prompt = vi.fn().mockResolvedValue({ ok: true, value: undefined })
  const command = vi.fn().mockResolvedValue({ ok: true, value: { matched: true } })
  const cancel = vi.fn().mockResolvedValue({ ok: true, value: undefined })
  const loadOlder = vi.fn().mockResolvedValue(undefined)
  const session = {
    prompt,
    command,
    cancel,
    loadOlder,
  } as unknown as SessionFace
  const sessions = {
    binding: vi.fn(() => ({ session })),
  } as unknown as ISessions
  const workspaces = {} as IWorkspaces
  return { controller: new ConversationController(sessions, workspaces), prompt, command, cancel, loadOlder }
}

describe('ConversationController', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('publishes stable faces and isolates drafts by session', () => {
    const { controller } = createHarness()
    const face = controller.face(FIRST_SESSION)
    const listener = vi.fn()
    const unsubscribe = face.subscribe(listener)

    controller.setDraft(FIRST_SESSION, 'first draft')
    controller.setDraft(SECOND_SESSION, 'second draft')

    expect(controller.face(FIRST_SESSION)).toBe(face)
    expect(face.getSnapshot().draft).toBe('first draft')
    expect(controller.face(SECOND_SESSION).getSnapshot().draft).toBe('second draft')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    controller.setDraft(FIRST_SESSION, 'changed')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('sends a text prompt and clears only the accepted session', async () => {
    const { controller, prompt } = createHarness()
    controller.setDraft(FIRST_SESSION, '  hello  ')
    controller.setDraft(SECOND_SESSION, 'keep me')

    await expect(controller.submit(FIRST_SESSION, 'queue')).resolves.toBe('accepted')

    expect(prompt).toHaveBeenCalledWith([{ type: 'text', text: 'hello' }], 'queue')
    expect(controller.face(FIRST_SESSION).getSnapshot().draft).toBe('')
    expect(controller.face(SECOND_SESSION).getSnapshot().draft).toBe('keep me')
  })

  it('retains the draft and reports the Host error after a rejected prompt', async () => {
    const { controller, prompt } = createHarness()
    prompt.mockResolvedValueOnce({
      ok: false,
      error: { code: 'cancelled', message: 'not admitted', details: {} },
    })
    controller.setDraft(FIRST_SESSION, 'retry this')

    await expect(controller.submit(FIRST_SESSION, 'steer')).resolves.toBe('failed')

    expect(controller.face(FIRST_SESSION).getSnapshot()).toMatchObject({
      draft: 'retry this',
      submitting: false,
      error: 'not admitted',
    })
  })

  it('sends unmatched slash text as a plain prompt (the skill invocation path)', async () => {
    const { controller, prompt, command } = createHarness()
    command.mockResolvedValueOnce({ ok: true, value: { matched: false } })
    controller.setDraft(FIRST_SESSION, '/unknown')

    await expect(controller.submit(FIRST_SESSION, 'queue')).resolves.toBe('accepted')

    expect(prompt).toHaveBeenCalledWith([{ type: 'text', text: '/unknown' }], 'queue')
    expect(controller.face(FIRST_SESSION).getSnapshot()).toMatchObject({
      draft: '',
      error: null,
    })
  })

  it('serializes accepted image attachments and releases their preview URLs', async () => {
    const { controller, prompt } = createHarness()
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const image = new File([new Uint8Array([1, 2, 3])], 'sample.png', { type: 'image/png' })

    controller.addImages(FIRST_SESSION, [image])
    await expect(controller.submit(FIRST_SESSION, 'queue')).resolves.toBe('accepted')

    expect(createObjectURL).toHaveBeenCalledWith(image)
    expect(prompt).toHaveBeenCalledWith([{
      type: 'image',
      mediaType: 'image/png',
      data: 'AQID',
      name: 'sample.png',
    }], 'queue')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('delegates stop and older-history loading to the session face', async () => {
    const { controller, cancel, loadOlder } = createHarness()

    await controller.stop(FIRST_SESSION)
    await controller.loadOlder(FIRST_SESSION)

    expect(cancel).toHaveBeenCalledTimes(1)
    expect(loadOlder).toHaveBeenCalledTimes(1)
  })
})
