import { choices, fmt, int, money, pick, shuffle } from '../engine/rng'
import type { Generator, Question, Rng } from '../engine/types'

/*
 * One question generator per skill. Every generator computes its own answer,
 * so questions are always correct whatever numbers are drawn.
 */

const NAMES = ['Millie', 'Ava', 'Noah', 'Ruby', 'Leo', 'Isla', 'Jack', 'Zara', 'Dad', 'Grandma']

function num(skillId: string, prompt: string, value: number, hints: string[], explanation: string, extra: Partial<Question> = {}): Question {
  const misconceptions = extra.misconceptions?.filter((m) => m.value !== value)
  return { skillId, prompt, answer: { kind: 'number', value }, hints, explanation, ...extra, misconceptions }
}

function choice(rng: Rng, skillId: string, prompt: string, correct: string, wrong: string[], hints: string[], explanation: string, extra: Partial<Question> = {}): Question {
  const c = choices(rng, correct, wrong)
  return { skillId, prompt, answer: { kind: 'choice', ...c }, hints, explanation, ...extra }
}

const frac = (n: number, d: number) => `${n}/${d}`

function mulFact(skillId: string, rng: Rng, tables: number[]): Question {
  const a = pick(rng, tables)
  const b = int(rng, 1, 10)
  const [x, y] = rng() < 0.5 ? [a, b] : [b, a]
  return num(
    skillId,
    `${x} × ${y} = ?`,
    x * y,
    [`Think of ${a} groups of ${b}.`, a === 9 ? `Nine trick: ${b} × 10 is ${b * 10}, then take away ${b}.` : `Skip count by ${a}s, ${b} times.`],
    `${x} × ${y} = ${x * y}. That's ${a} groups of ${b}.`,
    { misconceptions: [{ value: x + y, feedback: `That's ${x} + ${y}. This one is times, which means groups of.` }] },
  )
}

function divFact(skillId: string, rng: Rng, tables: number[]): Question {
  const d = pick(rng, tables)
  const q = int(rng, 1, 10)
  return num(skillId, `${d * q} ÷ ${d} = ?`, q, [`Think times: ${d} × ? = ${d * q}.`, `Share ${d * q} into ${d} equal groups.`], `${d} × ${q} = ${d * q}, so ${d * q} ÷ ${d} = ${q}.`)
}

function roundTo(n: number, unit: number): number {
  return Math.round(n / unit) * unit
}

/** Australian cash rounding to the nearest 5 cents. */
export function cashRound(cents: number): number {
  return Math.round(cents / 5) * 5
}

