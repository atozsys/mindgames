// The pages. One question is one page. Edit freely, but keep the ids: saved answers use them.
// "{n}" becomes the other person's name. This portal is for all ages, so keep it friendly.
export type Question = { id: string; q: string } & (
  | { t: 'text'; tips?: string[] }
  | { t: 'pick'; o: string[] }
  | { t: 'ab'; o: string[] }
  | { t: 'rate'; lo: string; hi: string }
  | { t: 'date' }
  | { t: 'sign' }
)
export interface Chapter { id: string; name: string; emoji: string; qs: Question[] }
export interface Page { key: string; n: number; chapter: Chapter; q: Question }

const text = (id: string, q: string, tips?: string[]): Question => ({ id, q, t: 'text', tips })
const pick = (id: string, q: string, ...o: string[]): Question => ({ id, q, t: 'pick', o })
const ab = (id: string, a: string, b: string): Question => ({ id, q: `${a} or ${b}?`, t: 'ab', o: [a, b] })
const rate = (id: string, q: string, lo: string, hi: string): Question => ({ id, q, t: 'rate', lo, hi })

export const CHAPTERS: Chapter[] = [
  { id: 'me', name: 'All about me', emoji: '🙋', qs: [
    text('nick', 'What do people call you when they like you?'), text('nick2', 'And when they are angry with you?'), { id: 'bday', q: 'When do I owe you a cake?', t: 'date' },
    text('three', 'You, in three words', ['Trouble', 'Tired', 'Iconic']), pick('mood', 'Your mood right now', 'Happy', 'Chaotic', 'Bored', 'Unstoppable', 'Sleepy', 'Hungry'),
    pick('owl', 'When are you most awake?', 'Sunrise', 'Lunch', 'After sunset', 'Only on holidays'), text('talent', 'Your most useless talent'), text('never', 'Something you have never done but want to'),
    text('job', 'What did you want to be when you were little?'),
  ] },
  { id: 'fav', name: 'Favourites', emoji: '🍒', qs: [
    text('song', 'The song you play on repeat'), text('film', 'A film you can quote by heart'), text('food', 'The food that fixes everything', ['Biryani', 'Pizza', 'Maggi', 'Ice cream']),
    pick('drink', 'Buy you a...', 'Hot chocolate', 'Chai', 'Milkshake', 'Lemonade', 'Something with an umbrella'), text('place', 'Your favourite place on earth'), text('smell', 'A smell you love'),
    text('game', 'The game you always win'), text('book', 'A book or show you would start all over again'), text('person', 'Your favourite person, apart from me'),
  ] },
  { id: 'first', name: 'First impressions', emoji: '👀', qs: [
    text('saw', 'Your very first thought about {n}'), text('now', 'And what you think now'), pick('face', 'What did you notice first about {n}?', 'Smile', 'Voice', 'Hair', 'Shoes', 'Attitude', 'The jokes'),
    rate('trouble', 'How much trouble is {n}?', 'Angel', 'Hide the biscuits'), text('film2', 'If {n} was a film, what is the title?'), text('better', 'The best thing about {n}'), text('annoy', 'The funniest habit {n} has'),
    pick('animal', '{n} is basically a...', 'Cat', 'Golden retriever', 'Fox', 'Panda', 'Dragon', 'Very confident pigeon'),
  ] },
  { id: 'ab', name: 'This or that', emoji: '⚡', qs: [
    ab('a1', 'Call', 'Text'), ab('a2', 'Mountains', 'Beach'), ab('a3', 'Stay in', 'Go out'), ab('a4', 'Early', 'Fashionably late'), ab('a5', 'Save it', 'Spend it'),
    ab('a6', 'Sweet', 'Salty'), ab('a7', 'Long drive', 'Long nap'), ab('a8', 'Big party', 'Two friends'), ab('a9', 'Plan', 'No plan'), ab('a10', 'Cats', 'Dogs'),
  ] },
  { id: 'heart', name: 'From the heart', emoji: '💛', qs: [
    pick('care', 'How do you show people you care?', 'Kind words', 'Time', 'Gifts', 'Helping out', 'Hugs', 'Memes'), text('day', 'Your perfect day, from start to finish'), text('green', 'What makes you trust someone?'),
    text('proud', 'Something you are quietly proud of'), text('laugh', 'The last time you laughed until it hurt'), text('hero', 'Someone you look up to, and why'), text('songus', 'A song for our friendship'),
  ] },
  { id: 'secret', name: 'Secrets', emoji: '🤫', qs: [
    text('admit', 'A small thing you have never told anyone'), text('excuse', 'Your best excuse ever'), text('fear', 'Something you are a little afraid of'), text('pretend', 'Something you only pretend to like'),
    text('embarrass', 'Your most embarrassing moment'), text('crybook', 'A film or book that made you cry'),
  ] },
  { id: 'rateme', name: 'Rate me', emoji: '⭐', qs: [
    rate('r2', '{n}’s jokes', 'Please stop', 'Comedy special'), rate('r3', '{n}’s replies', 'Carrier pigeon', 'Instant'), rate('r4', '{n}’s style', 'Pyjamas', 'Runway'), rate('r1', '{n}’s singing', 'Broken fan', 'World tour'),
    rate('r5', 'How safe is a secret with {n}?', 'Front page', 'Vault'), rate('r6', 'How well does {n} know you?', 'Who?', 'Scarily'), rate('r7', 'Us, as a team', 'Oh no', 'Unstoppable'),
  ] },
  { id: 'us', name: 'You and me', emoji: '🤝', qs: [
    text('mem', 'Your favourite moment with me so far'), text('lift', 'We are stuck in a lift for two hours. What happens?'), pick('roles', 'In a treasure hunt, {n} is the...', 'Brains', 'Driver', 'Distraction', 'One who gets lost'), text('rule', 'One rule for the two of us'),
    text('trip', 'Where are we going first?', ['Goa', 'The mountains', 'Paris', 'Your sofa']), text('five', 'Us, five years from now'), text('more', 'Something we should do more often'),
  ] },
  { id: 'last', name: 'The last page', emoji: '🖋️', qs: [
    text('wish', 'A wish for {n}'), text('advice', 'One piece of advice for {n}'), text('forget', 'What should {n} never forget?'), pick('stamp', 'Stamp this friendship', 'Forever', 'Legendary', 'Under review', 'Top secret', 'Best decision ever'),
    { id: 'sign', q: 'Sign here', t: 'sign' },
  ] },
]
export const PAGES: Page[] = CHAPTERS.flatMap((chapter) => chapter.qs.map((q) => ({ key: `${chapter.id}.${q.id}`, chapter, q }))).map((p, i) => ({ ...p, n: i + 1 }))
export const PAGE_KEYS = new Set(PAGES.map((p) => p.key))
export const REACTS = ['😂', '🔥', '❤️', '😮', '👏']
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const SIGNS: [number, string][] = [[20, 'Capricorn'], [19, 'Aquarius'], [21, 'Pisces'], [20, 'Aries'], [21, 'Taurus'], [21, 'Gemini'], [23, 'Cancer'], [23, 'Leo'], [23, 'Virgo'], [23, 'Libra'], [22, 'Scorpio'], [22, 'Sagittarius']]
export const zodiac = (m: number, d: number) => SIGNS[(m - 1 + (d >= SIGNS[m - 1][0] ? 1 : 0)) % 12][1]
export const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]{20,59000}$/

/** One page of a shared book. `theirs` stays empty until both have answered. */
export interface Entry { mine?: string; ready?: boolean; theirs?: string; react?: string; got?: string }
export interface Ask { id: string; mine: boolean; q: string; a: string | null }
export type State = 'new' | 'turn' | 'wait' | 'open' | 'blank'
export const stateOf = (e: Entry | undefined, seen: boolean): State => (e?.mine && e.theirs ? (seen ? 'open' : 'new') : e?.mine ? 'wait' : e?.ready ? 'turn' : 'blank')

/** How alike two people are, in percent, once enough pages with fixed choices are open. */
export function alike(pages: Record<string, Entry>): number | null {
  let sum = 0
  let n = 0
  for (const { key, q } of PAGES) {
    const e = pages[key]
    if (!e?.mine || !e.theirs || !['pick', 'ab', 'rate'].includes(q.t)) continue
    n++
    sum += q.t === 'rate' ? Math.max(0, 1 - Math.abs(+e.mine - +e.theirs) / 5) : +(e.mine === e.theirs)
  }
  return n >= 4 ? Math.round((sum / n) * 100) : null
}
