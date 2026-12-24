import type {
  AvatarId,
  BadgeItem,
  JoinStrokePair,
  PhonicsLetter,
  StageDefinition,
  WordItem,
} from '../types';

export const AVATAR_OPTIONS: Array<{
  id: AvatarId;
  name: string;
  tagline: string;
  imageUrl: string;
  ringColor: string;
}> = [
  {
    id: 'owl',
    name: 'Ollie Owl',
    tagline: 'Wise phonics guide',
    imageUrl: '/src/assets/images/mascot_sprout_owl_1797119198168.jpg',
    ringColor: 'ring-sky-400',
  },
  {
    id: 'lion',
    name: 'Leo Lion',
    tagline: 'Brave word builder',
    imageUrl: '/src/assets/images/avatar_leo_lion_1797119197612.jpg',
    ringColor: 'ring-amber-400',
  },
  {
    id: 'panda',
    name: 'Pip Panda',
    tagline: 'Happy letter tracer',
    imageUrl: '/src/assets/images/avatar_pip_panda_1797119198478.jpg',
    ringColor: 'ring-emerald-400',
  },
  {
    id: 'fox',
    name: 'Ruby Fox',
    tagline: 'Quick quiz star',
    imageUrl: '/src/assets/images/avatar_ruby_fox_1797119198511.jpg',
    ringColor: 'ring-orange-400',
  },
];

export const STAGE_MAP_BANNER = '/src/assets/images/stage_storybook_map_1797119198600.jpg';
export const REWARD_CHEST_IMAGE = '/src/assets/images/reward_trophy_chest_1797119199101.jpg';

export const LEARNING_STAGES: StageDefinition[] = [
  {
    id: 1,
    title: 'Stage 1: Letter Land',
    subtitle: 'A to Z Sounds & Recognition',
    description: 'Hear every letter sound, repeat aloud, and match letters to pictures.',
    colorClass: 'bg-sky-500',
    accentHex: '#0284C7',
    lessonCount: 26,
    unlockStars: 0,
  },
  {
    id: 2,
    title: 'Stage 2: Join & Connect',
    subtitle: 'Joining Alphabets Together',
    description: 'Trace connecting letter pairs and snap letter teams into words.',
    colorClass: 'bg-emerald-500',
    accentHex: '#10B981',
    lessonCount: 8,
    unlockStars: 5,
  },
  {
    id: 3,
    title: 'Stage 3: Blend Builders',
    subtitle: '3-Letter CVC Spelling',
    description: 'Join consonant, vowel, and consonant blocks to spell your first words.',
    colorClass: 'bg-orange-500',
    accentHex: '#F97316',
    lessonCount: 10,
    unlockStars: 12,
  },
  {
    id: 4,
    title: 'Stage 4: Sound Teams',
    subtitle: 'Digraphs & Letter Blends',
    description: 'Master letter teams like sh, ch, st, and fr through voice & spelling.',
    colorClass: 'bg-violet-600',
    accentHex: '#7C3AED',
    lessonCount: 8,
    unlockStars: 22,
  },
  {
    id: 5,
    title: 'Stage 5: Super Speller',
    subtitle: '4 & 5-Letter Word Mastery',
    description: 'Spell longer words by sound, repeat clearly, and conquer the grand quiz.',
    colorClass: 'bg-amber-500',
    accentHex: '#D97706',
    lessonCount: 8,
    unlockStars: 35,
  },
];

