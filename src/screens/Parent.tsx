import { useState } from 'react'
import { SKILLS } from '../curriculum/skills'
import { frontier, stateOf, stuckSkills, type SkillStatus } from '../engine/mastery'
import { resetAll, sessionsThisWeek, update, useData, type AppData } from '../state/store'
import { NumberPad } from '../ui/Inputs'
import { SyncPanel } from './SyncPanel'
import { stopSync } from '../state/sync'

const STATUS_LABEL: Record<SkillStatus, string> = { secure: 'Secure', learning: 'Learning', shaky: 'Shaky', new: 'Not started' }

const HOME_TIPS: Record<string, string> = {
  facts: 'Play quick-fire facts in the car or at dinner, 2 minutes at a time.',
  'place-value': 'Read big numbers together from signs, prices and house numbers.',
  strategies: 'Ask her to explain how she worked one out. Talking it through builds strategies.',
  fractions: 'Cut food into equal parts together and name the fractions.',
  money: 'Let her pay with cash at the shop and work out the change.',
}

function PinGate({ data, onOk }: { data: AppData; onOk: () => void }) {
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState('')
  const setting = data.settings.pin === null

  const submit = () => {
    if (pin.length !== 4) return setError('Use 4 digits.')
    if (setting) {
      if (first === null) {
        setFirst(pin)
        setPin('')
        setError('')
        return
      }
      if (pin !== first) {
        setFirst(null)
        setPin('')
        return setError("Those didn't match. Start again.")
      }
      update((d) => ({ ...d, settings: { ...d.settings, pin }, settingsAt: Date.now() }))
      return onOk()
    }
    if (pin === data.settings.pin) onOk()
    else {
      setPin('')
      setError('Wrong PIN.')
    }
  }

  return (
    <div className="screen center">
      <h1 className="big-title">🔒 Grown-ups only</h1>
      <p className="lead">{setting ? (first === null ? 'Choose a 4-digit parent PIN.' : 'Type the PIN again to confirm.') : 'Enter the parent PIN.'}</p>
      <NumberPad value={'•'.repeat(pin.length)} onChange={(v) => setPin(v.length < pin.length ? pin.slice(0, v.length) : (pin + v.slice(-1)).slice(0, 4))} onSubmit={submit} />
      {error && <p className="feedback bad">{error}</p>}
    </div>
  )
}

export function Parent({ onExit }: { onExit: () => void }) {
  const data = useData()
  const [ok, setOk] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  if (!ok) {
    return (
      <div>
        <button type="button" className="text-btn back" onClick={onExit}>← Back</button>
        <PinGate data={data} onOk={() => setOk(true)} />
      </div>
    )
  }

  const week = sessionsThisWeek(data)
  const minutes = week.reduce((a, s) => a + s.minutes, 0)
  const correct = week.reduce((a, s) => a + s.correct, 0)
  const total = week.reduce((a, s) => a + s.total, 0)
  const stuck = stuckSkills(data.progress)
  const working = frontier(data.progress, 3)

  const levels = [2, 3, 4] as const
  const set = (patch: Partial<AppData['settings']>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch }, settingsAt: Date.now() }))

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `maths-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  return (
    <div className="screen parent">
      <div className="parent-head">
        <button type="button" className="text-btn" onClick={onExit}>← Back to {data.profile?.name ?? 'the app'}</button>
        <h1>Parent view</h1>
      </div>

      <section className="panel">
        <h2>This week</h2>
        <div className="kpis">
          <div className="kpi"><strong>{week.length} / {data.settings.weeklyGoal}</strong><span>sessions</span></div>
          <div className="kpi"><strong>{minutes}</strong><span>minutes</span></div>
          <div className="kpi"><strong>{total ? Math.round((correct / total) * 100) : 0}%</strong><span>right first try</span></div>
          <div className="kpi"><strong>{SKILLS.filter((s) => stateOf(data.progress, s.id).status === 'secure').length} / {SKILLS.length}</strong><span>skills secure</span></div>
        </div>
        {!data.missions.numberDone && <p className="muted">Placement Mission 1 hasn't been done yet, so all skills show as not started.</p>}
      </section>

      <section className="panel">
        <h2>Working on now</h2>
        <ul className="plain">
          {working.map((id) => {
            const s = SKILLS.find((k) => k.id === id)!
            return <li key={id}><strong>{s.title}</strong> <span className="code">{s.code}</span></li>
          })}
        </ul>
        {stuck.length > 0 && (
          <>
            <h3>Needs a hand</h3>
            <ul className="plain">
              {stuck.map((id) => {
                const s = SKILLS.find((k) => k.id === id)!
                return <li key={id}><strong>{s.title}</strong> <span className="code">{s.code}</span><br /><span className="muted">Tip: {HOME_TIPS[s.island]}</span></li>
              })}
            </ul>
          </>
        )}
      </section>

      <section className="panel">
        <h2>Curriculum progress (Victorian Curriculum Mathematics V2.0)</h2>
        {levels.map((lvl) => (
          <div key={lvl}>
            <h3>Level {lvl}{lvl === 2 ? ' (foundations)' : ''}</h3>
            <table className="skills-table">
              <thead><tr><th>Skill</th><th>Code</th><th>Status</th><th>Recent</th></tr></thead>
              <tbody>
                {SKILLS.filter((s) => s.level === lvl).map((s) => {
                  const st = stateOf(data.progress, s.id)
                  const last = st.attempts.slice(-10)
                  return (
                    <tr key={s.id}>
                      <td>{s.title}</td>
                      <td className="code">{s.code}</td>
                      <td><span className={`chip ${st.status}`}>{STATUS_LABEL[st.status]}{st.placed ? ' (placement)' : ''}</span></td>
                      <td className="muted">{last.length ? `${last.filter((a) => a.correct).length}/${last.length}` : '–'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <SyncPanel />

      <section className="panel">
        <h2>Settings</h2>
        <label className="setting">
          <span>Weekly goal (sessions)</span>
          <select value={data.settings.weeklyGoal} onChange={(e) => set({ weeklyGoal: Number(e.target.value) })}>
            {[3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="setting">
          <span>Read questions aloud automatically</span>
          <input type="checkbox" checked={data.settings.readAloud} onChange={(e) => set({ readAloud: e.target.checked })} />
        </label>
        <label className="setting">
          <span>Timer in Fact Dash (off = relaxed mode)</span>
          <input type="checkbox" checked={data.settings.timedGames} onChange={(e) => set({ timedGames: e.target.checked })} />
        </label>
        <div className="setting-actions">
          <button type="button" className="small-btn" onClick={() => update((d) => ({ ...d, missions: { numberDone: false, factsDone: false } }))}>Re-run placement missions</button>
          <button type="button" className="small-btn" onClick={exportData}>Download progress backup</button>
          <button type="button" className="small-btn" onClick={() => set({ pin: null })}>Change PIN</button>
          {confirmReset ? (
            <button type="button" className="small-btn danger" onClick={() => { stopSync(); resetAll(); onExit() }}>Yes, erase everything</button>
          ) : (
            <button type="button" className="small-btn danger" onClick={() => setConfirmReset(true)}>Reset all progress…</button>
          )}
        </div>
      </section>
    </div>
  )
}
