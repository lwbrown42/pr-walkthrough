import { useEffect, useState } from 'react'
import type { PublicSettings } from '../../../shared/api'
import type { AuthMode, SignInStatus } from '../../../shared/types'

interface Props {
  settings: PublicSettings
  onSaved: () => void
  onCancel?: () => void
}

export default function Setup({ settings, onSaved, onCancel }: Props): React.JSX.Element {
  const [authMode, setAuthMode] = useState<AuthMode>(settings.authMode)
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(settings.model)
  const [chatModel, setChatModel] = useState(settings.chatModel)
  const [maxTurns, setMaxTurns] = useState(String(settings.maxTurns))
  const [maxBudgetUsd, setMaxBudgetUsd] = useState(String(settings.maxBudgetUsd))
  const [error, setError] = useState<string>()
  const subscription = authMode === 'subscription'
  // A saved subscription is checked on open, so the check starts out in progress.
  const [signIn, setSignIn] = useState<
    SignInStatus | { checking: true } | { failed: string } | undefined
  >(settings.authMode === 'subscription' ? { checking: true } : undefined)
  const canSave = subscription || apiKey.trim() !== '' || settings.hasApiKey

  const runCheck = (): void => {
    window.api
      .checkSignIn()
      .then((r) => setSignIn('error' in r ? { failed: r.error.message } : r))
      .catch((e: unknown) => setSignIn({ failed: e instanceof Error ? e.message : String(e) }))
  }

  const checkSignIn = (): void => {
    setSignIn({ checking: true })
    runCheck()
  }

  const chooseSubscription = (): void => {
    setAuthMode('subscription')
    // Check as soon as subscription is chosen, so a missing login shows before Save.
    if (signIn === undefined) checkSignIn()
  }

  useEffect(() => {
    if (settings.authMode === 'subscription') runCheck()
    // Only on open; later checks come from the controls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const turns = Number(maxTurns)
    const budget = Number(maxBudgetUsd)
    if (model.trim() === '') return setError('Model is required.')
    if (chatModel.trim() === '') return setError('Chat model is required.')
    if (maxTurns.trim() === '' || !Number.isInteger(turns) || turns <= 0)
      return setError('Max turns must be a positive whole number.')
    if (maxBudgetUsd.trim() === '' || !Number.isFinite(budget) || budget <= 0)
      return setError('Max budget must be a positive number.')
    setError(undefined)
    const patch: Parameters<typeof window.api.saveSettings>[0] = {
      authMode,
      model: model.trim(),
      chatModel: chatModel.trim(),
      maxTurns: turns,
      maxBudgetUsd: budget
    }
    if (apiKey.trim() !== '') patch.apiKey = apiKey.trim()
    try {
      await window.api.saveSettings(patch)
    } catch (err) {
      return setError(err instanceof Error ? err.message : String(err))
    }
    onSaved()
  }

  return (
    <form className="screen" onSubmit={save}>
      <h1>Settings</h1>
      <fieldset className="auth-mode">
        <legend>Use Claude through</legend>
        <label className="choice">
          <input
            type="radio"
            name="authMode"
            checked={subscription}
            onChange={chooseSubscription}
          />
          My Claude subscription
        </label>
        <label className="choice">
          <input
            type="radio"
            name="authMode"
            checked={!subscription}
            onChange={() => setAuthMode('apiKey')}
          />
          An Anthropic API key
        </label>
      </fieldset>
      {subscription ? (
        <div className="sign-in" aria-live="polite">
          <p className="muted">
            Runs use the Claude Code login on this Mac and count against your plan&apos;s limits. To
            sign in, run <code>claude</code> in Terminal and use <code>/login</code>.
          </p>
          <div className="row">
            <span>{signInLabel(signIn)}</span>
            <button
              type="button"
              className="secondary"
              onClick={checkSignIn}
              disabled={signIn !== undefined && 'checking' in signIn}
            >
              Check sign-in
            </button>
          </div>
        </div>
      ) : (
        <label>
          Anthropic API key
          <input
            type="password"
            value={apiKey}
            placeholder={settings.hasApiKey ? 'Saved — leave blank to keep' : 'sk-ant-…'}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </label>
      )}
      <label>
        Model
        <input value={model} onChange={(e) => setModel(e.target.value)} />
      </label>
      <label>
        Chat model
        <input value={chatModel} onChange={(e) => setChatModel(e.target.value)} />
      </label>
      <label>
        Max turns
        <input
          type="number"
          min={1}
          value={maxTurns}
          onChange={(e) => setMaxTurns(e.target.value)}
        />
      </label>
      <label>
        {subscription ? 'Max usage per run (API-equivalent USD)' : 'Max budget (USD)'}
        <input
          type="number"
          min={0}
          step="0.5"
          value={maxBudgetUsd}
          onChange={(e) => setMaxBudgetUsd(e.target.value)}
        />
      </label>
      {error && (
        <div className="error" role="alert">
          <p>{error}</p>
        </div>
      )}
      <div className="row">
        <button type="submit" disabled={!canSave}>
          Save
        </button>
        {onCancel && (
          <button type="button" className="link" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

function signInLabel(
  s: SignInStatus | { checking: true } | { failed: string } | undefined
): string {
  if (!s) return ''
  if ('checking' in s) return 'Checking…'
  if ('failed' in s) return `Couldn't check: ${s.failed}`
  if (!s.signedIn) return s.message
  const who = [s.email, s.plan].filter(Boolean).join(' · ')
  return who ? `Signed in as ${who}` : 'Signed in'
}
