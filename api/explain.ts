import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { neon } from '@neondatabase/serverless'
import { z } from 'zod'

/*
 * POST /api/explain
 * Body: { prompt, answer, explanation, skill, level, wrong? }
 * Returns { steps: [{ say, show }], tip } — a short, kid-friendly walkthrough of the
 * question Millie is stuck on, written by Claude. The app already knows the right
 * answer and passes it in, so Claude explains rather than solves.
 *
 * Needs ANTHROPIC_API_KEY. Without it the endpoint returns 503 and the app falls back
 * to its own built-in hints and explanation.
 */

const MODEL = 'claude-opus-5-5'
const DAILY_LIMIT = 200

const Body = z.object({
  prompt: z.string().min(1).max(400),
  answer: z.string().min(1).max(80),
  explanation: z.string().max(600).default(''),
  skill: z.string().max(160),
  level: z.number().int().min(1).max(10),
  wrong: z.string().max(80).optional(),
})

export const Walkthrough = z.object({
  steps: z
    .array(
      z.object({
        say: z.string().describe('One short sentence to read aloud, warm and simple.'),
        show: z.string().describe('The maths to show on screen for this step, e.g. "40 + 20 = 60". Can be empty.'),
      }),
    )
    .describe('3 to 6 steps that build to the answer.'),
  tip: z.string().describe('One short memorable tip to use next time.'),
})
export type WalkthroughT = z.infer<typeof Walkthrough>

const SYSTEM = `You are a patient, upbeat maths tutor for a 10-year-old in Victoria, Australia, who is catching up in maths.
She tapped "Help me" on a question. Explain how to work it out, step by step, in the way Australian primary schools teach it (Victorian Curriculum 2.0).
Rules:
- Use the correct answer you are given; never change it.
- 3 to 6 steps. Each "say" is one short sentence (under 20 words) in plain Australian English, spoken aloud by a text-to-speech voice, so write numbers as digits and avoid symbols other than + - × ÷ =.
- Each "show" is the maths for that step, short enough for a phone screen.
- Use concrete pictures in words when they help (groups, jumps on a number line, place value columns, money).
- If she gave a wrong answer, gently point out the likely slip in one step, without saying she was wrong.
- Never be negative. End with the answer in the last step.`

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
}

/** A small daily cap so a leaked link can't run up the API bill. Skipped if there is no database. */
async function underDailyLimit(): Promise<boolean> {
  const url = process.env.DATABASE_URL
  if (!url) return true
  const sql = neon(url)
  await sql`CREATE TABLE IF NOT EXISTS help_usage (day date PRIMARY KEY, count integer NOT NULL)`
  const rows = (await sql`INSERT INTO help_usage (day, count) VALUES (current_date, 1)
    ON CONFLICT (day) DO UPDATE SET count = help_usage.count + 1 RETURNING count`) as { count: number }[]
  return (rows[0]?.count ?? 0) <= DAILY_LIMIT
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'Help is not configured' }, 503)

  let body: z.infer<typeof Body>
  try {
    const raw = await request.text()
    if (raw.length > 4000) return json({ error: 'Too large' }, 413)
    body = Body.parse(JSON.parse(raw))
  } catch {
    return json({ error: 'Bad request' }, 400)
  }

  if (!(await underDailyLimit())) return json({ error: 'Daily help limit reached' }, 429)

  const client = new Anthropic()
  const user = [
    `Question: ${body.prompt}`,
    `Correct answer: ${body.answer}`,
    body.explanation && `Teacher's short explanation: ${body.explanation}`,
    `Skill: ${body.skill} (Victorian Curriculum Level ${body.level})`,
    body.wrong && `Her answer was: ${body.wrong}`,
  ]
    .filter(Boolean)
    .join('\n')

  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: zodOutputFormat(Walkthrough) },
      system: SYSTEM,
      messages: [{ role: 'user', content: user }],
    })
    if (response.stop_reason === 'refusal' || !response.parsed_output) return json({ error: 'No walkthrough' }, 502)
    return json(response.parsed_output)
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'Busy, try again soon' }, 429)
    if (error instanceof Anthropic.AuthenticationError) return json({ error: 'Help is not configured' }, 503)
    if (error instanceof Anthropic.APIError) return json({ error: 'Help failed' }, 502)
    throw error
  }
}
