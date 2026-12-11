import { companionOf, getData } from '../state/store'
import { HelpPanel } from './HelpPanel'
import { ConfettiSweep, SadCows } from './Reactions'
import { useEffect, useRef, useState } from 'react'
import { isCorrectNumber, parseNumber } from '../engine/session'
import type { Question } from '../engine/types'
import { ChoiceButtons, FractionText, NumberLineInput, NumberPad } from './Inputs'
import { speak } from './speech'
import { VisualView } from './Visuals'

export interface QuestionResult {
  /** Correct on the first try. This is what counts for mastery. */
  correct: boolean
  ms: number
}

type Mode = 'practice' | 'placement'

const PRAISE = ['Nailed it!', 'Brilliant!', 'Yes! 🎉', 'Spot on!', 'Awesome!', 'You got it!', 'Super!']
const ENCOURAGE = ['Not quite. Have another go!', 'Close! Try once more.', 'Almost. Want a hint?']

/** Splits a prompt so fractions like 3/4 render stacked. */
export function PromptText({ text }: { text: string }) {
  const parts = text.split(/(\d+ \d+\/\d+|\d+\/\d+|\?\/\d+)/g)
  return <>{parts.map((p, i) => (i % 2 ? <FractionText key={i} text={p} /> : <span key={i}>{p}</span>))}</>
}

export function QuestionCard({ question, mode, readAloud, onDone }: {
  question: Question
  mode: Mode
  readAloud: boolean
  onDone: (r: QuestionResult) => void
}) {
  const [typed, setTyped] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [lineValue, setLineValue] = useState<number | null>(null)
  const [tries, setTries] = useState(0)
  const [firstCorrect, setFirstCorrect] = useState<boolean | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'good' | 'bad' | 'show'; text: string } | null>(null)
  const [hintsShown, setHintsShown] = useState(0)
  const [finished, setFinished] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [lastWrong, setLastWrong] = useState<string | undefined>()
  const [burst, setBurst] = useState<{ kind: 'yay' | 'moo'; n: number } | null>(null)
  const started = useRef(0)
  const elapsed = useRef(0)

  const a = question.answer

  const finish = (correct: boolean) => {
    setFinished(true)
    const result = { correct: firstCorrect ?? correct, ms: elapsed.current }
    if (mode === 'placement') setTimeout(() => onDone(result), 650)
  }

  const check = (ok: boolean, numeric?: number, label?: string) => {
    if (finished) return
    if (tries === 0) elapsed.current = performance.now() - started.current
    const first = tries === 0
    if (first && firstCorrect === null) setFirstCorrect(ok)
    setTries((t) => t + 1)

    if (ok) {
      setBurst((b) => ({ kind: 'yay', n: (b?.n ?? 0) + 1 }))
      setFeedback({ tone: 'good', text: PRAISE[Math.floor(Math.random() * PRAISE.length)] })
      finish(true)
      return
    }
    if (mode === 'placement') {
      setFeedback({ tone: 'show', text: 'Tricky one! Let’s keep exploring.' })
      finish(false)
      return
    }
    setBurst((b) => ({ kind: 'moo', n: (b?.n ?? 0) + 1 }))
    setLastWrong(label ?? (numeric !== undefined ? String(numeric) : undefined))
    const mis = numeric !== undefined ? question.misconceptions?.find((m) => m.value === numeric) : undefined
    if (first) {
      setFeedback({ tone: 'bad', text: mis?.feedback ?? ENCOURAGE[Math.floor(Math.random() * ENCOURAGE.length)] })
      setTyped('')
      setPicked(null)
      setLineValue(null)
    } else {
      setFeedback({ tone: 'show', text: question.explanation })
      finish(false)
    }
  }

  const submitNumber = () => {
    const n = parseNumber(typed)
    if (n === null) return
    check(isCorrectNumber(question, n), n)
  }

  useEffect(() => {
    started.current = performance.now()
  }, [])

  useEffect(() => {
    if (readAloud && mode === 'practice') speak(question.speak ?? question.prompt)
  }, [question, readAloud, mode])

  return (
    <div className="question-card">
      {burst?.kind === 'yay' && <ConfettiSweep key={burst.n} />}
      {burst?.kind === 'moo' && <SadCows key={burst.n} />}
      <div className="prompt-row">
        <h2 className="prompt"><PromptText text={question.prompt} /></h2>
        <div className="prompt-tools">
          <button type="button" className="icon-btn" aria-label="Read aloud" onClick={() => speak(question.speak ?? question.prompt)}>🔊</button>
          {mode === 'practice' && (
            <button
              type="button"
              className="help-btn"
              onClick={() => {
                // Help before answering means this one won't count as correct first time.
                if (firstCorrect === null) setFirstCorrect(false)
                setHelpOpen(true)
              }}
            >
              🆘 Help me
            </button>
          )}
        </div>
      </div>

      {question.visual && <div className="visual"><VisualView visual={question.visual} /></div>}

      {a.kind === 'number' && (
        <NumberPad
          value={typed}
          onChange={setTyped}
          onSubmit={submitNumber}
          prefix={a.prefix}
          allowDecimal={a.decimals !== undefined}
          disabled={finished}
        />
      )}

      {a.kind === 'choice' && (
        <ChoiceButtons
          options={a.options}
          picked={finished ? picked : null}
          correctIndex={finished && mode === 'practice' ? a.correctIndex : undefined}
          disabled={finished}
          onPick={(i) => {
            setPicked(i)
            check(i === a.correctIndex, undefined, a.options[i])
          }}
        />
      )}

      {a.kind === 'numberLine' && (
        <div className="nl-wrap">
          <NumberLineInput
            min={a.min}
            max={a.max}
            steps={a.steps}
            minLabel={a.minLabel}
            maxLabel={a.maxLabel}
            value={lineValue}
            onChange={setLineValue}
            disabled={finished}
            target={finished && mode === 'practice' ? a.target : undefined}
          />
          <button type="button" className="go wide" disabled={lineValue === null || finished} onClick={() => check(Math.abs((lineValue ?? -1) - a.target) < 1e-9)}>
            Check
          </button>
        </div>
      )}

      {feedback && <div className={`feedback ${feedback.tone}`} role="status"><PromptText text={feedback.text} /></div>}

      {mode === 'practice' && !finished && tries > 0 && hintsShown < question.hints.length && (
        <button type="button" className="hint-btn" onClick={() => setHintsShown((h) => h + 1)}>💡 Hint</button>
      )}
      {mode === 'practice' && hintsShown > 0 && (
        <ul className="hints">
          {question.hints.slice(0, hintsShown).map((h) => <li key={h}><PromptText text={h} /></li>)}
        </ul>
      )}
      {mode === 'practice' && !finished && tries === 0 && (
        <button type="button" className="hint-btn subtle" onClick={() => setHintsShown((h) => Math.max(h, 1))}>💡 Need a hint?</button>
      )}

      {helpOpen && <HelpPanel question={question} wrong={lastWrong} buddy={companionOf(getData()).emoji} onClose={() => setHelpOpen(false)} />}

      {finished && mode === 'practice' && (
        <button type="button" className="next-btn" autoFocus onClick={() => onDone({ correct: firstCorrect ?? false, ms: elapsed.current })}>
          Next ➜
        </button>
      )}
    </div>
  )
}
