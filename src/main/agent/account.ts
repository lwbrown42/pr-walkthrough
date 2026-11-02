import { query, type AccountInfo } from '@anthropic-ai/claude-agent-sdk'
import type { SignInStatus } from '../../shared/types'
import { subscriptionAgentOptions } from './options'

const TIMEOUT_MS = 20_000

export const NOT_SIGNED_IN_MESSAGE =
  'Not signed in to Claude. Run `claude` in Terminal and use /login, then try again.'

/** A prompt that never sends anything: the session starts (and answers control requests) but never calls the model. */
async function* silence(): AsyncGenerator<never> {
  await new Promise<never>(() => {})
  yield* []
}

/** Who the bundled Claude Code is signed in as, from its own login. The app never sees the credential. */
export async function checkSignIn(queryFn: typeof query = query): Promise<SignInStatus> {
  const q = queryFn({ prompt: silence(), options: subscriptionAgentOptions() })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const info = await Promise.race([
      q.accountInfo(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Timed out asking Claude Code who is signed in.')),
          TIMEOUT_MS
        )
      })
    ])
    return toStatus(info)
  } finally {
    clearTimeout(timer)
    q.close()
  }
}

export function toStatus(info: AccountInfo): SignInStatus {
  const plan =
    info.subscriptionType ??
    (info.apiKeySource === '/login managed key' ? 'Anthropic Console' : undefined)
  if (!plan && !info.email) return { signedIn: false, message: NOT_SIGNED_IN_MESSAGE }
  return {
    signedIn: true,
    ...(info.email ? { email: info.email } : {}),
    ...(plan ? { plan } : {})
  }
}
