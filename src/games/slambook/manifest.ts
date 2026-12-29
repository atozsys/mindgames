import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'slambook',
  name: 'Slambook',
  emoji: '📒',
  tagline: 'One question a page · for two friends',
  description: 'The notebook friends pass around, for two. Every page has one question. Answer it, and as soon as your friend has answered too, you both see what the other wrote.',
  category: 'word',
  tags: ['friends', 'questions', 'two-player', 'online', 'social', 'quiz'],
  status: 'live',
  added: '2026-12-29',
  colors: ['#fb7185', '#7f1d3f'],
  path: '/slambook',
  load: () => import('./Slambook'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  onlineOnly: 'Swapping answers with your friend',
  idleMinutes: 5,
  howToPlay: [
    'Pick a friend from your friends list, or share a link with someone who has no account.',
    'Choose any page in the index and answer its question. Pages that need you are pinned on top.',
    'Your answer stays sealed until the other person answers the same page. Then it opens for both of you.',
    'React to answers, and write your own questions under “Ask me anything”.',
  ],
  xpHelp: 'Every page you answer 3',
  xp: (s) => (s.modes.page?.plays ?? 0) * 3,
  summary: (s) => [['Pages answered', String(s.modes.page?.plays ?? 0)]],
}
export default game
