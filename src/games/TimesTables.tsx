import { useEffect, useRef, useState } from 'react'
import { defaultRng } from '../engine/rng'
import {
  allFacts, buildTablesRound, currentTable, factKey, isKnown, knownCount, MAX, recordFact, speedPool,
  stateOfFact, TABLE_TIPS, tableStats, TEACH_ORDER, type FactQ, type TablesProgress,
} from '../engine/tables'
import { companionOf, getData, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { NumberPad } from '../ui/Inputs'
import { ConfettiSweep, SadCows } from '../ui/Reactions'
import { speak } from '../ui/speech'

type View = { kind: 'home' } | { kind: 'learn'; t: number } | { kind: 'practice'; t: number } | { kind: 'speed' }

function cellClass(p: TablesProgress, a: number, b: number): string {
  const s = stateOfFact(p, a, b)
  if (!s) return 'c-new'
  if (s.box >= 5) return 'c-star'
  if (isKnown(s)) return 'c-known'
  return s.wrong > s.right ? 'c-tricky' : 'c-learning'
}

export function FactGrid({ p, highlight, onRow }: { p: TablesProgress; highlight?: number; onRow?: (t: number) => void }) {
  const n = Array.from({ length: MAX }, (_, i) => i + 1)
  return (
    <div className="fact-grid" role="table" aria-label="Times tables grid">
      <div className="fg-cell fg-head">×</div>
      {n.map((b) => <div key={b} className="fg-cell fg-head">{b}</div>)}
      {n.map((a) => (
        <div key={a} style={{ display: 'contents' }}>
          <button type="button" className={`fg-cell fg-head fg-row ${highlight === a ? 'hl' : ''}`} onClick={() => onRow?.(a)} aria-label={`Open the ${a} times table`}>{a}</button>
          {n.map((b) => (
            <div key={b} className={`fg-cell ${cellClass(p, a, b)} ${highlight === a || highlight === b ? 'hl' : ''}`} title={`${a} × ${b} = ${a * b}`}>
              {isKnown(stateOfFact(p, a, b)) ? a * b : ''}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function Home({ go, onExit }: { go: (v: View) => void; onExit: () => void }) {
  const data = useData()
  const p = data.tables ?? {}
  const focus = currentTable(p)
  const known = knownCount(p)
  return (
    <div className="screen tt">
      <button type="button" className="text-btn back" onClick={onExit}>← Map</button>
      <h1 className="big-title">✖️ Times Tables</h1>
      <p className="lead">{known} of {allFacts().length} facts known {known === allFacts().length ? '🏆' : ''}</p>
      <div className="tt-actions">
        <button type="button" className="hero-card" onClick={() => go({ kind: 'practice', t: focus })}>
          <span className="hero-emoji">🎯</span>
          <span className="hero-text"><strong>Today’s practice</strong><span>Focus: {TABLE_TIPS[focus].title} + facts to review</span></span>
          <span className="hero-go">➜</span>
        </button>
        <button type="button" className="game-card speed-card" onClick={() => go({ kind: 'speed' })}>
          <span className="game-emoji">⏱️</span>
          <strong>60-second Speed Round</strong>
          <span className="muted small">Best: {data.tablesBest ?? 0}</span>
        </button>
      </div>
      <h2 className="section-title">Pick a table</h2>
      <div className="table-chips">
        {TEACH_ORDER.map((t) => {
          const st = tableStats(p, t)
          return (
            <button key={t} type="button" className={`table-chip ${t === focus ? 'focus' : ''} ${st.known === st.total ? 'done' : ''}`} onClick={() => go({ kind: 'learn', t })}>
              <strong>{t}s</strong>
              <span className="chip-bar"><span style={{ width: `${(st.known / st.total) * 100}%` }} /></span>
              <span className="small muted">{st.known}/{st.total}</span>
            </button>
          )
        })}
      </div>
      <h2 className="section-title">Your times tables map</h2>
      <FactGrid p={p} onRow={(t) => go({ kind: 'learn', t })} />
      <p className="legend tt-legend"><span className="sw c-new" /> Not yet <span className="sw c-learning" /> Learning <span className="sw c-tricky" /> Tricky <span className="sw c-known" /> Known <span className="sw c-star" /> Super fast</p>
    </div>
  )
}

function Learn({ t, go }: { t: number; go: (v: View) => void }) {
  const tip = TABLE_TIPS[t]
  const [shown, setShown] = useState(0)
  const p = useData().tables ?? {}
  useEffect(() => {
    if (shown > 0 && shown <= MAX) speak(`${t} times ${shown} is ${t * shown}`)
  }, [shown, t])
  return (
    <div className="screen tt">
      <button type="button" className="text-btn back" onClick={() => go({ kind: 'home' })}>← Times tables</button>
      <h1 className="big-title">{tip.title}</h1>
      <div className="tip-card">
        <p className="tip-main">💡 {tip.tip}</p>
        <p className="tip-example">{tip.example}</p>
        <button type="button" className="icon-btn" aria-label="Read the tip" onClick={() => speak(`${tip.tip} For example, ${tip.example}`)}>🔊</button>
      </div>
      <p className="muted">Tap “Next” to count up the {t}s together, then practise.</p>
      <ol className="skip-list">
        {Array.from({ length: MAX }, (_, i) => i + 1).map((b) => (
          <li key={b} className={`${b <= shown ? 'on' : ''} ${isKnown(stateOfFact(p, t, b)) ? 'known' : ''}`}>
            <span>{t} × {b} =</span> <strong>{b <= shown ? t * b : '?'}</strong>
          </li>
        ))}
      </ol>
      <div className="sheet-actions">
        {shown < MAX ? (
          <>
            <button type="button" className="big-btn" onClick={() => setShown((s) => s + 1)}>Next ➜</button>
            <button type="button" className="small-btn" onClick={() => setShown(MAX)}>Show all</button>
          </>
        ) : (
          <button type="button" className="big-btn" onClick={() => go({ kind: 'practice', t })}>🎯 Practise the {t}s</button>
        )}
      </div>
    </div>
  )
}

function promptOf(q: FactQ): { text: string; answer: number } {
  return q.divide ? { text: `${q.a * q.b} ÷ ${q.b} = ?`, answer: q.a } : { text: `${q.a} × ${q.b} = ?`, answer: q.a * q.b }
}

function Practice({ t, go }: { t: number; go: (v: View) => void }) {
  const [round] = useState(() => buildTablesRound(getData().tables ?? {}, defaultRng, t))
  const [knownBefore] = useState(() => knownCount(getData().tables ?? {}))
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<null | { ok: boolean }>(null)
  const [score, setScore] = useState(0)
  const [burst, setBurst] = useState(0)
  const asked = useRef(0)
  const q = round[i]
  const buddy = companionOf(getData())

  useEffect(() => {
    asked.current = performance.now()
  }, [i])

  if (!q) {
    const knownNow = knownCount(getData().tables ?? {})
    return (
      <div className="screen center tt">
        <Confetti count={80} />
        <h1 className="big-title">{buddy.emoji} Round done!</h1>
        <p className="lead">{score} out of {round.length} right.</p>
        {knownNow > knownBefore && <p className="lead">🌟 {knownNow - knownBefore} new {knownNow - knownBefore === 1 ? 'fact' : 'facts'} learned!</p>}
        <p className="muted">Facts count as known after quick right answers on three different days.</p>
        <button type="button" className="big-btn" onClick={() => go({ kind: 'home' })}>Back to times tables</button>
      </div>
    )
  }

  const { text, answer } = promptOf(q)
  const submit = () => {
    if (result || !typed) return
    const ok = Number(typed) === answer
    const ms = performance.now() - asked.current
    update((d) => ({ ...d, tables: recordFact(d.tables ?? {}, q.a, q.b, ok, ms) }))
    setResult({ ok })
    setBurst((b) => b + 1)
    if (ok) {
      setScore((s) => s + 1)
      setTimeout(() => next(), 700)
    } else {
      speak(`${q.a} times ${q.b} is ${q.a * q.b}`)
    }
  }
  const next = () => {
    setResult(null)
    setTyped('')
    setI((n) => n + 1)
  }
  const tipTable = [q.a, q.b].find((x) => x !== 1 && x !== 10 && x !== 2 && x !== 5) ?? Math.max(q.a, q.b)

  return (
    <div className="screen tt">
      <div className="session-top">
        <button type="button" className="text-btn" onClick={() => go({ kind: 'home' })} aria-label="Stop">✕</button>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${(i / round.length) * 100}%` }} /></div>
        <span className="star-count">✅ {score}</span>
      </div>
      {result?.ok && <ConfettiSweep key={burst} count={40} />}
      {result && !result.ok && <SadCows key={burst} count={4} />}
      <div className="question-card">
        <h2 className="prompt tt-prompt">{text}</h2>
        <NumberPad value={typed} onChange={setTyped} onSubmit={submit} disabled={!!result} />
        {result && !result.ok && (
          <div className="feedback show">
            <p><strong>{q.a} × {q.b} = {q.a * q.b}</strong></p>
            <p>💡 {TABLE_TIPS[tipTable].tip}</p>
            <button type="button" className="next-btn" autoFocus onClick={next}>Next ➜</button>
          </div>
        )}
      </div>
    </div>
  )
}

const SPEED_SECONDS = 60

function Speed({ go }: { go: (v: View) => void }) {
  const [pool] = useState(() => speedPool(getData().tables ?? {}))
  const pickQ = (): FactQ => {
    const [a, b] = pool[Math.floor(Math.random() * pool.length)]
    return Math.random() < 0.5 ? { a, b, divide: false } : { a: b, b: a, divide: false }
  }
  const [phase, setPhase] = useState<'ready' | 'go' | 'done'>('ready')
  const [q, setQ] = useState<FactQ>(pickQ)
  const [typed, setTyped] = useState('')
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(SPEED_SECONDS)
  const [flash, setFlash] = useState<null | 'ok' | 'no'>(null)
  const [best] = useState(() => getData().tablesBest ?? 0)
  const asked = useRef(0)

  useEffect(() => {
    if (phase !== 'go') return
    const id = window.setInterval(() => setLeft((l) => l - 1), 1000)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase === 'go' && left <= 0) {
      setPhase('done')
      update((d) => ({ ...d, tablesBest: Math.max(d.tablesBest ?? 0, score) }))
    }
  }, [left, phase, score])

  const start = () => {
    setPhase('go')
    asked.current = performance.now()
  }
  const submit = () => {
    if (phase !== 'go' || !typed) return
    const ok = Number(typed) === q.a * q.b
    const ms = performance.now() - asked.current
    update((d) => ({ ...d, tables: recordFact(d.tables ?? {}, q.a, q.b, ok, ms) }))
    if (ok) setScore((s) => s + 1)
    setFlash(ok ? 'ok' : 'no')
    setTimeout(() => setFlash(null), 350)
    setTyped('')
    setQ(pickQ())
    asked.current = performance.now()
  }

  if (phase === 'ready') {
    return (
      <div className="screen center tt">
        <button type="button" className="text-btn back" onClick={() => go({ kind: 'home' })}>← Times tables</button>
        <h1 className="big-title">⏱️ Speed Round</h1>
        <p className="lead">How many can you answer in 60 seconds? Your best is {best}.</p>
        <button type="button" className="big-btn" onClick={start}>Ready, go!</button>
      </div>
    )
  }
  if (phase === 'done') {
    const beat = score > best
    return (
      <div className="screen center tt">
        {beat && <Confetti count={90} />}
        <h1 className="big-title">{beat ? '🏆 New best!' : '⏱️ Time!'}</h1>
        <p className="lead">You got {score} right{beat ? `, beating ${best}` : ` (best ${best})`}.</p>
        <div className="sheet-actions">
          <button type="button" className="big-btn" onClick={() => go({ kind: 'home' })}>Done</button>
        </div>
      </div>
    )
  }
  return (
    <div className="screen tt">
      <div className="session-top">
        <span className={`timer ${left <= 10 ? 'low' : ''}`}>⏱️ {left}s</span>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${(left / SPEED_SECONDS) * 100}%` }} /></div>
        <span className="star-count">✅ {score}</span>
      </div>
      <div className={`question-card ${flash ? `flash-${flash}` : ''}`}>
        <h2 className="prompt tt-prompt">{q.a} × {q.b} = ?</h2>
        <NumberPad value={typed} onChange={setTyped} onSubmit={submit} />
      </div>
    </div>
  )
}

export function TimesTables({ onExit }: { onExit: () => void }) {
  const [view, setViewRaw] = useState<View>({ kind: 'home' })
  const [run, setRun] = useState(0)
  const setView = (v: View) => {
    setRun((n) => n + 1)
    setViewRaw(v)
  }
  if (view.kind === 'learn') return <Learn key={view.t} t={view.t} go={setView} />
  if (view.kind === 'practice') return <Practice key={run} t={view.t} go={setView} />
  if (view.kind === 'speed') return <Speed go={setView} />
  return <Home go={setView} onExit={onExit} />
}

export { factKey }
