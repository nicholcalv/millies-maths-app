import { useEffect, useState } from 'react'
import { SKILL_BY_ID } from '../curriculum/skills'
import { today } from '../engine/mastery'
import { fmt } from '../engine/rng'
import { update } from '../state/store'
import type { Question } from '../engine/types'
import { PromptText } from './QuestionCard'
import { speak } from './speech'

export interface HelpStep {
  say: string
  show: string
}

/** The correct answer as text, to give the tutor. */
export function answerText(q: Question): string {
  const a = q.answer
  if (a.kind === 'number') return `${a.prefix ?? ''}${fmt(a.value)}${a.unit ? ' ' + a.unit : ''}`
  if (a.kind === 'choice') return a.options[a.correctIndex]
  return `the point at ${fmt(a.target)} on a number line from ${a.minLabel} to ${a.maxLabel}`
}

/** Steps built from the question's own hints, for when the AI tutor isn't available. */
export function fallbackSteps(q: Question): { steps: HelpStep[]; tip: string } {
  const steps = q.hints.map((h) => ({ say: h, show: '' }))
  steps.push({ say: q.explanation, show: '' })
  return { steps, tip: 'Take it one step at a time. You can do this!' }
}

function videoLink(q: Question): string {
  const skill = SKILL_BY_ID[q.skillId]
  return `https://www.khanacademy.org/search?page_search_query=${encodeURIComponent(skill?.title ?? q.prompt)}`
}

type State = { phase: 'loading' } | { phase: 'ready'; steps: HelpStep[]; tip: string; ai: boolean }

export function HelpPanel({ question, wrong, buddy, onClose }: {
  question: Question
  wrong?: string
  buddy: string
  onClose: () => void
}) {
  const [state, setState] = useState<State>({ phase: 'loading' })
  const [shown, setShown] = useState(1)

  useEffect(() => {
    let live = true
    const skill = SKILL_BY_ID[question.skillId]
    fetch('/api/explain', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: question.prompt,
        answer: answerText(question),
        explanation: question.explanation,
        skill: skill?.title ?? question.skillId,
        level: skill?.level ?? 3,
        wrong,
      }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status))
        const body = (await r.json()) as { steps?: HelpStep[]; tip?: string }
        if (!body.steps?.length) throw new Error('empty')
        return { steps: body.steps, tip: body.tip ?? '', ai: true }
      })
      .catch(() => ({ ...fallbackSteps(question), ai: false }))
      .then((s) => {
        if (!live) return
        setState({ phase: 'ready', ...s })
        const entry = { at: Date.now(), day: today(), skillId: question.skillId, ai: s.ai }
        update((d) => ({ ...d, helpLog: [...(d.helpLog ?? []), entry].slice(-500) }))
      })
    return () => {
      live = false
    }
  }, [question, wrong])

  const steps = state.phase === 'ready' ? state.steps : []
  const current = steps[shown - 1]

  useEffect(() => {
    if (current) speak(current.say)
  }, [current])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  return (
    <div className="sheet-backdrop help-backdrop" onClick={onClose}>
      <div className="island-sheet help-panel" role="dialog" aria-label="Help with this question" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="sheet-close" aria-label="Close help" onClick={onClose}>✕</button>
        <div className="help-head">
          <span className="help-buddy">{buddy}</span>
          <div>
            <strong className="sheet-title">Let’s work it out together</strong>
            <div className="muted"><PromptText text={question.prompt} /></div>
          </div>
        </div>

        {state.phase === 'loading' ? (
          <p className="help-thinking">Thinking<span className="dots"><span>.</span><span>.</span><span>.</span></span></p>
        ) : (
          <>
            <ol className="help-steps">
              {steps.slice(0, shown).map((s, i) => (
                <li key={i} className={i === shown - 1 ? 'current' : ''}>
                  <span className="step-num">{i + 1}</span>
                  <div>
                    <p><PromptText text={s.say} /></p>
                    {s.show && <div className="step-show"><PromptText text={s.show} /></div>}
                  </div>
                  <button type="button" className="icon-btn small" aria-label="Read this step again" onClick={() => speak(s.say)}>🔊</button>
                </li>
              ))}
            </ol>
            {shown < steps.length ? (
              <button type="button" className="big-btn" onClick={() => setShown((n) => n + 1)}>Next step ➜</button>
            ) : (
              <>
                {state.tip && <p className="help-tip">💡 {state.tip}</p>}
                <div className="sheet-actions">
                  <button type="button" className="big-btn" onClick={onClose}>I’ve got it!</button>
                  <a className="small-btn" href={videoLink(question)} target="_blank" rel="noreferrer">▶️ Watch a video</a>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