export const GENERATORS: Record<string, Generator> = {
  add20(rng) {
    const a = int(rng, 3, 12)
    const b = int(rng, 2, Math.min(9, 20 - a))
    const toTen = 10 - a
    return num('add20', `${a} + ${b} = ?`, a + b,
      a < 10 && b > toTen ? [`Make a ten: ${a} + ${toTen} = 10.`, `Then add the ${b - toTen} left over.`] : ['Start with the bigger number and count on.'],
      `${a} + ${b} = ${a + b}.`,
      { misconceptions: [{ value: a + b - 1, feedback: 'So close! Check by counting on one at a time.' }, { value: a + b + 1, feedback: 'So close! Check by counting on one at a time.' }] })
  },

  sub20(rng) {
    const c = int(rng, 11, 20)
    const b = int(rng, 3, 9)
    return num('sub20', `${c} − ${b} = ?`, c - b, [`Think addition: ${b} + ? = ${c}.`, `Jump back to 10 first, then the rest.`], `${b} + ${c - b} = ${c}, so ${c} − ${b} = ${c - b}.`,
      { misconceptions: [{ value: c + b, feedback: 'That is adding. Take away means the answer is smaller.' }] })
  },

  x2(rng) {
    const r = rng()
    if (r < 0.4) return mulFact('x2', rng, [2])
    if (r < 0.7) {
      const n = int(rng, 6, 45)
      return num('x2', `Double ${n} = ?`, n * 2, [`Double the tens, then double the ones.`], `Double ${n} = ${n * 2}.`)
    }
    const n = int(rng, 3, 30) * 2
    return num('x2', `Half of ${n} = ?`, n / 2, [`Halve the tens, then halve the ones.`, `What doubles to make ${n}?`], `${n / 2} + ${n / 2} = ${n}, so half of ${n} is ${n / 2}.`)
  },

  'pv-hundreds'(rng) {
    if (rng() < 0.5) {
      const h = int(rng, 1, 9), t = int(rng, 1, 9), o = int(rng, 0, 9)
      const n = h * 100 + t * 10 + o
      return num('pv-hundreds', `In ${n}, what is the ${t} worth?`, t * 10, ['Which place is it in: hundreds, tens or ones?'], `The ${t} is in the tens place, so it is worth ${t} tens = ${t * 10}.`,
        { visual: { kind: 'placeValue', digits: [h, t, o], labels: ['hundreds', 'tens', 'ones'] }, misconceptions: [{ value: t, feedback: `The ${t} is in the tens place, so it's worth ${t} tens, not ${t} ones.` }] })
    }
    const h = int(rng, 1, 9), o = int(rng, 1, 9)
    return num('pv-hundreds', `Write the number: ${h} hundreds, 0 tens and ${o} ones.`, h * 100 + o, ['Zero is a placeholder. It keeps the tens place empty.'], `${h} hundreds, 0 tens and ${o} ones is ${h}0${o}.`,
      { misconceptions: [{ value: h * 10 + o, feedback: `Don't forget the zero! Without it, ${h}${o} means ${h} tens.` }] })
  },

  'half-quarter'(rng) {
    const parts = pick(rng, [2, 4, 8])
    const shaded = int(rng, 1, parts - 1)
    const correct = frac(shaded, parts)
    return choice(rng, 'half-quarter', 'What fraction is shaded?', correct, [frac(parts - shaded, parts), frac(shaded, parts * 2), frac(1, shaded + 1), frac(shaded, parts + 1)],
      ['Count the equal parts altogether. That is the bottom number.', 'Count the shaded parts. That is the top number.'],
      `${shaded} of the ${parts} equal parts are shaded, so it's ${correct}.`, { visual: { kind: 'fractionBar', parts, shaded } })
  },

  'odd-even'(rng) {
    const n = int(rng, 11, 999)
    const isEven = n % 2 === 0
    return choice(rng, 'odd-even', `Is ${n} odd or even?`, isEven ? 'Even' : 'Odd', [isEven ? 'Odd' : 'Even'],
      ['Only the ones digit matters.', 'Even numbers end in 0, 2, 4, 6 or 8.'],
      `${n} ends in ${n % 10}, so it is ${isEven ? 'even' : 'odd'}.`)
  },

  'pv-10000'(rng) {
    const r = rng()
    const n = int(rng, 10000, 99999)
    if (r < 0.4) {
      const digits = String(n).split('').map(Number)
      const places = ['ten thousands', 'thousands', 'hundreds', 'tens', 'ones']
      const i = int(rng, 0, 3)
      const value = digits[i] * 10 ** (4 - i)
      if (digits[i] === 0) return GENERATORS['pv-10000'](rng)
      return num('pv-10000', `In ${fmt(n)}, what is the ${digits[i]} in the ${places[i]} place worth?`, value, ['Count how many places it is from the right.'], `It's ${digits[i]} ${places[i]} = ${fmt(value)}.`,
        { visual: { kind: 'placeValue', digits, labels: ['10 000s', '1000s', '100s', '10s', '1s'] }, misconceptions: [{ value: digits[i], feedback: `The digit is ${digits[i]}, but it's in the ${places[i]} place, so it's worth much more.` }] })
    }
    if (r < 0.7) {
      const others = shuffle(rng, [n + 1000, n - 100, Number(String(n).split('').reverse().join('')), n + 10]).filter((x) => x !== n && x >= 10000 && x <= 99999)
      const all = [n, ...others.slice(0, 2)]
      const biggest = Math.max(...all)
      return choice(rng, 'pv-10000', 'Which number is the biggest?', fmt(biggest), all.filter((x) => x !== biggest).map(fmt),
        ['Compare the ten thousands first, then the thousands, and so on.'], `${fmt(biggest)} is the biggest.`)
    }
    const th = int(rng, 11, 19), h = int(rng, 1, 9), o = int(rng, 1, 9)
    const words: Record<number, string> = { 11: 'eleven', 12: 'twelve', 13: 'thirteen', 14: 'fourteen', 15: 'fifteen', 16: 'sixteen', 17: 'seventeen', 18: 'eighteen', 19: 'nineteen' }
    const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
    const value = th * 1000 + h * 100 + o
    return num('pv-10000', `Write in numerals: ${words[th]} thousand, ${ones[h]} hundred and ${ones[o]}.`, value, ['There are no tens, so you need a zero in the tens place.'], `${words[th]} thousand, ${ones[h]} hundred and ${ones[o]} is ${fmt(value)}.`,
      { misconceptions: [{ value: th * 100 + h * 10 + o, feedback: 'Check the zero in the tens place, and that there are 5 digits.' }] })
  },

  rename(rng) {
    if (rng() < 0.5) {
      const th = int(rng, 1, 9), h = int(rng, 0, 9), rest = int(rng, 10, 99)
      const n = th * 1000 + h * 100 + rest
      const hundreds = th * 10 + h
      return num('rename', `${n} = ? hundreds and ${rest} ones`, hundreds, [`Each thousand is 10 hundreds.`, `${th} thousands = ${th * 10} hundreds.`], `${th} thousands is ${th * 10} hundreds, plus ${h} more makes ${hundreds} hundreds.`,
        { misconceptions: [{ value: h, feedback: `Remember the thousands can be renamed as hundreds too. ${th} thousands = ${th * 10} hundreds.` }] })
    }
    const k = int(rng, 2, 9)
    return pick<() => Question>(rng, [
      () => num('rename', `${k} thousands = ? hundreds`, k * 10, ['10 hundreds make 1 thousand.'], `${k} thousands = ${k * 10} hundreds.`),
      () => num('rename', `${k} hundreds = ? tens`, k * 10, ['10 tens make 1 hundred.'], `${k} hundreds = ${k * 10} tens.`),
    ])()
  },

  'facts-big'(rng) {
    const unit = pick(rng, [10, 100])
    const a = int(rng, 2, 9), b = int(rng, 2, 9)
    if (rng() < 0.5) {
      return num('facts-big', `${a * unit} + ${b * unit} = ?`, (a + b) * unit, [`You know ${a} + ${b} = ${a + b}.`, `So ${a} ${unit === 10 ? 'tens' : 'hundreds'} + ${b} ${unit === 10 ? 'tens' : 'hundreds'} = ${a + b} ${unit === 10 ? 'tens' : 'hundreds'}.`], `${a} + ${b} = ${a + b}, so ${a * unit} + ${b * unit} = ${(a + b) * unit}.`)
    }
    const big = a + b
    return num('facts-big', `${big * unit} − ${b * unit} = ?`, a * unit, [`You know ${big} − ${b} = ${a}.`], `${big} − ${b} = ${a}, so ${big * unit} − ${b * unit} = ${a * unit}.`)
  },

  'add-3digit'(rng) {
    const a = int(rng, 25, 699), b = int(rng, 15, 299)
    const ha = Math.floor(a / 100) * 100, hb = Math.floor(b / 100) * 100
    const ta = Math.floor((a % 100) / 10) * 10, tb = Math.floor((b % 100) / 10) * 10
    return num('add-3digit', `${a} + ${b} = ?`, a + b,
      ['Split both numbers into hundreds, tens and ones.', `Hundreds: ${ha} + ${hb} = ${ha + hb}. Tens: ${ta} + ${tb} = ${ta + tb}. Ones: ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}.`],
      `${ha + hb} + ${ta + tb} + ${(a % 10) + (b % 10)} = ${a + b}.`,
      { misconceptions: [{ value: a + b - 10, feedback: "Nearly! Did you forget to carry a ten?" }, { value: a + b - 100, feedback: 'Nearly! Did you forget to carry a hundred?' }] })
  },

  'sub-3digit'(rng) {
    const a = int(rng, 150, 900), b = int(rng, 25, a - 20)
    const wrong = Number(String(a).padStart(3, '0').split('').map((d, i) => Math.abs(Number(d) - Number(String(b).padStart(3, '0')[i]))).join(''))
    return num('sub-3digit', `${a} − ${b} = ?`, a - b,
      [`Count up from ${b} to ${a}: first to the next ten, then hundreds, then the rest.`, `Or take away ${Math.floor(b / 100) * 100} first, then ${b % 100}.`],
      `${b} + ${a - b} = ${a}, so ${a} − ${b} = ${a - b}.`,
      { misconceptions: wrong !== a - b ? [{ value: wrong, feedback: "It looks like the smaller digit was taken from the bigger one in each place. When the top digit is smaller, trade a ten or hundred first." }] : [] })
  },

  'inverse-add'(rng) {
    const a = int(rng, 12, 60), b = int(rng, 5, 39)
    return rng() < 0.5
      ? num('inverse-add', `${a} + ? = ${a + b}`, b, [`Subtraction undoes addition: ${a + b} − ${a} = ?`], `${a + b} − ${a} = ${b}, so ${a} + ${b} = ${a + b}.`, { misconceptions: [{ value: a + a + b, feedback: `That adds them up. We need the number that goes with ${a} to make ${a + b}.` }] })
      : num('inverse-add', `? − ${b} = ${a}`, a + b, [`Addition undoes subtraction: ${a} + ${b} = ?`], `${a} + ${b} = ${a + b}, so ${a + b} − ${b} = ${a}.`, { misconceptions: [{ value: a - b, feedback: `Try checking: does that number take away ${b} make ${a}?` }] })
  },

  x5x10: (rng) => mulFact('x5x10', rng, [5, 10]),
  x3x4: (rng) => mulFact('x3x4', rng, [3, 4]),
  'div-3-4-5-10': (rng) => divFact('div-3-4-5-10', rng, [2, 3, 4, 5, 10]),

  'unit-fractions'(rng) {
    const parts = pick(rng, [2, 3, 4, 5, 6, 8, 10])
    const item = pick(rng, ['pizza', 'cake', 'chocolate bar', 'sandwich', 'watermelon'])
    if (rng() < 0.5) {
      return choice(rng, 'unit-fractions', 'What fraction is shaded?', frac(1, parts), [frac(1, parts + 1), frac(parts, 1), frac(1, parts - 1)],
        ['How many equal parts is the whole cut into?'], `The whole has ${parts} equal parts and 1 is shaded, so it's ${frac(1, parts)}.`, { visual: { kind: 'fractionBar', parts, shaded: 1 } })
    }
    return choice(rng, 'unit-fractions', `A ${item} is cut into ${parts} equal pieces. What fraction is one piece?`, frac(1, parts), [frac(parts, 1), frac(1, parts + 2), frac(2, parts)],
      ['The bottom number is how many equal pieces in the whole.'], `One of ${parts} equal pieces is ${frac(1, parts)}.`)
  },

  'fraction-multiples'(rng) {
    const parts = pick(rng, [3, 4, 5, 6, 8])
    const shaded = int(rng, 2, parts - 1)
    if (rng() < 0.5) {
      return choice(rng, 'fraction-multiples', 'What fraction is shaded?', frac(shaded, parts), [frac(parts - shaded, parts), frac(shaded, parts - shaded), frac(1, parts)],
        ['Count the shaded parts for the top number.'], `${shaded} out of ${parts} equal parts: ${frac(shaded, parts)}.`, { visual: { kind: 'fractionBar', parts, shaded } })
    }
    return choice(rng, 'fraction-multiples', `${frac(shaded, parts)} is shaded. How much more makes one whole?`, frac(parts - shaded, parts), [frac(shaded, parts), frac(1, parts), frac(parts - shaded, shaded)],
      [`One whole is ${frac(parts, parts)}.`, `${parts} − ${shaded} = ${parts - shaded}.`], `${frac(shaded, parts)} + ${frac(parts - shaded, parts)} = ${frac(parts, parts)} = one whole.`, { visual: { kind: 'fractionBar', parts, shaded } })
  },

  'money-3'(rng) {
    const r = rng()
    if (r < 0.35) {
      const c = int(rng, 105, 995)
      return num('money-3', `How many cents is ${money(c)}?`, c, ['$1 = 100 cents.'], `${money(c)} is ${Math.floor(c / 100)} dollars and ${c % 100} cents = ${c} cents.`)
    }
    if (r < 0.7) {
      const coins = shuffle(rng, [200, 100, 50, 20, 10, 5]).slice(0, int(rng, 3, 5)).sort((a, b) => b - a)
      const total = coins.reduce((a, b) => a + b, 0)
      return num('money-3', 'How much money is this, in cents?', total, ['Start with the biggest coins.', '$2 = 200 cents, $1 = 100 cents.'], `${coins.map((c) => (c >= 100 ? '$' + c / 100 : c + 'c')).join(' + ')} = ${total} cents = ${money(total)}.`, { visual: { kind: 'coins', cents: coins } })
    }
    const c = int(rng, 105, 995)
    return choice(rng, 'money-3', `Which is the same as ${c} cents?`, money(c), [money(c * 10), money(Math.floor(c / 10)), '$' + c], ['100 cents make a dollar.'], `${c} cents = ${money(c)}.`)
  },

  'estimate-3'(rng) {
    const a = int(rng, 21, 89), b = int(rng, 21, 89)
    const est = roundTo(a, 10) + roundTo(b, 10)
    return choice(rng, 'estimate-3', `About how much is ${a} + ${b}? Round each number to the nearest 10 first.`, String(est), [String(est + 10), String(est - 20), String(est * 10)],
      [`${a} is close to ${roundTo(a, 10)}.`, `${b} is close to ${roundTo(b, 10)}.`], `${roundTo(a, 10)} + ${roundTo(b, 10)} = ${est}, so the answer is about ${est}.`)
  },

  'word-3'(rng) {
    const name = pick(rng, NAMES)
    return pick<() => Question>(rng, [
      () => {
        const a = int(rng, 120, 450), b = int(rng, 35, 250)
        return num('word-3', `${name} has ${a} stickers and gets ${b} more for their birthday. How many stickers now?`, a + b, ['Getting more means the total gets bigger.', `Write it as ${a} + ${b} = ?`], `${a} + ${b} = ${a + b} stickers.`)
      },
      () => {
        const a = int(rng, 300, 900), b = int(rng, 45, a - 50)
        return num('word-3', `The school fete baked ${a} cupcakes and sold ${b}. How many are left?`, a - b, ['"Left" means take away.', `Write it as ${a} − ${b} = ?`], `${a} − ${b} = ${a - b} cupcakes left.`, { misconceptions: [{ value: a + b, feedback: 'Selling cupcakes means there are fewer left, so take away.' }] })
      },
      () => {
        const a = int(rng, 140, 480), b = int(rng, a + 40, 900)
        return num('word-3', `The red team scored ${a} points and the blue team scored ${b}. How many more points did blue score?`, b - a, ['"How many more" means find the difference.', `${a} + ? = ${b}`], `${b} − ${a} = ${b - a} more points.`)
      },
    ])()
  },

  'x6-9': (rng) => mulFact('x6-9', rng, [6, 7, 8, 9]),
  'div-all': (rng) => divFact('div-all', rng, [6, 7, 8, 9]),

  multiples(rng) {
    const m = pick(rng, [3, 4, 6, 7, 8, 9])
    const start = int(rng, 1, 5)
    const seq = [0, 1, 2, 3].map((i) => m * (start + i))
    return num('multiples', `What comes next? ${seq.join(', ')}, ?`, m * (start + 4), [`What is added each time?`, `It goes up by ${m} each time.`], `It goes up by ${m}: ${seq.at(-1)} + ${m} = ${m * (start + 4)}.`)
  },

  'x10-100'(rng) {
    const r = rng()
    const n = int(rng, 3, 95)
    if (r < 0.4) return num('x10-100', `${n} × 10 = ?`, n * 10, ['Every digit moves one place to the left.'], `${n} × 10 = ${n * 10}. Each digit is worth 10 times more.`)
    if (r < 0.7) return num('x10-100', `${n} × 100 = ?`, n * 100, ['Every digit moves two places to the left.'], `${n} × 100 = ${fmt(n * 100)}.`, { misconceptions: [{ value: n * 10, feedback: 'That is × 10. × 100 moves each digit two places.' }] })
    return num('x10-100', `${n * 10} ÷ 10 = ?`, n, ['Every digit moves one place to the right.'], `${n * 10} ÷ 10 = ${n}.`)
  },

  'unknown-addsub'(rng) {
    const a = int(rng, 35, 250), b = int(rng, 25, 250)
    return pick<() => Question>(rng, [
      () => num('unknown-addsub', `${a} + ? = ${a + b}`, b, [`Use subtraction: ${a + b} − ${a}.`], `${a + b} − ${a} = ${b}.`),
      () => num('unknown-addsub', `? − ${b} = ${a}`, a + b, [`Use addition: ${a} + ${b}.`], `${a} + ${b} = ${a + b}, so ${a + b} − ${b} = ${a}.`),
      () => num('unknown-addsub', `${a + b} − ? = ${a}`, b, [`What do you take from ${a + b} to leave ${a}?`, `${a + b} − ${a} = ?`], `${a + b} − ${b} = ${a}.`),
    ])()
  },

  'mental-addsub'(rng) {
    const near = int(rng, 2, 8) * 100 - int(rng, 1, 3)
    const b = int(rng, 120, 480)
    const diff = Math.ceil(near / 100) * 100 - near
    return rng() < 0.5
      ? num('mental-addsub', `${near} + ${b} = ?`, near + b, [`${near} is very close to ${near + diff}.`, `Add ${near + diff}, then take away ${diff}.`], `${near + diff} + ${b} = ${near + diff + b}, take away ${diff} = ${near + b}.`)
      : num('mental-addsub', `${b + near} − ${near} = ?`, b, [`Take away ${near + diff}, then add ${diff} back.`], `${b + near} − ${near + diff} = ${b - diff}, add back ${diff} = ${b}.`)
  },

  'mult-2by1'(rng) {
    const a = int(rng, 12, 49), b = int(rng, 3, 9)
    const t = Math.floor(a / 10) * 10, o = a % 10
    return num('mult-2by1', `${a} × ${b} = ?`, a * b, [`Split ${a} into ${t} and ${o}.`, `${t} × ${b} = ${t * b} and ${o} × ${b} = ${o * b}.`], `${t * b} + ${o * b} = ${a * b}.`,
      { misconceptions: [{ value: t * b + o, feedback: `Don't forget to multiply the ${o} ones by ${b} too.` }] })
  },

  rounding(rng) {
    const unit = pick(rng, [10, 100, 1000])
    const n = unit === 1000 ? int(rng, 1200, 9800) : int(rng, unit * 1.2, unit * 99)
    const name = unit === 10 ? 'ten' : unit === 100 ? 'hundred' : 'thousand'
    const ans = roundTo(n, unit)
    return num('rounding', `Round ${fmt(n)} to the nearest ${name}.`, ans, [`Is it closer to ${fmt(Math.floor(n / unit) * unit)} or ${fmt(Math.ceil(n / unit) * unit)}?`, 'Halfway or more rounds up.'], `${fmt(n)} is closer to ${fmt(ans)}.`)
  },

  'change-5c'(rng) {
    if (rng() < 0.4) {
      const c = int(rng, 101, 999)
      const r = cashRound(c)
      if (r === c) return GENERATORS['change-5c'](rng)
      return { skillId: 'change-5c', prompt: `Paying with cash, ${money(c)} rounds to what? (nearest 5 cents)`, answer: { kind: 'number', value: r / 100, prefix: '$', decimals: 2 }, hints: ['Look at the last digit.', '1 and 2 round down to 0. 3 and 4 round up to 5. 6 and 7 round down to 5. 8 and 9 round up to the next 10.'], explanation: `${money(c)} rounds to ${money(r)}.` }
    }
    const price = int(rng, 15, 90) * 5
    const paid = pick(rng, [500, 1000, 2000].filter((p) => p > price))
    const item = pick(rng, ['a drink', 'a sausage sizzle', 'a book', 'some stickers', 'a hot chocolate'])
    return { skillId: 'change-5c', prompt: `You buy ${item} for ${money(price)} and pay with ${money(paid)}. How much change?`, answer: { kind: 'number', value: (paid - price) / 100, prefix: '$', decimals: 2 }, hints: [`Count up from ${money(price)} to the next dollar.`, `Then count up to ${money(paid)}.`], explanation: `${money(paid)} − ${money(price)} = ${money(paid - price)}.` }
  },

  decimals(rng) {
    const r = rng()
    if (r < 0.35) {
      const k = int(rng, 1, 9)
      return { skillId: 'decimals', prompt: 'Write the shaded part as a decimal.', visual: { kind: 'fractionBar', parts: 10, shaded: k }, answer: { kind: 'number', value: k / 10, decimals: 1 }, hints: ['Each part is one-tenth, 0.1.'], explanation: `${k} tenths = 0.${k}.` }
    }
    if (r < 0.7) {
      const w = int(rng, 1, 9), t = int(rng, 1, 9), h = int(rng, 1, 9)
      const place = pick(rng, ['tenths', 'hundredths'] as const)
      return num('decimals', `In ${w}.${t}${h}, which digit is in the ${place} place?`, place === 'tenths' ? t : h, ['The first digit after the point is tenths. The second is hundredths.'], `In ${w}.${t}${h}, ${t} is tenths and ${h} is hundredths.`)
    }
    const a = int(rng, 1, 9), b = int(rng, 10, 99)
    const x = a / 10, y = b / 100
    const bigger = x > y ? x : y
    return choice(rng, 'decimals', `Which is bigger: ${x.toFixed(1)} or ${y.toFixed(2)}?`, bigger === x ? x.toFixed(1) : y.toFixed(2), [bigger === x ? y.toFixed(2) : x.toFixed(1)], ['Compare tenths first. Write both with 2 decimal places.'], `${x.toFixed(2)} vs ${y.toFixed(2)}: ${bigger === x ? x.toFixed(1) : y.toFixed(2)} is bigger.`)
  },

  'frac-decimal'(rng) {
    if (rng() < 0.5) {
      const k = int(rng, 1, 9)
      return { skillId: 'frac-decimal', prompt: `Write ${frac(k, 10)} as a decimal.`, answer: { kind: 'number', value: k / 10, decimals: 1 }, hints: ['Tenths go in the first place after the point.'], explanation: `${frac(k, 10)} = 0.${k}.` }
    }
    const k = int(rng, 11, 99)
    return { skillId: 'frac-decimal', prompt: `Write ${frac(k, 100)} as a decimal.`, answer: { kind: 'number', value: k / 100, decimals: 2 }, hints: ['Hundredths go in the second place after the point.'], explanation: `${frac(k, 100)} = 0.${k}.`, misconceptions: [{ value: k / 10, feedback: `That's ${k} tenths. We need ${k} hundredths, which has 2 digits after the point.` }] }
  },

  'equiv-fractions'(rng) {
    const [n, d] = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5]] as const)
    const k = int(rng, 2, 4)
    return num('equiv-fractions', `${frac(n, d)} = ?/${d * k}`, n * k, [`The bottom number was multiplied by ${k}.`, `Do the same to the top number.`], `${frac(n, d)} = ${frac(n * k, d * k)} because ${n} × ${k} = ${n * k} and ${d} × ${k} = ${d * k}.`,
      { visual: { kind: 'fractionBar', parts: d, shaded: n } })
  },

  'fraction-line'(rng) {
    const d = pick(rng, [2, 3, 4])
    const max = pick(rng, [1, 2])
    const k = int(rng, 1, d * max - 1)
    const whole = Math.floor(k / d), rem = k % d
    const name = rem === 0 ? String(whole) : whole > 0 ? `${whole} ${frac(rem, d)}` : frac(k, d)
    return {
      skillId: 'fraction-line',
      prompt: `Put ${name} on the number line.`,
      answer: { kind: 'numberLine', min: 0, max, steps: d * max, target: k / d, minLabel: '0', maxLabel: String(max) },
      hints: [`Each jump is ${frac(1, d)}.`, `Count ${k} jumps from 0.`],
      explanation: `${name} is ${k} jumps of ${frac(1, d)} from 0.`,
    }
  },

  'word-4'(rng) {
    const name = pick(rng, NAMES)
    return pick<() => Question>(rng, [
      () => {
        const packs = int(rng, 3, 9), per = int(rng, 4, 9)
        return num('word-4', `${name} buys ${packs} packs of juice boxes. Each pack has ${per}. How many juice boxes?`, packs * per, ['Equal groups means multiply.'], `${packs} × ${per} = ${packs * per}.`, { misconceptions: [{ value: packs + per, feedback: 'Each pack has the same number, so it is groups of: multiply.' }] })
      },
      () => {
        const teams = int(rng, 3, 9), size = int(rng, 4, 8)
        return num('word-4', `${teams * size} kids are put into teams of ${size}. How many teams?`, teams, ['Sharing into equal groups means divide.', `${size} × ? = ${teams * size}`], `${teams * size} ÷ ${size} = ${teams} teams.`)
      },
      () => {
        const price = int(rng, 3, 9), n = int(rng, 4, 9)
        return { skillId: 'word-4', prompt: `Footy tickets cost $${price} each. ${name} buys ${n} tickets. How much is that?`, answer: { kind: 'number', value: price * n, prefix: '$' }, hints: ['Same price for each ticket: multiply.'], explanation: `${n} × $${price} = $${price * n}.` }
      },
      () => {
        const a = int(rng, 4, 9), b = int(rng, 12, 25), spent = int(rng, 10, a * b - 5)
        return { skillId: 'word-4', prompt: `${name} saves $${a} a week for ${b} weeks, then spends $${spent}. How much is left?`, answer: { kind: 'number', value: a * b - spent, prefix: '$' }, hints: [`First find the savings: ${a} × ${b}.`, 'Then take away what was spent.'], explanation: `${a} × ${b} = ${a * b}, and ${a * b} − ${spent} = ${a * b - spent}.` }
      },
    ])()
  },
}

