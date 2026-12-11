import { useCallback, useEffect, useRef, useState } from 'react'
import { GENERATORS } from '../curriculum/generators'
import { SKILLS } from '../curriculum/skills'
import { recordAttempt, stateOf, today, type Progress } from '../engine/mastery'
import { defaultRng, pick } from '../engine/rng'
import { isCorrectNumber, parseNumber } from '../engine/session'
import type { Question } from '../engine/types'
import { companionOf, getData, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { NumberPad } from '../ui/Inputs'

const START_MS = 8000
const MIN_MS = 3500
const OBSTACLES = ['🪨', '🌵', '🪵', '🦀', '🌊']

/** Fact skills she has started or knows, so the game stays winnable. */
export function factPool(progress: Progress): string[] {
  const facts = SKILLS.filter((s) => s.fact)
  const pool = facts.filter((s) => stateOf(progress, s.id).status !== 'new' || s.prereqs.every((p) => stateOf(progress, p).status === 'secure'))
  return (pool.length ? pool : facts.slice(0, 1)).map((s) => s.id)
}

type Status = 'ready' | 'running' | 'crash' | 'over'

export function FactDash({ onExit }: { onExit: () => void }) {
  const data = useData()
  const buddy = companionOf(data)
  const timed = data.settings.timedGames
  const [status, setStatus] = useState<Status>('ready')
  const [q, setQ] = useState<Question | null>(null)
  const [round, setRound] = useState(0)
  const [typed, setTyped] = useState('')
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(3)
  const [limit, setLimit] = useState(START_MS)
  const [jumping, setJumping] = useState(false)
  const [obstacle, setObstacle] = useState(OBSTACLES[0])
  const [reveal, setReveal] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const askedAt = useRef(0)
  const pool = useRef(factPool(getData().progress))
  const heartsRef = useRef(3)

  const nextQuestion = useCallback(() => {
    setQ(GENERATORS[pick(defaultRng, pool.current)](defaultRng))
    setObstacle(pick(defaultRng, OBSTACLES))
    setTyped('')
    setReveal(null)
    setRound((r) => r + 1)
    askedAt.current = performance.now()
  }, [])

  const record = (question: Question, correct: boolean) => {
    const ms = performance.now() - askedAt.current
    update((d) => ({ ...d, progress: { ...d.progress, [question.skillId]: recordAttempt(stateOf(d.progress, question.skillId), { correct, day: today(), ms, at: Date.now() }, false) } }))
  }

  const crash = useCallback((question: Question) => {
    window.clearTimeout(timer.current)
    record(question, false)
    setReveal(question.answer.kind === 'number' ? `${question.prompt.replace('?', String(question.answer.value))}` : '')
    setStatus('crash')
    const left = heartsRef.current - 1
    heartsRef.current = left
    setHearts(left)
    window.setTimeout(() => {
      if (left <= 0) setStatus('over')
      else {
        setStatus('running')
        nextQuestion()
      }
    }, 1800)
  }, [nextQuestion])

  useEffect(() => {
    if (status !== 'running' || !q || !timed) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => crash(q), limit)
    return () => window.clearTimeout(timer.current)
  }, [round, status, q, timed, limit, crash])

  useEffect(() => {
    if (status !== 'over') return
    const stars = Math.floor(score / 5)
    update((d) => ({ ...d, factDashBest: Math.max(d.factDashBest, score), stars: d.stars + stars }))
  }, [status, score])

  const submit = () => {
    if (!q || status !== 'running') return
    const n = parseNumber(typed)
    if (n === null) return
    if (isCorrectNumber(q, n)) {
      window.clearTimeout(timer.current)
      record(q, true)
      setScore((s) => s + 1)
      setLimit((l) => Math.max(MIN_MS, l - 250))
      setJumping(true)
      window.setTimeout(() => setJumping(false), 450)
      nextQuestion()
    } else {
      crash(q)
    }
  }

  const start = () => {
    setScore(0)
    setHearts(3)
    heartsRef.current = 3
    setLimit(START_MS)
    setStatus('running')
    nextQuestion()
  }

  if (status === 'ready' || status === 'over') {
    const best = Math.max(data.factDashBest, score)
    return (
      <div className="screen center">
        {status === 'over' && score > 0 && score >= data.factDashBest && <Confetti />}
        <div className="mission-badge">🏃</div>
        <h1 className="big-title">Fact Dash</h1>
        {status === 'over' ? (
          <p className="lead">{buddy.emoji} You cleared {score} obstacles! {score >= best && score > 0 ? 'New personal best! 🏆' : `Your best is ${best}.`} {score >= 5 ? `⭐ +${Math.floor(score / 5)}` : ''}</p>
        ) : (
          <p className="lead">{buddy.emoji} Answer each fact to jump the obstacle before it reaches us. Three hearts. Beat your own best: <strong>{best}</strong>.</p>
        )}
        {!timed && <p className="lead small">Relaxed mode is on: no timer.</p>}
        <button type="button" className="big-btn" onClick={start}>{status === 'over' ? 'Play again' : 'Start running!'}</button>
        <button type="button" className="text-btn" onClick={onExit}>Back to the islands</button>
      </div>
    )
  }

  return (
    <div className="screen dash">
      <div className="top-bar">
        <button type="button" className="text-btn" onClick={onExit}>✕</button>
        <span className="hearts">{'❤️'.repeat(hearts)}{'🤍'.repeat(3 - hearts)}</span>
        <span className="stars-mini">🏁 {score}</span>
      </div>
      <div className="track">
        <span className={`runner ${jumping ? 'jump' : ''} ${status === 'crash' ? 'crashed' : ''}`}>{buddy.emoji}</span>
        {status === 'running' && (
          <span key={round} className="obstacle" style={{ animationDuration: timed ? `${limit}ms` : '0s', left: timed ? undefined : '60%' }}>
            {obstacle}
          </span>
        )}
        <div className="ground" />
      </div>
      <div className="dash-question">{status === 'crash' ? <span className="crash-text">Oops! {reveal}</span> : q?.prompt}</div>
      <NumberPad value={typed} onChange={setTyped} onSubmit={submit} disabled={status !== 'running'} />
    </div>
  )
}
