import { useState } from 'react'
import { COMPANIONS, update } from '../state/store'

export function Onboarding() {
  const [name, setName] = useState('Millie')
  const [companion, setCompanion] = useState(COMPANIONS[0].id)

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
    </div>
  )
}