export const ALPHABET_DATA: PhonicsLetter[] = [
  { letter: 'A', lowercase: 'a', phoneme: '/æ/', soundCue: 'ah', spokenHint: 'A says ah', exampleWord: 'Apple', emoji: '🍎', accentBg: 'bg-rose-50', accentText: 'text-rose-700', accentBorder: 'border-rose-200' },
  { letter: 'B', lowercase: 'b', phoneme: '/b/', soundCue: 'buh', spokenHint: 'B says buh', exampleWord: 'Ball', emoji: '⚽', accentBg: 'bg-sky-50', accentText: 'text-sky-700', accentBorder: 'border-sky-200' },
  { letter: 'C', lowercase: 'c', phoneme: '/k/', soundCue: 'kuh', spokenHint: 'C says kuh', exampleWord: 'Cat', emoji: '🐱', accentBg: 'bg-amber-50', accentText: 'text-amber-700', accentBorder: 'border-amber-200' },
  { letter: 'D', lowercase: 'd', phoneme: '/d/', soundCue: 'duh', spokenHint: 'D says duh', exampleWord: 'Dog', emoji: '🐶', accentBg: 'bg-orange-50', accentText: 'text-orange-700', accentBorder: 'border-orange-200' },
  { letter: 'E', lowercase: 'e', phoneme: '/ɛ/', soundCue: 'eh', spokenHint: 'E says eh', exampleWord: 'Egg', emoji: '🥚', accentBg: 'bg-yellow-50', accentText: 'text-yellow-700', accentBorder: 'border-yellow-200' },
  { letter: 'F', lowercase: 'f', phoneme: '/f/', soundCue: 'fuh', spokenHint: 'F says fff', exampleWord: 'Fish', emoji: '🐟', accentBg: 'bg-cyan-50', accentText: 'text-cyan-700', accentBorder: 'border-cyan-200' },
  { letter: 'G', lowercase: 'g', phoneme: '/g/', soundCue: 'guh', spokenHint: 'G says guh', exampleWord: 'Goat', emoji: '🐐', accentBg: 'bg-emerald-50', accentText: 'text-emerald-700', accentBorder: 'border-emerald-200' },
  { letter: 'H', lowercase: 'h', phoneme: '/h/', soundCue: 'huh', spokenHint: 'H says huh', exampleWord: 'Hat', emoji: '🎩', accentBg: 'bg-indigo-50', accentText: 'text-indigo-700', accentBorder: 'border-indigo-200' },
  { letter: 'I', lowercase: 'i', phoneme: '/ɪ/', soundCue: 'ih', spokenHint: 'I says ih', exampleWord: 'Igloo', emoji: '🧊', accentBg: 'bg-sky-50', accentText: 'text-sky-700', accentBorder: 'border-sky-200' },
  { letter: 'J', lowercase: 'j', phoneme: '/dʒ/', soundCue: 'juh', spokenHint: 'J says juh', exampleWord: 'Jam', emoji: '🍓', accentBg: 'bg-pink-50', accentText: 'text-pink-700', accentBorder: 'border-pink-200' },
  { letter: 'K', lowercase: 'k', phoneme: '/k/', soundCue: 'kuh', spokenHint: 'K says kuh', exampleWord: 'Kite', emoji: '🪁', accentBg: 'bg-violet-50', accentText: 'text-violet-700', accentBorder: 'border-violet-200' },
  { letter: 'L', lowercase: 'l', phoneme: '/l/', soundCue: 'luh', spokenHint: 'L says lll', exampleWord: 'Lion', emoji: '🦁', accentBg: 'bg-amber-50', accentText: 'text-amber-700', accentBorder: 'border-amber-200' },
  { letter: 'M', lowercase: 'm', phoneme: '/m/', soundCue: 'muh', spokenHint: 'M says mmm', exampleWord: 'Moon', emoji: '🌙', accentBg: 'bg-indigo-50', accentText: 'text-indigo-700', accentBorder: 'border-indigo-200' },
  { letter: 'N', lowercase: 'n', phoneme: '/n/', soundCue: 'nuh', spokenHint: 'N says nnn', exampleWord: 'Nest', emoji: '🪺', accentBg: 'bg-teal-50', accentText: 'text-teal-700', accentBorder: 'border-teal-200' },
  { letter: 'O', lowercase: 'o', phoneme: '/ɒ/', soundCue: 'aw', spokenHint: 'O says aw', exampleWord: 'Octopus', emoji: '🐙', accentBg: 'bg-orange-50', accentText: 'text-orange-700', accentBorder: 'border-orange-200' },
  { letter: 'P', lowercase: 'p', phoneme: '/p/', soundCue: 'puh', spokenHint: 'P says puh', exampleWord: 'Pig', emoji: '🐷', accentBg: 'bg-pink-50', accentText: 'text-pink-700', accentBorder: 'border-pink-200' },
  { letter: 'Q', lowercase: 'q', phoneme: '/kw/', soundCue: 'kwuh', spokenHint: 'Q says kwuh', exampleWord: 'Queen', emoji: '👑', accentBg: 'bg-purple-50', accentText: 'text-purple-700', accentBorder: 'border-purple-200' },
  { letter: 'R', lowercase: 'r', phoneme: '/r/', soundCue: 'ruh', spokenHint: 'R says rrr', exampleWord: 'Rabbit', emoji: '🐰', accentBg: 'bg-rose-50', accentText: 'text-rose-700', accentBorder: 'border-rose-200' },
  { letter: 'S', lowercase: 's', phoneme: '/s/', soundCue: 'suh', spokenHint: 'S says sss', exampleWord: 'Sun', emoji: '☀️', accentBg: 'bg-yellow-50', accentText: 'text-yellow-700', accentBorder: 'border-yellow-200' },
  { letter: 'T', lowercase: 't', phoneme: '/t/', soundCue: 'tuh', spokenHint: 'T says tuh', exampleWord: 'Tiger', emoji: '🐯', accentBg: 'bg-orange-50', accentText: 'text-orange-700', accentBorder: 'border-orange-200' },
  { letter: 'U', lowercase: 'u', phoneme: '/ʌ/', soundCue: 'uh', spokenHint: 'U says uh', exampleWord: 'Umbrella', emoji: '☂️', accentBg: 'bg-violet-50', accentText: 'text-violet-700', accentBorder: 'border-violet-200' },
  { letter: 'V', lowercase: 'v', phoneme: '/v/', soundCue: 'vuh', spokenHint: 'V says vvv', exampleWord: 'Van', emoji: '🚐', accentBg: 'bg-sky-50', accentText: 'text-sky-700', accentBorder: 'border-sky-200' },
  { letter: 'W', lowercase: 'w', phoneme: '/w/', soundCue: 'wuh', spokenHint: 'W says wuh', exampleWord: 'Whale', emoji: '🐳', accentBg: 'bg-cyan-50', accentText: 'text-cyan-700', accentBorder: 'border-cyan-200' },
  { letter: 'X', lowercase: 'x', phoneme: '/ks/', soundCue: 'ks', spokenHint: 'X says ks', exampleWord: 'Box', emoji: '📦', accentBg: 'bg-amber-50', accentText: 'text-amber-700', accentBorder: 'border-amber-200' },
  { letter: 'Y', lowercase: 'y', phoneme: '/j/', soundCue: 'yuh', spokenHint: 'Y says yuh', exampleWord: 'Yak', emoji: '🐃', accentBg: 'bg-emerald-50', accentText: 'text-emerald-700', accentBorder: 'border-emerald-200' },
  { letter: 'Z', lowercase: 'z', phoneme: '/z/', soundCue: 'zuh', spokenHint: 'Z says zzz', exampleWord: 'Zebra', emoji: '🦓', accentBg: 'bg-slate-100', accentText: 'text-slate-700', accentBorder: 'border-slate-300' },
];

