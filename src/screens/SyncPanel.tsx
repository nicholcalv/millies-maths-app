import { useState } from 'react'
import { linkDevice, normaliseCode, startFamilySync, stopSync, syncNow, useSync } from '../state/sync'

function ago(ms: number | null): string {
  if (!ms) return 'never'
  const mins = Math.round((Date.now() - ms) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  return hours < 24 ? `${hours} h ago` : new Date(ms).toLocaleDateString('en-AU')
}

export function SyncPanel() {
  const sync = useSync()
  const [entering, setEntering] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [confirmStop, setConfirmStop] = useState(false)

  const statusText: Record<string, string> = {
    syncing: 'Syncing…',
    ok: `Synced ${ago(sync.lastSync)}`,
    error: `Couldn't sync: ${sync.message ?? 'unknown error'}`,
    unavailable: sync.message ?? 'Sync is not available yet.',
  }

  return (
    <section className="panel">
      <h2>Sync between devices</h2>
      {sync.code ? (
        <>
          <p>This device is linked. To link the iPad or laptop, open the app there, go to Grown-ups, choose “Link this device” and enter this family code:</p>
          <p className="family-code">{sync.code}</p>
          <p className={`muted ${sync.status === 'error' || sync.status === 'unavailable' ? 'warn' : ''}`}>{statusText[sync.status] ?? ''}</p>
          <div className="setting-actions">
            <button type="button" className="small-btn" onClick={() => void syncNow()} disabled={sync.status === 'syncing'}>Sync now</button>
            {confirmStop ? (
              <button type="button" className="small-btn danger" onClick={() => { stopSync(); setConfirmStop(false) }}>Yes, unlink this device</button>
            ) : (
              <button type="button" className="small-btn" onClick={() => setConfirmStop(true)}>Unlink this device…</button>
            )}
          </div>
          <p className="muted small">Keep the code private: anyone with it can see and change Millie's progress.</p>
        </>
      ) : entering ? (
        <>
          <p>Enter the family code shown on the other device:</p>
          <input className="code-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
          {error && <p className="feedback bad">{error}</p>}
          <div className="setting-actions">
            <button
              type="button"
              className="small-btn"
              onClick={async () => {
                if (!normaliseCode(code)) return setError('That code should be 16 letters and numbers.')
                setError('')
                await linkDevice(code)
                setEntering(false)
              }}
            >
              Link this device
            </button>
            <button type="button" className="small-btn" onClick={() => setEntering(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          <p>Progress is saved on this device only. Turn on sync to share it between Millie's iPad and laptop.</p>
          <div className="setting-actions">
            <button type="button" className="small-btn" onClick={() => void startFamilySync()}>Turn on sync (first device)</button>
            <button type="button" className="small-btn" onClick={() => setEntering(true)}>Link this device (have a code)</button>
          </div>
        </>
      )}
    </section>
  )
}
