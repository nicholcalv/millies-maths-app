import { useRef, useState } from 'react'
import { LESSONS } from '../curriculum/generators'
import { SKILL_BY_ID } from '../curriculum/skills'
import { recordAttempt, stateOf, today } from '../engine/mastery'
import { defaultRng } from '../engine/rng'
import { buildSession, easeOff, type Phase, type SessionItem } from '../engine/session'
import { companionOf, creatureFor, getData, sessionsThisWeek, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { QuestionCard } from '../ui/QuestionCard'
import { speak } from '../ui/speech'

const PHASE_LABEL: Record<Phase, string> = {
  warmup: '⚡ Warm-up',
  learn: '🌱 New skill',
  practice: '🌱 Practice',
  review: '🔁 Mixed review',
}

export function Session({ onExit, island }: { onExit: () => void; island?: string }) {
  const data = useData()
  const buddy = companionOf(data)
  const [plan] = useState(() => buildSession(getData().progress, defaultRng, undefined, island))
  const [items, setItems] = useState<SessionItem[]>(plan.items)
  const [index, setIndex] = useState(0)
  const [lessonSeen, setLessonSeen] = useState(!plan.showLesson)
  const [score, setScore] = useState({ correct: 0, total: 0 })
  const [wrongStreak, setWrongStreak] = useState(0)
  const [eased, setEased] = useState(false)
  const [startedAt] = useState(() => Date.now())
  const secureBefore = useRef(new Set(Object.entries(getData().progress).filter(([, s]) => s.status === 'secure').map(([id]) => id)))
  const [finished, setFinished] = useState<{ newSecure: string[] } | null>(null)

  const item = items[index]
  const focus = plan.focusSkill

  const finish = (finalScore: { correct: number; total: number }) => {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000))
    const after = getData().progress
    const newSecure = Object.entries(after).filter(([id, s]) => s.status === 'secure' && !secureBefore.current.has(id)).map(([id]) => id)
    update((d) => ({
      ...d,
      stars: d.stars + 5 + newSecure.length * 10,
      sessions: [...d.sessions, { day: today(), minutes, correct: finalScore.correct, total: finalScore.total, focusSkill: focus, at: Date.now() }],
    }))
    setFinished({ newSecure })
  }

  const onResult = (correct: boolean, ms: number) => {
    const q = item.question
    update((d) => ({
      ...d,
      stars: d.stars + (correct ? 1 : 0),
      progress: { ...d.progress, [q.skillId]: recordAttempt(stateOf(d.progress, q.skillId), { correct, day: today(), ms, at: Date.now() }, item.isReview) },
    }))
    const nextScore = { correct: score.correct + (correct ? 1 : 0), total: score.total + 1 }
    setScore(nextScore)

    let nextItems = items
    if (item.phase === 'practice' && focus && q.skillId === focus) {
      const streak = correct ? 0 : wrongStreak + 1
      setWrongStreak(streak)
      if (streak >= 3 && !eased) {
        nextItems = easeOff(items, index + 1, focus, getData().progress, defaultRng)
        setItems(nextItems)
        setEased(true)
      }
    }
    if (index + 1 >= nextItems.length) finish(nextScore)
    else setIndex(index + 1)
  }

  if (finished) {
    const week = sessionsThisWeek(getData()).length
    return (
      <div className="screen center">
        <Confetti count={finished.newSecure.length ? 140 : 70} />
        <div className="mission-badge">{buddy.emoji}</div>
        <h1 className="big-title">Adventure complete!</h1>
        <p className="lead">
          {score.correct / Math.max(1, score.total) >= 0.7
            ? `Brilliant! You got ${score.correct} out of ${score.total} on the first try.`
            : `Great effort! Tricky questions are how brains grow. ${buddy.name.split(' ')[0]} will bring those back for more practice.`}{' '}
          You earned ⭐ {score.correct + 5 + finished.newSecure.length * 10} stars.
        </p>
        {finished.newSecure.length > 0 && (
          <div className="hatch">
            <p className="lead">New creatures hatched! 🥚✨</p>
            <div className="hatch-row">
              {finished.newSecure.map((id) => (
                <div key={id} className="hatch-card">
                  <span className="hatch-emoji">{creatureFor(id)}</span>
                  <span>{SKILL_BY_ID[id].kidTitle}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="lead small">Weekly goal: {Math.min(week, data.settings.weeklyGoal)} of {data.settings.weeklyGoal} adventures {week >= data.settings.weeklyGoal ? '🎉' : ''}</p>
        <button type="button" className="big-btn" onClick={onExit}>Back to the islands</button>
      </div>
    )
  }

  const showLessonNow = !lessonSeen && focus && item.phase === 'practice'
  if (showLessonNow) {
    const skill = SKILL_BY_ID[focus]
    const steps = LESSONS[focus]
    return (
      <div className="screen center">
        <div className="mission-badge">🌱</div>
        <h1 className="big-title">New skill: {skill.kidTitle}</h1>
        <div className="lesson">
          <p className="buddy-says">{buddy.emoji} Here's the trick:</p>
          <ol>
            {steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <button type="button" className="icon-btn" onClick={() => speak(steps.join(' '))}>🔊 Read it to me</button>
        </div>
        <button type="button" className="big-btn" onClick={() => setLessonSeen(true)}>Let's try it!</button>
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="top-bar">
        <button type="button" className="text-btn" onClick={onExit} aria-label="Stop">✕</button>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / items.length) * 100}%` }} /></div>
        <span className="stars-mini">⭐ {data.stars}</span>
      </div>
      <div className="phase-label">
        {PHASE_LABEL[item.phase]}
        {item.phase === 'practice' && focus && <span className="phase-skill"> · {SKILL_BY_ID[focus].kidTitle}</span>}
      </div>
      <QuestionCard key={index} question={item.question} mode="practice" readAloud={data.settings.readAloud} onDone={(r) => onResult(r.correct, r.ms)} />
    </div>
  )
}
