import type { AccountInfo, query } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it, vi } from 'vitest'
import { checkSignIn, NOT_SIGNED_IN_MESSAGE, toStatus } from '../../../src/main/agent/account'

describe('toStatus', () => {
  it('reports a subscription login with its email and plan', () => {
    expect(toStatus({ email: 'a@b.c', subscriptionType: 'Claude Max' })).toEqual({
      signedIn: true,
      email: 'a@b.c',
      plan: 'Claude Max'
    })
  })

  it('names a Console login, which bills the API', () => {
    expect(toStatus({ email: 'a@b.c', apiKeySource: '/login managed key' })).toEqual({
      signedIn: true,
      email: 'a@b.c',
      plan: 'Anthropic Console'
    })
  })

  it('is not signed in when Claude Code reports no account', () => {
    expect(toStatus({ tokenSource: 'none', apiProvider: 'firstParty' })).toEqual({
      signedIn: false,
      message: NOT_SIGNED_IN_MESSAGE
    })
  })
})

describe('checkSignIn', () => {
  const fakeQuery = (
    accountInfo: () => Promise<AccountInfo>
  ): { fn: typeof query; close: ReturnType<typeof vi.fn> } => {
    const close = vi.fn()
    const fn = vi.fn(() => ({ accountInfo, close })) as unknown as typeof query
    return { fn, close }
  }

  it('asks the session for its account and closes it', async () => {
    const q = fakeQuery(async () => ({ subscriptionType: 'Claude Pro' }))
    expect(await checkSignIn(q.fn)).toEqual({ signedIn: true, plan: 'Claude Pro' })
    expect(q.close).toHaveBeenCalled()
    const opts = vi.mocked(q.fn).mock.calls[0][0].options!
    expect(opts.tools).toEqual([])
    expect(opts.env).not.toHaveProperty('ANTHROPIC_API_KEY')
  })

  it('closes the session when the check fails', async () => {
    const q = fakeQuery(async () => {
      throw new Error('exited')
    })
    await expect(checkSignIn(q.fn)).rejects.toThrow('exited')
    expect(q.close).toHaveBeenCalled()
  })
})
