import { neon } from '@neondatabase/serverless'
import { mergeData } from '../src/state/merge.js'
import type { AppData } from '../src/state/store.js'

/*
 * POST /api/sync
 * Authorization: Bearer <family code>
 * Body: { data: AppData }
 * Merges the device's data with the stored copy and returns the result.
 * The family code is never stored: rows are keyed by its SHA-256 hash.
 */

const CODE = /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/
const MAX_BYTES = 512 * 1024

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
}

function looksLikeAppData(d: unknown): d is AppData {
  if (!d || typeof d !== 'object') return false
  const x = d as Record<string, unknown>
  return x.version === 1 && typeof x.progress === 'object' && Array.isArray(x.sessions) && typeof x.settings === 'object' && typeof x.missions === 'object'
}

export async function POST(request: Request): Promise<Response> {
  const url = process.env.DATABASE_URL
  if (!url) return json({ error: 'Sync storage is not configured' }, 503)

  const code = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
  if (!CODE.test(code)) return json({ error: 'Invalid family code' }, 401)

  const raw = await request.text()
  if (raw.length > MAX_BYTES) return json({ error: 'Too large' }, 413)
  let incoming: unknown
  try {
    incoming = (JSON.parse(raw) as { data?: unknown }).data
  } catch {
    return json({ error: 'Bad JSON' }, 400)
  }
  if (!looksLikeAppData(incoming)) return json({ error: 'Unexpected data shape' }, 400)

  const sql = neon(url)
  const id = await sha256(code)
  await sql`CREATE TABLE IF NOT EXISTS family_progress (
    id text PRIMARY KEY,
    data jsonb NOT NULL,
    version integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`

  // Optimistic concurrency: retry if another device saved in between.
  for (let attempt = 0; attempt < 3; attempt++) {
    const rows = (await sql`SELECT data, version FROM family_progress WHERE id = ${id}`) as { data: AppData; version: number }[]
    if (rows.length === 0) {
      const inserted = await sql`INSERT INTO family_progress (id, data) VALUES (${id}, ${JSON.stringify(incoming)}::jsonb) ON CONFLICT (id) DO NOTHING RETURNING id`
      if (inserted.length) return json({ data: incoming })
      continue
    }
    const merged = mergeData(rows[0].data, incoming)
    const updated = await sql`UPDATE family_progress SET data = ${JSON.stringify(merged)}::jsonb, version = version + 1, updated_at = now()
      WHERE id = ${id} AND version = ${rows[0].version} RETURNING id`
    if (updated.length) return json({ data: merged })
  }
  return json({ error: 'Busy, try again' }, 409)
}
