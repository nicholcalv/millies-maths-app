import { useState } from 'react'
import { ISLANDS, SKILLS, SKILL_BY_ID } from '../curriculum/skills'
import { frontier, stateOf, today } from '../engine/mastery'
import { companionOf, creatureFor, sessionsThisWeek, update, useData } from '../state/store'
import { Confetti } from '../ui/Confetti'

export type Route = 'session' | 'mission1' | 'mission2' | 'factdash' | 'parent'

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

export function Home({ go }: { go: (r: Route) => void }) {
  const data = useData()
  const buddy = companionOf(data)
  const week = sessionsThisWeek(data).length
  const goal = data.settings.weeklyGoal
  const focus = frontier(data.progress, 1)[0]
  const playedToday = data.sessions.some((s) => s.day === today())
  const chestReady = playedToday && data.chestDay !== today()
  const [treat, setTreat] = useState<{ stars: number; text: string } | null>(null)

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
          <span className="buddy-big">{buddy.emoji}</span>
          <div>
            <h1>Hi {data.profile?.name}!</h1>
            <p className="muted">{buddy.name} is ready to explore.</p>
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

      {(chestReady || treat) && (
        <div className="chest">
          {treat ? (
            <p>🎁 You found ⭐ {treat.stars} stars! {treat.text}</p>
          ) : (
            <button type="button" className="chest-btn" onClick={openChest}>🎁 Open today's mystery chest</button>
          )}
        </div>
      )}

      <h2 className="section-title">Your islands</h2>
      <div className="islands">
        {ISLANDS.map((isl) => {
          const skills = SKILLS.filter((s) => s.island === isl.id)
          const secure = skills.filter((s) => stateOf(data.progress, s.id).status === 'secure')
          const pct = Math.round((secure.length / skills.length) * 100)
          return (
            <div key={isl.id} className={`island island-${isl.id}`}>
              <div className="island-head">
                <span className="island-emoji">{isl.emoji}</span>
                <div>
                  <strong>{isl.name}</strong>
                  <div className="muted small">{isl.blurb}</div>
                </div>
              </div>
              <div className="island-bar"><div style={{ width: `${pct}%` }} /></div>
              <div className="creatures">
                {skills.map((s) => (
                  <span key={s.id} title={s.kidTitle} className={stateOf(data.progress, s.id).status === 'secure' ? 'creature' : 'egg'}>
                    {stateOf(data.progress, s.id).status === 'secure' ? creatureFor(s.id) : '🥚'}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <h2 className="section-title">Games</h2>
      <div className="games">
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
