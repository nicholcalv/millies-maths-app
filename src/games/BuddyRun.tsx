import { useCallback, useEffect, useRef, useState } from 'react'
import { GENERATORS } from '../curriculum/generators'
import { SKILLS } from '../curriculum/skills'
import { recordAttempt, stateOf, today } from '../engine/mastery'
import { defaultRng } from '../engine/rng'
import { isCorrectNumber, parseNumber } from '../engine/session'
import { recordFact, speedPool } from '../engine/tables'
import type { Question } from '../engine/types'
import { companionOf, getData, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { festiveNow } from '../ui/festive'
import { SantaHatShape } from '../ui/SantaHat'
import { NumberPad } from '../ui/Inputs'
import { ConfettiSweep, SadCows } from '../ui/Reactions'

/*
 * Buddy Run: an endless runner. Tap, click or press Space to jump over obstacles.
 * Bump into one and a maths question appears: get it right to keep running.
 * Questions alternate between times tables and the skills she is working on.
 */

const W = 800
const H = 260
const GROUND = 214
const PLAYER_X = 90
const PLAYER_SIZE = 46
const GRAVITY = 2600
const JUMP_V = -900
const START_SPEED = 300
const MAX_SPEED = 720
const SHIELD_MS = 1800
const XMAS_OBSTACLES = [
  { emoji: '🎁', w: 36, h: 36 },
  { emoji: '⛄', w: 36, h: 46 },
  { emoji: '🎄', w: 38, h: 48 },
  { emoji: '🦀', w: 38, h: 30 },
  { emoji: '🪨', w: 40, h: 34 },
]
const obstacleSet = () => (festiveNow() ? XMAS_OBSTACLES : OBSTACLES)
const OBSTACLES = [
  { emoji: '🌵', w: 34, h: 46 },
  { emoji: '🪨', w: 40, h: 34 },
  { emoji: '🦀', w: 38, h: 30 },
  { emoji: '🪵', w: 46, h: 30 },
  { emoji: '🍄', w: 32, h: 34 },
]

interface Obstacle { id: number; x: number; kind: number }
interface World {
  y: number
  vy: number
  speed: number
  dist: number
  obstacles: Obstacle[]
  nextGap: number
  shieldUntil: number
  nextId: number
}

interface RunQ { kind: 'tables'; a: number; b: number } 
type Ask = RunQ | { kind: 'skill'; q: Question }

function freshWorld(): World {
  return { y: 0, vy: 0, speed: START_SPEED, dist: 0, obstacles: [], nextGap: 500, shieldUntil: 0, nextId: 1 }
}

/** Skills with a number answer that she has started or can start now. */
function skillPool(): string[] {
  const p = getData().progress
  return SKILLS.filter((s) => {
    const st = stateOf(p, s.id).status
    return st !== 'new' || s.prereqs.every((x) => stateOf(p, x).status === 'secure')
  }).map((s) => s.id)
}

function makeAsk(n: number): Ask {
  if (n % 2 === 0) {
    const pool = speedPool(getData().tables ?? {})
    const [a, b] = pool[Math.floor(Math.random() * pool.length)]
    return Math.random() < 0.5 ? { kind: 'tables', a, b } : { kind: 'tables', a: b, b: a }
  }
  const ids = skillPool()
  for (let i = 0; i < 12; i++) {
    const q = GENERATORS[ids[Math.floor(Math.random() * ids.length)]](defaultRng)
    if (q.answer.kind === 'number' && !q.visual) return { kind: 'skill', q }
  }
  return makeAsk(0)
}

function askText(a: Ask): string {
  return a.kind === 'tables' ? `${a.a} × ${a.b} = ?` : a.q.prompt
}

function answerShown(a: Ask): string {
  if (a.kind === 'tables') return `${a.a} × ${a.b} = ${a.a * a.b}`
  return a.q.explanation
}

type Phase = 'ready' | 'run' | 'ask' | 'over'

export function BuddyRun({ onExit }: { onExit: () => void }) {
  const data = useData()
  const buddy = companionOf(data)
  const [phase, setPhase] = useState<Phase>('ready')
  const [, setFrame] = useState(0)
  const world = useRef<World>(freshWorld())
  const phaseRef = useRef<Phase>('ready')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [typed, setTyped] = useState('')
  const [saves, setSaves] = useState(0)
  const [result, setResult] = useState<null | 'ok' | 'no'>(null)
  const asked = useRef(0)
  const askCount = useRef(0)
  const [bestBefore, setBestBefore] = useState(() => getData().runnerBest ?? 0)
  const xmas = festiveNow()
  const OBS = xmas ? XMAS_OBSTACLES : OBSTACLES
  const best = phase === 'over' ? bestBefore : data.runnerBest ?? 0

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const jump = useCallback(() => {
    if (phaseRef.current !== 'run') return
    const w = world.current
    if (w.y === 0) w.vy = JUMP_V
  }, [])

  // Game loop
  useEffect(() => {
    if (phase !== 'run') return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const w = world.current
      w.speed = Math.min(MAX_SPEED, w.speed + dt * 8)
      w.dist += w.speed * dt
      w.vy += GRAVITY * dt
      w.y = Math.min(0, w.y + w.vy * dt)
      if (w.y === 0) w.vy = 0
      for (const o of w.obstacles) o.x -= w.speed * dt
      w.obstacles = w.obstacles.filter((o) => o.x > -60)
      w.nextGap -= w.speed * dt
      if (w.nextGap <= 0) {
        w.obstacles.push({ id: w.nextId++, x: W + 20, kind: Math.floor(Math.random() * OBSTACLES.length) })
        w.nextGap = 320 + Math.random() * 380 + w.speed * 0.4
      }
      // Collision, with a forgiving hitbox
      if (now > w.shieldUntil) {
        const py = GROUND + w.y
        for (const o of w.obstacles) {
          const k = obstacleSet()[o.kind]
          const overlapX = o.x + 8 < PLAYER_X + PLAYER_SIZE - 12 && o.x + k.w - 8 > PLAYER_X + 10
          const overlapY = py > GROUND - k.h + 10
          if (overlapX && overlapY) {
            w.obstacles = w.obstacles.filter((x) => x.id !== o.id)
            setAsk(makeAsk(askCount.current++))
            setTyped('')
            setResult(null)
            asked.current = performance.now()
            setP('ask')
            return
          }
        }
      }
      setFrame((f) => f + 1)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  // Keyboard: Space or Up to jump
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.key === 'ArrowUp') && phaseRef.current === 'run') {
        e.preventDefault()
        jump()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [jump])

  const score = Math.floor(world.current.dist / 50)

  const finish = () => {
    const stars = Math.floor(score / 20)
    update((d) => ({ ...d, runnerBest: Math.max(d.runnerBest ?? 0, score), stars: d.stars + stars }))
    setP('over')
  }

  const submit = () => {
    if (!ask || result || !typed) return
    const n = parseNumber(typed)
    if (n === null) return
    const ms = performance.now() - asked.current
    let ok: boolean
    if (ask.kind === 'tables') {
      ok = n === ask.a * ask.b
      update((d) => ({ ...d, tables: recordFact(d.tables ?? {}, ask.a, ask.b, ok, ms) }))
    } else {
      ok = isCorrectNumber(ask.q, n)
      const q = ask.q
      update((d) => ({ ...d, progress: { ...d.progress, [q.skillId]: recordAttempt(stateOf(d.progress, q.skillId), { correct: ok, day: today(), ms, at: Date.now() }, false) } }))
    }
    setResult(ok ? 'ok' : 'no')
    if (ok) {
      setSaves((s) => s + 1)
      window.setTimeout(() => {
        world.current.shieldUntil = performance.now() + SHIELD_MS
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setP('run')
      }, 700)
    }
  }

  const start = () => {
    world.current = freshWorld()
    setBestBefore(getData().runnerBest ?? 0)
    askCount.current = 0
    setSaves(0)
    setP('run')
  }

  const w = world.current
  const shielded = performance.now() < w.shieldUntil
  const scene = (
    <svg className="brun" viewBox={`0 0 ${W} ${H}`} onPointerDown={jump} role="img" aria-label="Buddy Run game. Tap to jump.">
      <defs>
        <linearGradient id="rsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe6ff" />
          <stop offset="1" stopColor="#fff6dc" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#rsky)" />
      {[0, 1, 2].map((i) => {
        const x = ((((300 + i * 320 - w.dist * 0.15) % 960) + 960) % 960) - 80
        return <text key={i} x={x} y={50 + i * 18} fontSize="34" opacity=".9">☁️</text>
      })}
      {[0, 1, 2, 3].map((i) => {
        const x = ((((i * 260 - w.dist * 0.4) % 1040) + 1040) % 1040) - 120
        return <text key={i} x={x} y={GROUND + 4} fontSize="56" opacity=".35">{xmas ? '🎄' : '🌴'}</text>
      })}
      <rect y={GROUND + 8} width={W} height={H - GROUND} fill="#f6e3a8" />
      <rect y={GROUND + 6} width={W} height="6" fill="#e2c87d" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
        const x = ((((i * 100 - w.dist) % 900) + 900) % 900) - 50
        return <rect key={i} x={x} y={GROUND + 24 + (i % 3) * 8} width="14" height="3" rx="1.5" fill="#d8bd6e" />
      })}
      {w.obstacles.map((o) => {
        const k = OBS[o.kind]
        return <text key={o.id} x={o.x} y={GROUND + 8} fontSize={k.h + 6}>{k.emoji}</text>
      })}
      <g transform={`translate(${PLAYER_X} ${GROUND + w.y + 8})`} className={shielded ? 'blink' : ''}>
        <ellipse cx={PLAYER_SIZE / 2} cy="2" rx={18 + w.y / 12} ry="4" fill="#000" opacity=".15" />
        <g transform={`translate(${PLAYER_SIZE} 0) scale(-1 1)`}>
          <text fontSize={PLAYER_SIZE} y="-2" className={w.y === 0 && phase === 'run' ? 'run-bob' : ''}>{buddy.emoji}</text>
          {xmas && <SantaHatShape x={22} y={-36} s={0.8} />}
        </g>
        {shielded && <circle cx={PLAYER_SIZE / 2} cy={-PLAYER_SIZE / 2} r={PLAYER_SIZE * 0.7} fill="none" stroke="#4d96ff" strokeWidth="3" opacity=".6" />}
      </g>
      <text x={W - 16} y="30" textAnchor="end" className="runner-score">{String(score).padStart(5, '0')}</text>
      {best > 0 && <text x={W - 16} y="52" textAnchor="end" className="runner-best">BEST {String(best).padStart(5, '0')}</text>}
    </svg>
  )

  if (phase === 'ready' || phase === 'over') {
    const newBest = phase === 'over' && score > bestBefore
    return (
      <div className="screen center runner-screen">
        {newBest && <Confetti />}
        <h1 className="big-title">{buddy.emoji} Buddy Run</h1>
        {phase === 'over' ? (
          <p className="lead">You ran <strong>{score}</strong> and answered {saves} {saves === 1 ? 'question' : 'questions'} to keep going. {newBest ? 'New best! 🏆' : `Best: ${best}.`} {score >= 20 ? `⭐ +${Math.floor(score / 20)}` : ''}</p>
        ) : (
          <p className="lead">Tap the screen or press Space to jump. If you bump into something, answer a maths question to keep running!</p>
        )}
        <div className="runner-frame">{scene}</div>
        <div className="sheet-actions" style={{ justifyContent: 'center' }}>
          <button type="button" className="big-btn" onClick={start}>{phase === 'over' ? 'Run again' : 'Start running!'}</button>
          <button type="button" className="text-btn" onClick={onExit}>Back to the islands</button>
        </div>
      </div>
    )
  }

  return (
    <div className="screen runner-screen">
      <div className="top-bar">
        <button type="button" className="text-btn" onClick={finish} aria-label="Stop">✕</button>
        <span className="muted small">Tap or press Space to jump</span>
        <span className="stars-mini">🛟 {saves}</span>
      </div>
      <div className="runner-frame">{scene}</div>
      {phase === 'run' && <button type="button" className="jump-btn" onPointerDown={(e) => { e.preventDefault(); jump() }}>⬆️ Jump</button>}
      {phase === 'ask' && ask && (
        <div>
          <div className="question-card runner-ask" role="dialog" aria-label="Answer to keep running" ref={(el) => el?.scrollIntoView({ behavior: 'smooth', block: 'end' })}>
            {result === 'ok' && <ConfettiSweep count={50} />}
            {result === 'no' && <SadCows count={4} />}
            <p className="muted">Bump! Answer to keep running:</p>
            <h2 className="prompt tt-prompt">{askText(ask)}</h2>
            <NumberPad value={typed} onChange={setTyped} onSubmit={submit} disabled={!!result} prefix={ask.kind === 'skill' ? ask.q.answer.kind === 'number' ? ask.q.answer.prefix : undefined : undefined} />
            {result === 'ok' && <p className="feedback good">Yes! Keep running! 🏃</p>}
            {result === 'no' && (
              <div className="feedback show">
                <p>{answerShown(ask)}</p>
                <button type="button" className="next-btn" autoFocus onClick={finish}>See my score</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
