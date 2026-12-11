import { useState } from 'react'
import { SKILLS, SKILL_BY_ID } from '../curriculum/skills'
import { frontier, stateOf, stuckSkills, today, type SkillStatus } from '../engine/mastery'
import { byIsland, byLevel, dailyTotals, daysBetween, helpSummary, NAPLAN_START, readiness, streaks, weeklyAccuracy } from '../state/insights'
import { BarChart, LineChart, ProgressRow } from '../ui/Charts'
import { FactGrid } from '../games/TimesTables'
import { allFacts, knownCount, tableStats, TEACH_ORDER, trickyFacts } from '../engine/tables'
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

function shortDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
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
  const streak = streaks(data.sessions)
  const days = dailyTotals(data.sessions, 28)
  const weeks = weeklyAccuracy(data.sessions, 8)
  const levelsT = byLevel(data.progress)
  const islandsT = byIsland(data.progress)
  const ready = readiness(data.progress)
  const naplanIn = daysBetween(today(), NAPLAN_START)
  const help = helpSummary(data.helpLog, 30)
  const recent = [...data.sessions].slice(-8).reverse()
  const lastDay = data.sessions.at(-1)?.day
  const sinceLast = lastDay ? daysBetween(lastDay, today()) : null
  const secureCount = SKILLS.filter((s) => stateOf(data.progress, s.id).status === 'secure').length
  const name = data.profile?.name ?? 'Your child'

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
    <div className="screen parent pdash">
      <div className="parent-head">
        <button type="button" className="text-btn" onClick={onExit}>← Back to {data.profile?.name ?? 'the app'}</button>
        <h1>{name}’s maths dashboard</h1>
        <p className="muted">
          {sinceLast === null ? 'No sessions yet.' : sinceLast === 0 ? 'Played today.' : `Last played ${sinceLast === 1 ? 'yesterday' : `${sinceLast} days ago`}.`}
          {!data.missions.numberDone && ' Placement Mission 1 hasn’t been done yet, so skills show as not started.'}
        </p>
      </div>

      <div className="kpis">
        <div className="kpi"><strong>{week.length}<small> / {data.settings.weeklyGoal}</small></strong><span>sessions this week</span></div>
        <div className="kpi"><strong>{minutes}</strong><span>minutes this week</span></div>
        <div className="kpi"><strong>{streak.current}<small> {streak.current === 1 ? 'day' : 'days'}</small></strong><span>streak (best {streak.best})</span></div>
        <div className="kpi"><strong>{total ? `${Math.round((correct / total) * 100)}%` : '–'}</strong><span>right first try this week</span></div>
        <div className="kpi"><strong>{secureCount}<small> / {SKILLS.length}</small></strong><span>skills secure</span></div>
      </div>

      <div className="dash-grid">
        <section className="panel readiness">
          <h2>Catching up for Year 5</h2>
          <div className="ready-row">
            <div className="ready-ring" style={{ ['--pct' as string]: `${ready}%` }}><span>{ready}%</span></div>
            <p>of Level 3 and 4 skills are secure. Year 5 starts on Level 5, so <strong>all of Level 4 secure means she has caught up</strong>.</p>
          </div>
          {levelsT.map((t) => <ProgressRow key={t.id} label={t.label + (t.id === '2' ? ' (foundations)' : '')} secure={t.secure} learning={t.learning} total={t.total} />)}
          <p className="legend"><span className="sw secure" /> Secure <span className="sw learning" /> Learning <span className="sw none" /> Not started</p>
          {naplanIn > 0 && (
            <p className="naplan">📅 <strong>NAPLAN Year 5 starts in {naplanIn} days</strong> (10 March 2027). The numeracy test leans heavily on Level 3–4 skills.</p>
          )}
          <p className="muted small">Covers Number and Algebra only for now. Measurement, Space, Statistics and Probability are planned.</p>
        </section>

        <section className="panel">
          <h2>Needs attention</h2>
          {stuck.length === 0 && <p className="muted">Nothing stuck right now. 🎉</p>}
          <ul className="plain attention">
            {stuck.map((id) => {
              const s = SKILL_BY_ID[id]
              return <li key={id}><span className="chip shaky">Stuck</span> <strong>{s.title}</strong><br /><span className="muted">Try at home: {HOME_TIPS[s.island]}</span></li>
            })}
          </ul>
          <h3>Working on now</h3>
          <ul className="plain">
            {working.map((id) => <li key={id}><strong>{SKILL_BY_ID[id].title}</strong> <span className="code">{SKILL_BY_ID[id].code}</span></li>)}
            {working.length === 0 && <li className="muted">Everything in the app is secure.</li>}
          </ul>
          <h3>Help me (last 30 days)</h3>
          {help.count === 0 ? (
            <p className="muted">Not used yet.</p>
          ) : (
            <>
              <p>Used <strong>{help.count}</strong> {help.count === 1 ? 'time' : 'times'}. Most asked about:</p>
              <ul className="plain">
                {help.top.map(([id, n]) => <li key={id}>{SKILL_BY_ID[id]?.title ?? id} <span className="muted">× {n}</span></li>)}
              </ul>
            </>
          )}
        </section>

        <section className="panel">
          <h2>Time practised</h2>
          <p className="muted small">Minutes per day, last 4 weeks. Hover or tap a bar for details.</p>
          <BarChart
            label="Minutes practised per day over the last 28 days"
            unit="min"
            data={days.map((d) => ({ key: d.day, value: d.minutes, tip: `${shortDate(d.day)}: ${d.minutes} min, ${d.sessions} ${d.sessions === 1 ? 'session' : 'sessions'}`, tick: shortDate(d.day) }))}
          />
        </section>

        <section className="panel">
          <h2>Right first try</h2>
          <p className="muted small">Weekly average, last 8 weeks. Under 70% means the work is pitched hard; that's fine while learning.</p>
          <LineChart
            label="Percentage right first try each week over the last 8 weeks"
            data={weeks.map((w) => ({ key: w.start, value: w.pct, tip: w.pct === null ? `Week of ${shortDate(w.start)}: no sessions` : `Week of ${shortDate(w.start)}: ${w.pct}% of ${w.total} questions`, tick: shortDate(w.start) }))}
          />
        </section>

        <section className="panel">
          <h2>Times tables (to 12 × 12)</h2>
          <p><strong>{knownCount(data.tables ?? {})} of {allFacts().length}</strong> facts known. A fact counts as known after quick right answers on 3 different days. The curriculum expects facts to 10 × 10 by the end of Year 4 (VC2M4A02); 11s and 12s are a bonus.</p>
          <FactGrid p={data.tables ?? {}} />
          <p className="legend tt-legend"><span className="sw c-new" /> Not yet <span className="sw c-learning" /> Learning <span className="sw c-tricky" /> Tricky <span className="sw c-known" /> Known <span className="sw c-star" /> Super fast</p>
          {trickyFacts(data.tables ?? {}).length > 0 && (
            <p>Trickiest right now: {trickyFacts(data.tables ?? {}).map((k) => k.replace('x', ' × ')).join(', ')}. Quiz these in the car or at dinner.</p>
          )}
          <div className="tt-mini">
            {TEACH_ORDER.map((t) => { const st = tableStats(data.tables ?? {}, t); return <span key={t} className={st.known === st.total ? 'done' : ''}>{t}s {st.known}/{st.total}</span> })}
          </div>
          {data.tablesBest ? <p className="muted small">Best Speed Round: {data.tablesBest} in 60 seconds.</p> : null}
        </section>

        <section className="panel">
          <h2>Islands</h2>
          {islandsT.map((t) => <ProgressRow key={t.id} label={t.label} secure={t.secure} learning={t.learning} total={t.total} />)}
        </section>

        <section className="panel">
          <h2>Recent sessions</h2>
          {recent.length === 0 ? <p className="muted">No sessions yet.</p> : (
            <table className="skills-table recent">
              <thead><tr><th>Day</th><th>Focus</th><th>Score</th><th>Min</th></tr></thead>
              <tbody>
                {recent.map((r, i) => (
                  <tr key={r.at ?? i}>
                    <td>{shortDate(r.day)}</td>
                    <td>{r.focusSkill ? SKILL_BY_ID[r.focusSkill]?.kidTitle ?? r.focusSkill : 'Review'}</td>
                    <td>{r.correct}/{r.total}</td>
                    <td>{r.minutes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <details className="panel">
        <summary><h2>Every skill (Victorian Curriculum Mathematics V2.0)</h2></summary>
        {levels.map((lvl) => (
          <div key={lvl}>
            <h3>Level {lvl}{lvl === 2 ? ' (foundations)' : ''}</h3>
            <table className="skills-table">
              <thead><tr><th>Skill</th><th className="hide-sm">Code</th><th>Status</th><th>Recent</th></tr></thead>
              <tbody>
                {SKILLS.filter((s) => s.level === lvl).map((s) => {
                  const st = stateOf(data.progress, s.id)
                  const last = st.attempts.slice(-10)
                  return (
                    <tr key={s.id}>
                      <td>{s.title}</td>
                      <td className="code hide-sm">{s.code}</td>
                      <td><span className={`chip ${st.status}`}>{STATUS_LABEL[st.status]}{st.placed ? ' (placement)' : ''}</span></td>
                      <td className="muted">{last.length ? `${last.filter((a) => a.correct).length}/${last.length}` : '–'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}
      </details>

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
          <span>Christmas theme</span>
          <select value={data.settings.seasonal ?? 'auto'} onChange={(e) => set({ seasonal: e.target.value as 'auto' | 'on' | 'off' })}>
            <option value="auto">Auto (December to 6 January)</option>
            <option value="on">Always on</option>
            <option value="off">Off</option>
          </select>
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
