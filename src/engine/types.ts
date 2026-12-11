export type Strand = 'Number' | 'Algebra'

export type IslandId = 'facts' | 'place-value' | 'strategies' | 'fractions' | 'money'

export interface Skill {
  /** Stable id used in saved progress. Never rename once shipped. */
  id: string
  /** Victorian Curriculum Version 2.0 content description code, e.g. VC2M4A02. */
  code: string
  level: 2 | 3 | 4 | 5
  strand: Strand
  /** Parent-facing description. */
  title: string
  /** Child-facing name shown in the world. */
  kidTitle: string
  island: IslandId
  prereqs: string[]
  /** Fact skills are used in warm-ups, Fact Dash and the fact-fluency mission. */
  fact?: boolean
}

export type Visual =
  | { kind: 'fractionBar'; parts: number; shaded: number }
  | { kind: 'array'; rows: number; cols: number }
  | { kind: 'placeValue'; digits: number[]; labels: string[] }
  | { kind: 'coins'; cents: number[] }

export type Answer =
  | { kind: 'number'; value: number; unit?: string; prefix?: string; decimals?: number }
  | { kind: 'choice'; options: string[]; correctIndex: number }
  | {
      kind: 'numberLine'
      min: number
      max: number
      /** Number of equal steps between min and max. */
      steps: number
      target: number
      /** Labels drawn under min and max. */
      minLabel: string
      maxLabel: string
    }

export interface Question {
  skillId: string
  prompt: string
  /** Optional text for read-aloud when it should differ from prompt. */
  speak?: string
  visual?: Visual
  answer: Answer
  hints: string[]
  /** Worked solution shown after a wrong answer. */
  explanation: string
  /** Specific feedback for common wrong answers. */
  misconceptions?: { value: number; feedback: string }[]
}

export type Rng = () => number

export type Generator = (rng: Rng) => Question

export interface Lesson {
  title: string
  steps: string[]
  example: Question
}