export const JOIN_STROKE_PAIRS: JoinStrokePair[] = [
  {
    id: 'join-ab',
    pair: 'ab',
    first: 'a',
    second: 'b',
    soundCue: 'ah plus buh makes ab, as in cab!',
    sampleWord: 'cab',
    sampleGraphemes: ['c', 'a', 'b'],
    emoji: '🚕',
    svgPath: 'M 70 155 C 55 155, 55 110, 85 110 C 110 110, 110 155, 95 155 C 125 155, 145 120, 165 60 L 165 155 C 165 115, 215 115, 215 140 C 215 162, 165 162, 165 145',
    startPoint: { x: 70, y: 155 },
    midPoint: { x: 135, y: 135 },
    endPoint: { x: 215, y: 140 },
  },
  {
    id: 'join-at',
    pair: 'at',
    first: 'a',
    second: 't',
    soundCue: 'ah plus tuh makes at, as in cat!',
    sampleWord: 'cat',
    sampleGraphemes: ['c', 'a', 't'],
    emoji: '🐱',
    svgPath: 'M 75 155 C 55 155, 55 110, 88 110 C 112 110, 112 155, 102 155 C 130 155, 155 125, 172 65 L 172 145 C 172 160, 196 160, 212 145',
    startPoint: { x: 75, y: 155 },
    midPoint: { x: 140, y: 138 },
    endPoint: { x: 212, y: 145 },
  },
  {
    id: 'join-ch',
    pair: 'ch',
    first: 'c',
    second: 'h',
    soundCue: 'c and h join together to say ch, as in chat!',
    sampleWord: 'chat',
    sampleGraphemes: ['ch', 'a', 't'],
    emoji: '💬',
    svgPath: 'M 105 115 C 65 105, 60 155, 102 155 C 132 155, 152 115, 168 60 L 168 155 C 168 115, 215 115, 215 155',
    startPoint: { x: 105, y: 115 },
    midPoint: { x: 140, y: 135 },
    endPoint: { x: 215, y: 155 },
  },
  {
    id: 'join-sh',
    pair: 'sh',
    first: 's',
    second: 'h',
    soundCue: 's and h join together to say shhh, as in ship!',
    sampleWord: 'ship',
    sampleGraphemes: ['sh', 'i', 'p'],
    emoji: '🚢',
    svgPath: 'M 105 115 C 75 105, 75 130, 95 135 C 115 140, 110 160, 75 155 C 118 158, 150 120, 168 60 L 168 155 C 168 115, 215 115, 215 155',
    startPoint: { x: 105, y: 115 },
    midPoint: { x: 142, y: 135 },
    endPoint: { x: 215, y: 155 },
  },
  {
    id: 'join-th',
    pair: 'th',
    first: 't',
    second: 'h',
    soundCue: 't and h join together to say th, as in thumb!',
    sampleWord: 'thumb',
    sampleGraphemes: ['th', 'u', 'mb'],
    emoji: '👍',
    svgPath: 'M 90 65 L 90 145 C 90 160, 125 158, 155 120 L 168 60 L 168 155 C 168 115, 215 115, 215 155',
    startPoint: { x: 90, y: 65 },
    midPoint: { x: 135, y: 140 },
    endPoint: { x: 215, y: 155 },
  },
  {
    id: 'join-ee',
    pair: 'ee',
    first: 'e',
    second: 'e',
    soundCue: 'two e letters join to say eee, as in bee!',
    sampleWord: 'bee',
    sampleGraphemes: ['b', 'ee'],
    emoji: '🐝',
    svgPath: 'M 65 135 L 110 130 C 110 105, 65 105, 65 135 C 65 162, 115 162, 138 135 L 185 130 C 185 105, 140 105, 140 135 C 140 162, 195 162, 215 145',
    startPoint: { x: 65, y: 135 },
    midPoint: { x: 138, y: 135 },
    endPoint: { x: 215, y: 145 },
  },
  {
    id: 'join-in',
    pair: 'in',
    first: 'i',
    second: 'n',
    soundCue: 'i and n join to say in, as in pin!',
    sampleWord: 'pin',
    sampleGraphemes: ['p', 'i', 'n'],
    emoji: '📌',
    svgPath: 'M 88 108 L 88 148 C 88 162, 122 155, 145 125 L 145 155 C 145 112, 185 112, 185 155 C 185 112, 222 112, 222 155',
    startPoint: { x: 88, y: 108 },
    midPoint: { x: 130, y: 142 },
    endPoint: { x: 222, y: 155 },
  },
  {
    id: 'join-oo',
    pair: 'oo',
    first: 'o',
    second: 'o',
    soundCue: 'two o letters join to say ooo, as in moon!',
    sampleWord: 'moon',
    sampleGraphemes: ['m', 'oo', 'n'],
    emoji: '🌙',
    svgPath: 'M 108 130 C 108 105, 62 105, 62 132 C 62 160, 108 160, 108 130 C 122 122, 142 122, 152 130 C 152 160, 198 160, 198 132 C 198 105, 152 105, 152 130',
    startPoint: { x: 108, y: 130 },
    midPoint: { x: 132, y: 124 },
    endPoint: { x: 198, y: 132 },
  },
];

