export type EmotionCategory =
  | 'fear'
  | 'outrage'
  | 'urgency'
  | 'authority'
  | 'scarcity'
  | 'us-vs-them'
  | 'clickbait'

/** Local, explainable phrase dictionaries. Keep entries lowercase. */
export const EMOTION_DICTIONARIES: Record<EmotionCategory, readonly string[]> = {
  fear: ['danger', 'threat', 'crisis', 'warning', 'alarming', 'disaster', 'deadly', 'risk', 'panic'],
  outrage: ['shocking', 'exposed', 'corrupt', 'disgusting', 'betrayal', 'scandal', 'outrageous'],
  urgency: ['breaking', 'urgent', 'act now', "before it's too late", 'immediately'],
  authority: ['experts say', 'doctors reveal', 'scientists confirm', 'study proves', 'officials claim'],
  scarcity: ['limited', 'running out', 'last chance', 'only today'],
  'us-vs-them': [
    "they don't want you to know",
    'the media hides',
    'elites',
    'enemies',
    'against us',
  ],
  clickbait: ["you won't believe", 'what happened next', 'shocking truth', 'secret revealed'],
}

export const TOPIC_DICTIONARIES = {
  politics: ['ballot', 'campaign', 'congress', 'election', 'government', 'president', 'senate', 'vote'],
  health: ['cancer', 'disease', 'doctor', 'health', 'medicine', 'treatment', 'vaccine'],
  finance: ['bank', 'crypto', 'investment', 'market', 'money', 'stock', 'tax'],
  conflict: ['attack', 'military', 'terror', 'troops', 'war', 'weapon'],
  identity: ['ethnicity', 'gender', 'immigrant', 'race', 'religion'],
} as const
