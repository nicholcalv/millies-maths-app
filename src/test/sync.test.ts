import { afterEach, describe, expect, it } from 'vitest'
import { POST } from '../../api/sync'
import { emptyState } from '../engine/mastery'
import { mergeData } from '../state/merge'
import { freshData } from '../state/store'
import { newFamilyCode, normaliseCode } from '../state/sync'

describe('mergeData', () => {
  it('keeps the most recently changed version of each skill and combines sessions', () => {
    const a = freshData()
    const b = freshData()
    a.profile = { name: 'Millie', companion: 'otter' }
    a.progress.add20 = { ...emptyState(), status: 'secure', updatedAt: 100 }
    b.progress.add20 = { ...emptyState(), status: 'shaky', updatedAt: 200 }
    b.progress.sub20 = { ...emptyState(), status: 'learning', updatedAt: 50 }
    a.sessions = [{ day: '2027-02-01', minutes: 15, correct: 10, total: 17, focusSkill: 'sub20', at: 1 }]
    b.sessions = [{ day: '2027-02-01', minutes: 15, correct: 10, total: 17, focusSkill: 'sub20', at: 1 }, { day: '2027-02-02', minutes: 12, correct: 12, total: 17, focusSkill: 'sub20', at: 2 }]
    a.stars = 40
    b.stars = 55
    b.missions.numberDone = true
    const m = mergeData(a, b)
    expect(m.profile?.name).toBe('Millie')
    expect(m.progress.add20.status).toBe('shaky')
    expect(m.progress.sub20.status).toBe('learning')
    expect(m.sessions).toHaveLength(2)
    expect(m.stars).toBe(55)
    expect(m.missions.numberDone).toBe(true)
  })
  it('takes the newer settings', () => {
    const a = freshData()
    const b = freshData()
    b.settings.weeklyGoal = 6
    b.settingsAt = 10
    expect(mergeData(a, b).settings.weeklyGoal).toBe(6)
    expect(mergeData(b, a).settings.weeklyGoal).toBe(6)
  })
  it('fills an empty new device from the stored copy', () => {
    const stored = freshData()
    stored.profile = { name: 'Millie', companion: 'cat' }
    expect(mergeData(freshData(), stored).profile?.companion).toBe('cat')
  })
})

describe('family codes', () => {
  it('generates and normalises codes', () => {
    const c = newFamilyCode()
    expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    expect(normaliseCode(c.toLowerCase().replace(/-/g, ' '))).toBe(c)
    expect(normaliseCode('abc')).toBeNull()
  })
})

describe('sync API', () => {
  const saved = process.env.DATABASE_URL
  afterEach(() => {
    process.env.DATABASE_URL = saved
  })
  const req = (code: string, body: unknown) => new Request('http://x/api/sync', { method: 'POST', headers: { authorization: `Bearer ${code}` }, body: JSON.stringify(body) })

  it('says when storage is not configured', async () => {
    delete process.env.DATABASE_URL
    expect((await POST(req(newFamilyCode(), { data: freshData() }))).status).toBe(503)
  })
  it('rejects bad codes and bad data before touching the database', async () => {
    process.env.DATABASE_URL = 'postgres://u:p@example.invalid/db'
    expect((await POST(req('nope', { data: freshData() }))).status).toBe(401)
    expect((await POST(req(newFamilyCode(), { data: { hello: 1 } }))).status).toBe(400)
  })
})