export const WORD_CURRICULUM: WordItem[] = [
  // Stage 3: CVC Words
  { id: 'w-cat', word: 'CAT', stage: 3, emoji: '🐱', phonemes: ['c', 'a', 't'], hint: 'A furry pet that says meow', onset: 'C', rime: 'AT' },
  { id: 'w-dog', word: 'DOG', stage: 3, emoji: '🐶', phonemes: ['d', 'o', 'g'], hint: 'A friendly pet that barks', onset: 'D', rime: 'OG' },
  { id: 'w-sun', word: 'SUN', stage: 3, emoji: '☀️', phonemes: ['s', 'u', 'n'], hint: 'Bright and warm in the sky', onset: 'S', rime: 'UN' },
  { id: 'w-hat', word: 'HAT', stage: 3, emoji: '🎩', phonemes: ['h', 'a', 't'], hint: 'You wear it on your head', onset: 'H', rime: 'AT' },
  { id: 'w-pig', word: 'PIG', stage: 3, emoji: '🐷', phonemes: ['p', 'i', 'g'], hint: 'A pink farm animal', onset: 'P', rime: 'IG' },
  { id: 'w-bus', word: 'BUS', stage: 3, emoji: '🚌', phonemes: ['b', 'u', 's'], hint: 'Big yellow ride to school', onset: 'B', rime: 'US' },
  { id: 'w-bed', word: 'BED', stage: 3, emoji: '🛏️', phonemes: ['b', 'e', 'd'], hint: 'Cozy place where you sleep', onset: 'B', rime: 'ED' },
  { id: 'w-fox', word: 'FOX', stage: 3, emoji: '🦊', phonemes: ['f', 'o', 'x'], hint: 'Clever orange forest animal', onset: 'F', rime: 'OX' },
  { id: 'w-cup', word: 'CUP', stage: 3, emoji: '🥤', phonemes: ['c', 'u', 'p'], hint: 'Hold water or juice inside', onset: 'C', rime: 'UP' },
  { id: 'w-map', word: 'MAP', stage: 3, emoji: '🗺️', phonemes: ['m', 'a', 'p'], hint: 'Shows where treasure is hidden', onset: 'M', rime: 'AP' },

  // Stage 4: Digraphs & Blends
  { id: 'w-ship', word: 'SHIP', stage: 4, emoji: '🚢', phonemes: ['sh', 'i', 'p'], hint: 'Sails across the blue ocean', onset: 'SH', rime: 'IP' },
  { id: 'w-chat', word: 'CHAT', stage: 4, emoji: '💬', phonemes: ['ch', 'a', 't'], hint: 'Friendly talking with friends', onset: 'CH', rime: 'AT' },
  { id: 'w-star', word: 'STAR', stage: 4, emoji: '⭐', phonemes: ['st', 'a', 'r'], hint: 'Twinkles high in the night sky', onset: 'ST', rime: 'AR' },
  { id: 'w-frog', word: 'FROG', stage: 4, emoji: '🐸', phonemes: ['fr', 'o', 'g'], hint: 'Green jumper by the pond', onset: 'FR', rime: 'OG' },
  { id: 'w-tree', word: 'TREE', stage: 4, emoji: '🌳', phonemes: ['tr', 'ee'], hint: 'Tall plant with green leaves', onset: 'TR', rime: 'EE' },
  { id: 'w-drum', word: 'DRUM', stage: 4, emoji: '🥁', phonemes: ['dr', 'u', 'm'], hint: 'Tap it to make a beat', onset: 'DR', rime: 'UM' },
  { id: 'w-clap', word: 'CLAP', stage: 4, emoji: '👏', phonemes: ['cl', 'a', 'p'], hint: 'Put your hands together', onset: 'CL', rime: 'AP' },
  { id: 'w-fish', word: 'FISH', stage: 4, emoji: '🐟', phonemes: ['f', 'i', 'sh'], hint: 'Swims fast underwater', onset: 'F', rime: 'ISH' },

  // Stage 5: Super Speller (4-5 Letter Words)
  { id: 'w-apple', word: 'APPLE', stage: 5, emoji: '🍎', phonemes: ['a', 'pp', 'le'], hint: 'Crunchy red or green fruit', onset: 'AP', rime: 'PLE' },
  { id: 'w-cloud', word: 'CLOUD', stage: 5, emoji: '☁️', phonemes: ['cl', 'ou', 'd'], hint: 'Fluffy white shape in the sky', onset: 'CL', rime: 'OUD' },
  { id: 'w-train', word: 'TRAIN', stage: 5, emoji: '🚂', phonemes: ['tr', 'ai', 'n'], hint: 'Rides along metal tracks', onset: 'TR', rime: 'AIN' },
  { id: 'w-smile', word: 'SMILE', stage: 5, emoji: '😊', phonemes: ['sm', 'i', 'le'], hint: 'Happy grin on your face', onset: 'SM', rime: 'ILE' },
  { id: 'w-plant', word: 'PLANT', stage: 5, emoji: '🌱', phonemes: ['pl', 'a', 'n', 't'], hint: 'Grows from a tiny seed', onset: 'PL', rime: 'ANT' },
  { id: 'w-house', word: 'HOUSE', stage: 5, emoji: '🏠', phonemes: ['h', 'ou', 'se'], hint: 'A cozy home for a family', onset: 'H', rime: 'OUSE' },
  { id: 'w-grape', word: 'GRAPE', stage: 5, emoji: '🍇', phonemes: ['gr', 'a', 'pe'], hint: 'Sweet purple fruit bunch', onset: 'GR', rime: 'APE' },
  { id: 'w-music', word: 'MUSIC', stage: 5, emoji: '🎵', phonemes: ['m', 'u', 's', 'i', 'c'], hint: 'Songs and melodies you dance to', onset: 'MU', rime: 'SIC' },
];

