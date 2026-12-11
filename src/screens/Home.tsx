import { useState } from 'react'
import { ISLANDS, SKILLS, SKILL_BY_ID } from '../curriculum/skills'
import { frontier, stateOf, today } from '../engine/mastery'
import { companionOf, creatureFor, sessionsThisWeek, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'
import { IslandMap } from './IslandMap'
import { useFestive } from '../ui/festive'
import { SantaHat } from '../ui/SantaHat'
import { allFacts, knownCount } from '../engine/tables'

export type Route = 'session' | 'mission1' | 'mission2' | 'factdash' | 'runner' | 'tables' | 'parent'

const CHEST_TREATS = [
  'Did you know? A group of flamingos is called a flamboyance. 🦩',
  'Joke: Why was 6 afraid of 7? Because 7 8 9! 😄',
  'Did you know? Wombat poo is cube-shaped! 🟫',
  'Joke: What do you call a number that can’t keep still? A roamin’ numeral! 🏛️',
  'Did you know? Kangaroos can’t walk backwards. 🦘',
  'Joke: Why did the student wear glasses in maths? To help with di-vision! 👓',
  'Did you know? An octopus has three hearts. 🐙',
  'Joke: What’s a maths teacher’s favourite place? Times Square! 🗽',
]

export function Home({ go }: { go: (r: Route, island?: string) => void }) {
  const data = useData()
  const festive = useFestive()
  const buddy = companionOf(data)
  const week = sessionsThisWeek(data).length
  const goal = data.settings.weeklyGoal
  const focus = frontier(data.progress, 1)[0]
  const playedToday = data.sessions.some((s) => s.day === today())
  const chestReady = playedToday && data.chestDay !== today()
  const [treat, setTreat] = useState<{ stars: number; text: string } | null>(null)
  const [openIsland, setOpenIsland] = useState<string | null>(null)
  const ready = frontier(data.progress, SKILLS.length)
  const buddyIsland = focus ? SKILL_BY_ID[focus].island : 'strategies'
  const placed = data.missions.numberDone && data.missions.factsDone

  const openChest = () => {
    const stars = 3 + Math.floor(Math.random() * 8)
    const text = CHEST_TREATS[Math.floor(Math.random() * CHEST_TREATS.length)]
    update((d) => ({ ...d, chestDay: today(), stars: d.stars + stars }))
    setTreat({ stars, text })
  }

  let main: { title: string; sub: string; route: Route; emoji: string }
  if (!data.missions.numberDone) main = { title: 'Mission 1: Number Explorer', sub: 'Find out where your adventure starts', route: 'mission1', emoji: '🧭' }
  else if (!data.missions.factsDone) main = { title: 'Mission 2: Fact Flash', sub: 'Quick-fire facts to tune up your buddy', route: 'mission2', emoji: '⚡' }
  else main = { title: "Today's adventure", sub: focus ? `New skill: ${SKILL_BY_ID[focus].kidTitle}` : 'Mixed review to keep your skills sharp', route: 'session', emoji: '🚀' }

  return (
    <div className="screen home">
      {treat && <Confetti count={60} />}
      <header className="home-header">
        <div className="hello">
          <span className="buddy-big">{buddy.emoji}{festive && <SantaHat />}</span>
          <div>
            <h1>{festive ? `Merry Christmas, ${data.profile?.name}! 🎄` : `Hi ${data.profile?.name}!`}</h1>
            <p className="muted">{festive ? `${buddy.name} has a Santa hat on and is ready to explore.` : `${buddy.name} is ready to explore.`}</p>
          </div>
        </div>
        <div className="stats">
          <span className="star-count">⭐ {data.stars}</span>
          <div className="week-goal" aria-label={`${week} of ${goal} adventures this week`}>
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={`goal-dot ${i < week ? 'done' : ''}`} />
            ))}
            <span className="muted small">this week</span>
          </div>
        </div>
      </header>

      <button type="button" className="hero-card" onClick={() => go(main.route)}>
        <span className="hero-emoji">{main.emoji}</span>
        <span className="hero-text">
          <strong>{main.title}</strong>
          <span>{main.sub}</span>
        </span>
        <span className="hero-go">➜</span>
      </button>

      <button type="button" className="tt-card" onClick={() => go('tables')}>
        <span className="tt-x">✖️</span>
        <span className="hero-text">
          <strong>Times Tables</strong>
          <span>{knownCount(data.tables ?? {})} of {allFacts().length} facts known</span>
        </span>
        <span className="tt-bar"><span style={{ width: `${(knownCount(data.tables ?? {}) / allFacts().length) * 100}%` }} /></span>
      </button>

      {treat && (
        <div className="chest">
          <p>🎁 You found ⭐ {treat.stars} stars! {treat.text}</p>
        </div>
      )}

      <IslandMap
        progress={data.progress}
        buddy={buddy.emoji}
        buddyIsland={buddyIsland}
        chestReady={chestReady && !treat}
        onIsland={setOpenIsland}
        onChest={openChest}
        festive={festive}
      />
      {chestReady && !treat && <p className="map-tip muted">🎁 {festive ? 'A Christmas present washed up on Strategy Shores. Tap it!' : 'A mystery chest washed up on Strategy Shores. Tap it!'}</p>}

      {openIsland && (() => {
        const isl = ISLANDS.find((i) => i.id === openIsland)!
        const skills = SKILLS.filter((s) => s.island === isl.id)
        const secure = skills.filter((s) => stateOf(data.progress, s.id).status === 'secure')
        const next = ready.find((id) => SKILL_BY_ID[id].island === isl.id)
        return (
          <div className="sheet-backdrop" onClick={() => setOpenIsland(null)}>
            <div className={`island-sheet island-${isl.id}`} role="dialog" aria-label={isl.name} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="sheet-close" aria-label="Close" onClick={() => setOpenIsland(null)}>✕</button>
              <div className="island-head">
                <span className="island-emoji">{isl.emoji}</span>
                <div>
                  <strong className="sheet-title">{isl.name}</strong>
                  <div className="muted">{isl.blurb}</div>
                </div>
              </div>
              <div className="island-bar"><div style={{ width: `${Math.round((secure.length / skills.length) * 100)}%` }} /></div>
              <p className="muted small">{secure.length} of {skills.length} creatures found</p>
              <ul className="sheet-skills">
                {skills.map((s) => {
                  const st = stateOf(data.progress, s.id).status
                  return (
                    <li key={s.id} className={st}>
                      <span className="sheet-icon">{st === 'secure' ? creatureFor(s.id) : '🥚'}</span>
                      <span>{s.kidTitle}</span>
                      {s.id === next && <span className="tag">Next</span>}
                    </li>
                  )
                })}
              </ul>
              <div className="sheet-actions">
                {!placed ? (
                  <button type="button" className="big-btn" onClick={() => go(main.route)}>{main.emoji} Start {main.title.split(':')[0]} first</button>
                ) : next ? (
                  <button type="button" className="big-btn" onClick={() => go('session', isl.id)}>⛵ Explore here</button>
                ) : secure.length === skills.length ? (
                  <button type="button" className="big-btn" onClick={() => go('session', isl.id)}>🔁 Keep it sharp</button>
                ) : (
                  <p className="muted">The path here opens when you finish skills on other islands. Try {buddyIsland === isl.id ? 'today’s adventure' : ISLANDS.find((i) => i.id === buddyIsland)?.name}!</p>
                )}
                {isl.id === 'facts' && (
                  <button type="button" className="small-btn" onClick={() => go('tables')}>✖️ Times Tables</button>
                )}
                {isl.id === 'facts' && (
                  <button type="button" className="small-btn" onClick={() => go('factdash')}>🏃 Fact Dash (best {data.factDashBest})</button>
                )}
                {isl.id === 'money' && <span className="small-btn soon">🍕 Pizza Shop opens soon</span>}
              </div>
            </div>
          </div>
        )
      })()}

      <h2 className="section-title">Games</h2>
      <div className="games">
        <button type="button" className="game-card" onClick={() => go('runner')}>
          <span className="game-emoji">{buddy.emoji}</span>
          <strong>Buddy Run</strong>
          <span className="muted small">Best: {data.runnerBest ?? 0}</span>
        </button>
        <button type="button" className="game-card" onClick={() => go('tables')}>
          <span className="game-emoji">⏱️</span>
          <strong>Speed Tables</strong>
          <span className="muted small">Best: {data.tablesBest ?? 0}</span>
        </button>
        <button type="button" className="game-card" onClick={() => go('factdash')}>
          <span className="game-emoji">🏃</span>
          <strong>Fact Dash</strong>
          <span className="muted small">Best: {data.factDashBest}</span>
        </button>
        <div className="game-card soon">
          <span className="game-emoji">🍕</span>
          <strong>Pizza Shop</strong>
          <span className="muted small">Coming soon</span>
        </div>
        <div className="game-card soon">
          <span className="game-emoji">🛒</span>
          <strong>Market Stall</strong>
          <span className="muted small">Coming soon</span>
        </div>
      </div>

      <footer className="home-footer">
        <button type="button" className="text-btn" onClick={() => go('parent')}>🔒 Grown-ups</button>
      </footer>
    </div>
  )
}
