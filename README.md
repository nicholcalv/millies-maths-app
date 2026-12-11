# Maths Islands

A maths tutoring app for Millie (Year 5 in 2027), aligned to the **Victorian Curriculum Mathematics Version 2.0**. It finds her gaps with short placement missions, then builds a 15-minute daily adventure with adaptive practice, mastery tracking and spaced review, wrapped in islands, creatures and games.

See the full plan: [Millie's Maths App: Plan](https://claude.ai/artifact/6AFCcXZYsTceQUtDXVu839).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine and curriculum tests
npm run build      # production build in dist/ (installable web app)
```

On the iPad, open the deployed site in Safari, then Share → Add to Home Screen to install it like an app.

## How it's organised

| Folder | What's in it |
| --- | --- |
| `src/curriculum/skills.ts` | Skill map: Number and Algebra, Levels 2 to 4, each skill tagged with its VC2 code and prerequisites |
| `src/curriculum/generators.ts` | One question generator per skill (answers always computed), plus short lessons |
| `src/engine/` | Mastery rules, spaced review, adaptive placement, session builder |
| `src/screens/` | Onboarding, home (islands), placement missions, daily session, parent view |
| `src/games/` | Fact Dash |
| `src/state/store.ts` | All saved data (on-device for now; the place to add Supabase sync) |

## Learning rules

- **Mastery:** a skill is secure after 4 of the last 5 answers are right on the first try, across at least 2 different days.
- **Review:** secure skills come back after 2 days, 1 week, 3 weeks and 2 months. A miss makes the skill "shaky" again.
- **Placement:** passing a skill moves up to the skills that depend on it; failing one drops to its prerequisites. Skills marked secure by placement are re-checked in practice.
- **Easing off:** 3 wrong in a row on a new skill swaps in easier prerequisite questions.

## Not yet built

Supabase sync between devices, Measurement/Space/Statistics/Probability strands, Level 5 content, Pizza Shop and the other mini-games, AI-themed word problems, the printable term report.
