import type { IslandId, Skill } from '../engine/types'

/**
 * Skill map for Number and Algebra, Victorian Curriculum Mathematics Version 2.0,
 * Level 2 (safety net) to Level 4. Each skill is tagged with its VC2 content
 * description code and the skills it depends on.
 *
 * Order matters: skills are listed so that every prerequisite comes first.
 */
export const SKILLS: Skill[] = [
  // ---- Level 2 safety net ----
  { id: 'add20', code: 'VC2M2A02', level: 2, strand: 'Algebra', title: 'Addition facts to 20', kidTitle: 'Adding to 20', island: 'facts', prereqs: [], fact: true },
  { id: 'sub20', code: 'VC2M2A02', level: 2, strand: 'Algebra', title: 'Subtraction facts to 20', kidTitle: 'Taking away to 20', island: 'facts', prereqs: ['add20'], fact: true },
  { id: 'x2', code: 'VC2M2A03', level: 2, strand: 'Algebra', title: 'Multiplication facts for twos, doubling and halving', kidTitle: 'Twos and doubles', island: 'facts', prereqs: [], fact: true },
  { id: 'pv-hundreds', code: 'VC2M2N02', level: 2, strand: 'Number', title: 'Place value of two- and three-digit numbers', kidTitle: 'Hundreds, tens and ones', island: 'place-value', prereqs: [] },
  { id: 'half-quarter', code: 'VC2M2N03', level: 2, strand: 'Number', title: 'Halves, quarters and eighths', kidTitle: 'Halves and quarters', island: 'fractions', prereqs: [] },

  // ---- Level 3 ----
  { id: 'odd-even', code: 'VC2M3N01', level: 3, strand: 'Number', title: 'Odd and even numbers', kidTitle: 'Odd or even?', island: 'place-value', prereqs: ['x2'] },
  { id: 'pv-10000', code: 'VC2M3N02', level: 3, strand: 'Number', title: 'Read, represent and order numbers beyond 10 000', kidTitle: 'Giant numbers', island: 'place-value', prereqs: ['pv-hundreds'] },
  { id: 'rename', code: 'VC2M3N02', level: 3, strand: 'Number', title: 'Rename numbers in different ways (e.g. 1574 = 15 hundreds and 74 ones)', kidTitle: 'Number makeovers', island: 'place-value', prereqs: ['pv-10000'] },
  { id: 'facts-big', code: 'VC2M3A02', level: 3, strand: 'Algebra', title: 'Extend addition and subtraction facts to larger numbers (e.g. 70 + 50)', kidTitle: 'Big number facts', island: 'strategies', prereqs: ['add20', 'sub20', 'pv-hundreds'] },
  { id: 'add-3digit', code: 'VC2M3N04', level: 3, strand: 'Number', title: 'Add two- and three-digit numbers using place value', kidTitle: 'Adding big numbers', island: 'strategies', prereqs: ['facts-big'] },
  { id: 'sub-3digit', code: 'VC2M3N04', level: 3, strand: 'Number', title: 'Subtract two- and three-digit numbers using place value', kidTitle: 'Subtracting big numbers', island: 'strategies', prereqs: ['add-3digit'] },
  { id: 'inverse-add', code: 'VC2M3A01', level: 3, strand: 'Algebra', title: 'Addition and subtraction as inverses; find unknowns in number sentences', kidTitle: 'Missing numbers', island: 'strategies', prereqs: ['sub20'] },
  { id: 'x5x10', code: 'VC2M3A03', level: 3, strand: 'Algebra', title: 'Multiplication facts for 5 and 10', kidTitle: 'Fives and tens', island: 'facts', prereqs: ['x2'], fact: true },
  { id: 'x3x4', code: 'VC2M3A03', level: 3, strand: 'Algebra', title: 'Multiplication facts for 3 and 4', kidTitle: 'Threes and fours', island: 'facts', prereqs: ['x2'], fact: true },
  { id: 'div-3-4-5-10', code: 'VC2M3A03', level: 3, strand: 'Algebra', title: 'Division facts for 2, 3, 4, 5 and 10', kidTitle: 'Sharing facts', island: 'facts', prereqs: ['x5x10', 'x3x4'], fact: true },
  { id: 'unit-fractions', code: 'VC2M3N03', level: 3, strand: 'Number', title: 'Unit fractions as equal parts of a whole', kidTitle: 'One part of the whole', island: 'fractions', prereqs: ['half-quarter'] },
  { id: 'fraction-multiples', code: 'VC2M3N03', level: 3, strand: 'Number', title: 'Multiples of unit fractions; complete the whole', kidTitle: 'Making a whole', island: 'fractions', prereqs: ['unit-fractions'] },
  { id: 'money-3', code: 'VC2M3N07', level: 3, strand: 'Number', title: 'Dollars and cents; represent money values in different ways', kidTitle: 'Dollars and cents', island: 'money', prereqs: ['pv-hundreds'] },
  { id: 'estimate-3', code: 'VC2M3N06', level: 3, strand: 'Number', title: 'Estimate to check the reasonableness of calculations', kidTitle: 'Good guesses', island: 'strategies', prereqs: ['facts-big'] },
  { id: 'word-3', code: 'VC2M3N08', level: 3, strand: 'Number', title: 'Solve additive word problems with number sentences', kidTitle: 'Story problems', island: 'strategies', prereqs: ['add-3digit', 'sub-3digit'] },

  // ---- Level 4 ----
  { id: 'x6-9', code: 'VC2M4A02', level: 4, strand: 'Algebra', title: 'Multiplication facts for 6, 7, 8 and 9 (up to 10 × 10)', kidTitle: 'Tricky tables', island: 'facts', prereqs: ['x3x4', 'x5x10'], fact: true },
  { id: 'div-all', code: 'VC2M4A02', level: 4, strand: 'Algebra', title: 'Division facts related to tables up to 10 × 10', kidTitle: 'All the sharing facts', island: 'facts', prereqs: ['x6-9', 'div-3-4-5-10'], fact: true },
  { id: 'multiples', code: 'VC2M4N02', level: 4, strand: 'Number', title: 'Number sequences of multiples of 3, 4, 6, 7, 8 and 9', kidTitle: 'Skip-count patterns', island: 'facts', prereqs: ['x6-9'] },
  { id: 'x10-100', code: 'VC2M4N05', level: 4, strand: 'Number', title: 'Multiply and divide by 10 and 100 using place value', kidTitle: 'Times ten machine', island: 'place-value', prereqs: ['pv-10000', 'x5x10'] },
  { id: 'unknown-addsub', code: 'VC2M4A01', level: 4, strand: 'Algebra', title: 'Find unknown values in addition and subtraction equations', kidTitle: 'Mystery numbers', island: 'strategies', prereqs: ['inverse-add', 'add-3digit'] },
  { id: 'mental-addsub', code: 'VC2M4N06', level: 4, strand: 'Number', title: 'Efficient strategies for adding and subtracting larger numbers', kidTitle: 'Clever adding', island: 'strategies', prereqs: ['add-3digit', 'sub-3digit'] },
  { id: 'mult-2by1', code: 'VC2M4N06', level: 4, strand: 'Number', title: 'Multiply two-digit numbers by one-digit numbers', kidTitle: 'Bigger times', island: 'strategies', prereqs: ['x6-9', 'x10-100'] },
  { id: 'rounding', code: 'VC2M4N07', level: 4, strand: 'Number', title: 'Round and estimate to check calculations', kidTitle: 'Rounding', island: 'strategies', prereqs: ['estimate-3', 'pv-10000'] },
  { id: 'change-5c', code: 'VC2M4N08', level: 4, strand: 'Number', title: 'Purchases and change to the nearest 5 cents', kidTitle: 'Giving change', island: 'money', prereqs: ['money-3', 'sub-3digit'] },
  { id: 'decimals', code: 'VC2M4N01', level: 4, strand: 'Number', title: 'Tenths and hundredths in decimal notation', kidTitle: 'Decimals', island: 'fractions', prereqs: ['unit-fractions', 'pv-10000'] },
  { id: 'frac-decimal', code: 'VC2M4N03', level: 4, strand: 'Number', title: 'Connect fractions and decimal notation', kidTitle: 'Fractions as decimals', island: 'fractions', prereqs: ['decimals', 'fraction-multiples'] },
  { id: 'equiv-fractions', code: 'VC2M4N03', level: 4, strand: 'Number', title: 'Equivalent fractions with related denominators', kidTitle: 'Same size fractions', island: 'fractions', prereqs: ['fraction-multiples', 'x3x4'] },
  { id: 'fraction-line', code: 'VC2M4N04', level: 4, strand: 'Number', title: 'Count by halves, thirds and quarters; place them on a number line', kidTitle: 'Fraction number line', island: 'fractions', prereqs: ['fraction-multiples'] },
  { id: 'word-4', code: 'VC2M4N09', level: 4, strand: 'Number', title: 'Model practical problems with addition, subtraction, multiplication and division', kidTitle: 'Tricky story problems', island: 'strategies', prereqs: ['word-3', 'mult-2by1'] },
]