export const BADGE_CATALOG: BadgeItem[] = [
  { id: 'first-star', title: 'First Spark', description: 'Earned your very first reward star!', icon: '⭐', requirementText: 'Earn 1 star', colorClass: 'bg-amber-50 border-amber-200 text-amber-800' },
  { id: 'abc-explorer', title: 'ABC Explorer', description: 'Practiced 5 or more alphabet letters!', icon: '🔤', requirementText: 'Complete 5 lessons', colorClass: 'bg-sky-50 border-sky-200 text-sky-800' },
  { id: 'voice-champ', title: 'Voice Champion', description: 'Spoke and repeated words out loud!', icon: '🎤', requirementText: 'Use Speak & Repeat', colorClass: 'bg-rose-50 border-rose-200 text-rose-800' },
  { id: 'join-master', title: 'Letter Joiner', description: 'Connected alphabet pairs cleanly!', icon: '✍️', requirementText: 'Join 3 letter pairs', colorClass: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
  { id: 'blend-builder', title: 'Blend Builder', description: 'Snapped word families together!', icon: '🧩', requirementText: 'Master 5 words', colorClass: 'bg-orange-50 border-orange-200 text-orange-800' },
  { id: 'quiz-whiz', title: 'Quiz Whiz', description: 'Scored high in the Voice Quiz Arena!', icon: '🏆', requirementText: 'Finish a Quiz', colorClass: 'bg-violet-50 border-violet-200 text-violet-800' },
  { id: 'arcade-hero', title: 'Arcade Hero', description: 'Played phonics & spelling games!', icon: '🎮', requirementText: 'Play Game Time', colorClass: 'bg-cyan-50 border-cyan-200 text-cyan-800' },
  { id: 'super-speller', title: 'Super Speller', description: 'Reached 25 stars across learning stages!', icon: '🚀', requirementText: 'Collect 25 stars', colorClass: 'bg-yellow-50 border-yellow-200 text-yellow-800' },
];

/* Snap-and-blend blocks on the Join screen. */
export const JOIN_ONSET_TILES = [
  { id: 'C', label: 'C', sound: 'kuh', color: 'bg-sky-600' },
  { id: 'B', label: 'B', sound: 'buh', color: 'bg-emerald-600' },
  { id: 'H', label: 'H', sound: 'huh', color: 'bg-orange-500' },
  { id: 'S', label: 'S', sound: 'sss', color: 'bg-amber-500' },
  { id: 'D', label: 'D', sound: 'duh', color: 'bg-violet-600' },
  { id: 'P', label: 'P', sound: 'puh', color: 'bg-rose-500' },
  { id: 'SH', label: 'SH', sound: 'shhh', color: 'bg-cyan-600' },
  { id: 'CH', label: 'CH', sound: 'chuh', color: 'bg-indigo-600' },
  { id: 'ST', label: 'ST', sound: 'st', color: 'bg-teal-600' },
  { id: 'FR', label: 'FR', sound: 'fr', color: 'bg-lime-600' },
];

export const JOIN_RIME_TILES = [
  { id: 'AT', label: 'AT', sound: 'at', color: 'bg-orange-500' },
  { id: 'UN', label: 'UN', sound: 'un', color: 'bg-amber-500' },
  { id: 'OG', label: 'OG', sound: 'og', color: 'bg-emerald-600' },
  { id: 'IG', label: 'IG', sound: 'ig', color: 'bg-rose-500' },
  { id: 'IP', label: 'IP', sound: 'ip', color: 'bg-sky-600' },
  { id: 'AR', label: 'AR', sound: 'ar', color: 'bg-violet-600' },
];

export const JOIN_REAL_WORDS: Record<string, { emoji: string; spoken: string }> = {
  // Word-list words first, so the hand-written lines below win for words in both.
  ...Object.fromEntries(
    WORD_CURRICULUM.map((w) => [w.word, { emoji: w.emoji, spoken: w.word }])
  ),
  CAT: { emoji: '🐱', spoken: 'C plus AT joins to make CAT!' },
  BAT: { emoji: '🦇', spoken: 'B plus AT joins to make BAT!' },
  HAT: { emoji: '🎩', spoken: 'H plus AT joins to make HAT!' },
  SAT: { emoji: '🪑', spoken: 'S plus AT joins to make SAT!' },
  PAT: { emoji: '👋', spoken: 'P plus AT joins to make PAT!' },
  CHAT: { emoji: '💬', spoken: 'C H plus AT joins to make CHAT!' },
  SUN: { emoji: '☀️', spoken: 'S plus UN joins to make SUN!' },
  BUN: { emoji: '🥐', spoken: 'B plus UN joins to make BUN!' },
  DOG: { emoji: '🐶', spoken: 'D plus OG joins to make DOG!' },
  FROG: { emoji: '🐸', spoken: 'F R plus OG joins to make FROG!' },
  HOG: { emoji: '🐗', spoken: 'H plus OG joins to make HOG!' },
  PIG: { emoji: '🐷', spoken: 'P plus IG joins to make PIG!' },
  DIG: { emoji: '⛏️', spoken: 'D plus IG joins to make DIG!' },
  BIG: { emoji: '🐘', spoken: 'B plus IG joins to make BIG!' },
  SHIP: { emoji: '🚢', spoken: 'S H plus IP joins to make SHIP!' },
  CHIP: { emoji: '🍪', spoken: 'C H plus IP joins to make CHIP!' },
  STAR: { emoji: '⭐', spoken: 'S T plus AR joins to make STAR!' },
  CAR: { emoji: '🚗', spoken: 'C plus AR joins to make CAR!' },
  BAR: { emoji: '🍫', spoken: 'B plus AR joins to make BAR!' },
};

/**
 * The first rungs of the spelling ladder, before the three-letter words of Stage 3: single sounds
 * (the child names the letter that makes the sound; its picture is the hint), then two-letter
 * words. Spelling studio only: not in the quiz or games.
 */
const STARTER_SOUNDS = ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D'];
const STARTER_WORDS: Array<[word: string, emoji: string, hint: string]> = [
  ['AT', '📍', 'Where you are'],
  ['IN', '📥', 'Inside something'],
  ['ON', '💡', 'The light is on'],
  ['UP', '⬆️', 'High in the sky'],
  ['IT', '👉', 'That thing there'],
  ['OX', '🐂', 'A big strong farm animal'],
];

export const SPELL_STARTERS: WordItem[] = [
  ...STARTER_SOUNDS.map((letter) => {
    const data = ALPHABET_DATA.find((l) => l.letter === letter)!;
    return {
      id: `s-sound-${data.lowercase}`,
      word: letter,
      stage: 3,
      emoji: data.emoji,
      phonemes: [data.lowercase],
      hint: data.spokenHint,
      onset: letter,
      rime: '',
    };
  }),
  ...STARTER_WORDS.map(([word, emoji, hint]) => ({
    id: `s-word-${word.toLowerCase()}`,
    word,
    stage: 3,
    emoji,
    phonemes: word.toLowerCase().split(''),
    hint,
    onset: word[0],
    rime: word.slice(1),
  })),
];

/** The words of a spelling stage, in ladder order: Stage 3 starts with the starters. */
export function spellStageWords(stageId: number): WordItem[] {
  const words = WORD_CURRICULUM.filter((w) => w.stage === stageId);
  return stageId === 3 ? [...SPELL_STARTERS, ...words] : words;
}
