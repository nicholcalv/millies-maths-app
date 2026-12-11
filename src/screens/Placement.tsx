import { useMemo, useState } from 'react'
import { GENERATORS } from '../curriculum/generators'
import { today } from '../engine/mastery'
import { answerPlacement, applyPlacement, nextSkill, startPlacement, type PlacementState } from '../engine/placement'
import { defaultRng } from '../engine/rng'
import { companionOf, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { QuestionCard } from '../ui/QuestionCard'

/** A fact counts as "known" when it's right within this time. */
export const FACT_KNOWN_MS = 6000

const INTRO = {
  1: { title: 'Mission 1: Number Explorer', emoji: '🧭', text: "Let's find out which islands you can already explore. Some questions will be easy and some will be tricky. That's the point! If you haven't learned something yet, just tap “Not learned yet”." },
  2: { title: 'Mission 2: Fact Flash', emoji: '⚡', text: "Quick-fire number facts! Answer as fast as you comfortably can. No stress, it just helps your buddy know which facts to practise with you." },
}

export function Placement({ mission, onExit }: { mission: 1 | 2; onExit: () => void }) {
  const data = useData()
  const buddy = companionOf(data)
  const [started, setStarted] = useState(false)
  const [state, setState] = useState<PlacementState>(() => startPlacement(mission))
  const [n, setN] = useState(0)
  const skill = nextSkill(state)
  // n changes after every answer so a fresh question is drawn even for the same skill.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const question = useMemo(() => (skill ? GENERATORS[skill](defaultRng) : null), [skill, n])

  const record = (correct: boolean) => {
    if (!skill) return
    setState((s) => answerPlacement(s, skill, correct))
    setN((x) => x + 1)
  }

  const finishMission = () => {
    update((d) => ({
      ...d,
      progress: applyPlacement(d.progress, state, today()),
      missions: mission === 1 ? { ...d.missions, numberDone: true } : { ...d.missions, factsDone: true },
      stars: d.stars + 20,
    }))
    onExit()
  }

  const intro = INTRO[mission]
  if (!started) {
    return (
      <div className="screen center">
        <div className="mission-badge">{intro.emoji}</div>
        <h1 className="big-title">{intro.title}</h1>
        <p className="lead">{buddy.emoji} {intro.text}</p>
        <button type="button" className="big-btn" onClick={() => setStarted(true)}>Start mission</button>
        <button type="button" className="text-btn" onClick={onExit}>Maybe later</button>
      </div>
    )
  }

  if (!skill || !question) {
    return (
      <div className="screen center">
        <Confetti />
        <div className="mission-badge">🏆</div>
        <h1 className="big-title">Mission complete!</h1>
        <p className="lead">{buddy.emoji} Amazing work. I know exactly where our adventure starts now. You earned ⭐ 20 stars!</p>
        <button type="button" className="big-btn" onClick={finishMission}>Back to the islands</button>
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="top-bar">
        <button type="button" className="text-btn" onClick={onExit}>✕</button>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min(100, (state.asked / state.maxQuestions) * 100)}%` }} /></div>
        <span className="buddy-mini">{buddy.emoji}</span>
      </div>
      <QuestionCard
        key={n}
        question={question}
        mode="placement"
        readAloud={false}
        onDone={(r) => record(mission === 2 ? r.correct && r.ms < FACT_KNOWN_MS : r.correct)}
      />
      {mission === 1 && (
        <button type="button" className="text-btn not-yet" onClick={() => record(false)}>Not learned yet</button>
      )}
    </div>
  )
}