export const SKILL_BY_ID: Record<string, Skill> = Object.fromEntries(SKILLS.map((s) => [s.id, s]))

export interface Island {
  id: IslandId
  name: string
  emoji: string
  blurb: string
}

export const ISLANDS: Island[] = [
  { id: 'facts', name: 'Fact Falls', emoji: '🌊', blurb: 'Number facts and times tables' },
  { id: 'place-value', name: 'Place Value Peaks', emoji: '⛰️', blurb: 'Big numbers and place value' },
  { id: 'strategies', name: 'Strategy Shores', emoji: '🏖️', blurb: 'Adding, subtracting and problem solving' },
  { id: 'fractions', name: 'Fraction Forest', emoji: '🌳', blurb: 'Fractions and decimals' },
  { id: 'money', name: 'Money Market', emoji: '🪙', blurb: 'Dollars, cents and change' },
]

/** All skills that depend on this one, directly or indirectly. */
export function descendants(id: string): Set<string> {
  const out = new Set<string>()
  let grew = true
  while (grew) {
    grew = false
    for (const s of SKILLS) {
      if (out.has(s.id)) continue
      if (s.prereqs.some((p) => p === id || out.has(p))) {
        out.add(s.id)
        grew = true
      }
    }
  }
  return out
}

/** All skills this one depends on, directly or indirectly. */
export function ancestors(id: string): Set<string> {
  const out = new Set<string>()
  const stack = [...(SKILL_BY_ID[id]?.prereqs ?? [])]
  while (stack.length) {
    const p = stack.pop()!
    if (out.has(p)) continue
    out.add(p)
    stack.push(...SKILL_BY_ID[p].prereqs)
  }
  return out
}
