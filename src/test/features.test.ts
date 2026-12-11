import { describe, expect, it } from 'vitest'
import { POST as explain } from '../../api/explain'
import { GENERATORS } from '../curriculum/generators'
import { SKILL_BY_ID } from '../curriculum/skills'
import type { Progress } from '../engine/mastery'
import { seeded } from '../engine/rng'
import { buildSession } from '../engine/session'
import { answerText, fallbackSteps } from '../ui/HelpPanel'
import { blobPath } from '../screens/IslandMap'

describe('island sessions', () => {
  it('focuses practice on the chosen island when a skill there is ready', () => {
    const plan = buildSession({} as Progress, seeded(1), '2026-12-11', 'fractions')
    expect(plan.focusSkill && SKILL_BY_ID[plan.focusSkill].island).toBe('fractions')
  })
  it('falls back to the overall next skill when the island has nothing ready', () => {
    const plan = buildSession({} as Progress, seeded(1), '2026-12-11', 'money')
    expect(plan.focusSkill).not.toBeNull()
  })
})

describe('map shapes', () => {
  it('draws the same island shape every time', () => {
    expect(blobPath(100, 100, 50, 40, 3)).toBe(blobPath(100, 100, 50, 40, 3))
    expect(blobPath(100, 100, 50, 40, 3)).toMatch(/^M .* Z$/)
  })
})

describe('help me', () => {
  it('gives a readable answer for every skill', () => {
    for (const [id, gen] of Object.entries(GENERATORS)) {
      const q = gen(seeded(7))
      expect(answerText(q), id).not.toBe('')
      const f = fallbackSteps(q)
      expect(f.steps.length).toBeGreaterThan(0)
      expect(f.steps.at(-1)!.say).toBe(q.explanation)
    }
  })

  it('reports 503 when no API key is set', async () => {
    const saved = process.env.ANTHROPIC_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    const r = await explain(new Request('http://x/api/explain', { method: 'POST', body: '{}' }))
    expect(r.status).toBe(503)
    if (saved) process.env.ANTHROPIC_API_KEY = saved
  })

  it('rejects a malformed request', async () => {
    const saved = process.env.ANTHROPIC_API_KEY
    process.env.ANTHROPIC_API_KEY = 'test-key-not-real'
    const r = await explain(new Request('http://x/api/explain', { method: 'POST', body: JSON.stringify({ prompt: '' }) }))
    expect(r.status).toBe(400)
    if (saved) process.env.ANTHROPIC_API_KEY = saved
    else delete process.env.ANTHROPIC_API_KEY
  })
})
