import { useState } from 'react'
import { COMPANIONS, update } from '../state/store'
import { linkDevice, normaliseCode, useSync } from '../state/sync'

export function Onboarding() {
  const [name, setName] = useState('Millie')
  const [companion, setCompanion] = useState(COMPANIONS[0].id)
  const [linking, setLinking] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const sync = useSync()

  if (linking) {
    return (
      <div className="screen center onboarding">
        <h1 className="big-title">Link this device 🔗</h1>
        <p className="lead">Enter the family code from Grown-ups → Sync on the other device.</p>
        <input className="code-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
        {(error || sync.status === 'error' || sync.status === 'unavailable') && <p className="feedback bad">{error || sync.message}</p>}
        <button
          type="button"
          className="big-btn"
          disabled={sync.status === 'syncing'}
          onClick={async () => {
            if (!normaliseCode(code)) return setError('That code should be 16 letters and numbers.')
            setError('')
            await linkDevice(code)
          }}
        >
          {sync.status === 'syncing' ? 'Linking…' : 'Link'}
        </button>
        <button type="button" className="text-btn" onClick={() => setLinking(false)}>Back</button>
      </div>
    )
  }

  return (
    <div className="screen center onboarding">
      <h1 className="big-title">Welcome, explorer! 🗺️</h1>
      <p className="lead">Five islands full of maths adventures are waiting. First, who's exploring?</p>

      <label className="field">
        <span>Your name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" />
      </label>

      <p className="lead small">Pick a buddy to explore with:</p>
      <div className="companion-pick">
        {COMPANIONS.map((c) => (
          <button key={c.id} type="button" className={`companion-card ${companion === c.id ? 'selected' : ''}`} onClick={() => setCompanion(c.id)}>
            <span className="companion-emoji">{c.emoji}</span>
            <span>{c.name}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="big-btn"
        disabled={!name.trim()}
        onClick={() => update((d) => ({ ...d, profile: { name: name.trim(), companion } }))}
      >
        Let's go! ➜
      </button>
      <button type="button" className="text-btn" onClick={() => setLinking(true)}>Already playing on another device? Link it</button>
    </div>
  )
}