/** Short teaching notes shown before the first practice of a new skill. */
export const LESSONS: Record<string, string[]> = {
  add20: ['Find a friendly ten. 8 + 5: 8 needs 2 to make 10.', 'Then add what is left: 10 + 3 = 13.'],
  sub20: ['Subtraction is the opposite of addition.', 'For 15 − 7, ask: 7 + what = 15? The answer is 8.'],
  x2: ['Times 2 is the same as doubling.', 'Halving is the opposite of doubling: half of 18 is 9 because 9 + 9 = 18.'],
  'pv-hundreds': ['Each place is worth 10 times the place on its right.', 'In 472, the 4 is 400, the 7 is 70 and the 2 is 2.'],
  'half-quarter': ['A fraction needs equal parts.', 'The bottom number says how many equal parts. The top says how many we have.'],
  'odd-even': ['Even numbers can be shared into 2 equal groups.', 'Just look at the last digit: 0, 2, 4, 6 or 8 means even.'],
  'pv-10000': ['Big numbers have a ten thousands place.', 'We put a small space to make them easy to read: 45 302.'],
  rename: ['Numbers can be renamed: 1574 is 1 thousand 5 hundreds, or 15 hundreds.', 'Every 10 of one place makes 1 of the next place.'],
  'facts-big': ['Use facts you know: 7 + 5 = 12.', 'So 7 tens + 5 tens = 12 tens = 120.'],
  'add-3digit': ['Split into hundreds, tens and ones.', 'Add each part, then put them back together.'],
  'sub-3digit': ['You can count up from the smaller number to the bigger one.', 'Jump to the next ten, then hundreds, then the rest.'],
  'inverse-add': ['Addition and subtraction undo each other.', 'If 25 + ? = 40, then 40 − 25 = 15.'],
  x5x10: ['Times 10: the digits move one place left. 7 × 10 = 70.', 'Times 5 is half of times 10. 7 × 5 = half of 70 = 35.'],
  x3x4: ['Times 4 is double, double. 6 × 4: double 6 is 12, double 12 is 24.', 'Times 3 is double and one more group. 6 × 3 = 12 + 6 = 18.'],
  'div-3-4-5-10': ['Division is sharing into equal groups.', 'Use times facts: 20 ÷ 4 = 5 because 4 × 5 = 20.'],
  'unit-fractions': ['A unit fraction is one equal part.', 'Cut into 5 equal parts, each part is one-fifth, 1/5.'],
  'fraction-multiples': ['3/5 means 3 parts when the whole has 5 equal parts.', 'The whole is 5/5. So 3/5 + 2/5 makes one whole.'],
  'money-3': ['$1 = 100 cents.', '$3.45 is 3 dollars and 45 cents, or 345 cents.'],
  'estimate-3': ['Round numbers to make them easy, then calculate.', 'This tells you roughly what the answer should be.'],
  'word-3': ['Read the story. Are things joining, being taken away, or being compared?', 'Write a number sentence, then solve it.'],
  'x6-9': ['Times 6 is double times 3. Times 8 is double times 4.', 'Times 9: times 10 then take one group away. 9 × 7 = 70 − 7 = 63.'],
  'div-all': ['Every times fact has division facts too.', '7 × 8 = 56, so 56 ÷ 8 = 7 and 56 ÷ 7 = 8.'],
  multiples: ['Multiples go up by the same amount every time.', 'Find the jump, then keep going.'],
  'x10-100': ['× 10 moves every digit one place left. × 100 moves two places.', '÷ 10 moves every digit one place right.'],
  'unknown-addsub': ['Find the mystery number by doing the opposite.', 'In ? − 30 = 45, add back: 45 + 30 = 75.'],
  'mental-addsub': ['Numbers near a hundred are easy to use. 398 is 400 − 2.', '398 + 245 = 400 + 245 − 2 = 643.'],
  'mult-2by1': ['Split the bigger number into tens and ones.', '23 × 4 = 20 × 4 + 3 × 4 = 80 + 12 = 92.'],
  rounding: ['Find the two round numbers either side.', 'Which is closer? Exactly halfway rounds up.'],
  'change-5c': ['We have no 1c or 2c coins, so cash totals round to the nearest 5 cents.', 'To find change, count up from the price to the money paid.'],
  decimals: ['The first place after the point is tenths: 0.1 is one-tenth.', 'The second place is hundredths: 0.01 is one-hundredth.'],
  'frac-decimal': ['3/10 is three tenths, written 0.3.', '27/100 is twenty-seven hundredths, written 0.27.'],
  'equiv-fractions': ['Cut every piece into the same number of smaller pieces.', '1/2: cut each half into 2 and you get 2/4. Same amount!'],
  'fraction-line': ['Split the space between 0 and 1 into equal jumps.', 'Quarters: 4 jumps between 0 and 1. 3/4 is 3 jumps.'],
  'word-4': ['Equal groups means multiply. Sharing equally means divide.', 'Some problems need two steps. Do one step at a time.'],
}
