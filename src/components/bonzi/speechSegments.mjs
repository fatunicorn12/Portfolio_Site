// Shared by the browser component and scripts/bonzi-voice.mjs so the speech
// balloon pages through exactly the same chunks the voice was rendered in.
//
// speech.txt is plain text plus optional [Animation] cues, e.g.
//   Check out some of the stuff I've made. [GlobeTrick] I am always building...
// At a cue the voice pauses while Bonzi performs that animation.

/** The SAPI4 service rejects requests much past ~300 characters. */
export const MAX_SEGMENT_CHARS = 250;

/** Extra silence between two spoken sentences (on top of the voice's own short pause). */
export const SENTENCE_GAP_SECONDS = 0.5;

/** Friendly cue names for Bonzi's built-in animations. */
export const ACTION_ALIASES = {
  GlobeTrick: 'Search',
};

/** Seconds of silence left in the voice for each cue (roughly the animation's length). */
const ACTION_SECONDS = {
  Search: 4.8,
  Searching: 4,
  Wave: 3.2,
  Congratulate: 1.6,
  GetAttention: 1.8,
  GetAttention2: 1.8,
  Pleased: 2.4,
};
const DEFAULT_ACTION_SECONDS = 2.2;

/** @param {string} name */
export function actionSeconds(name) {
  return ACTION_SECONDS[name] ?? DEFAULT_ACTION_SECONDS;
}

/** Rough speaking rate of Bonzi's voice, used when no rendered audio is available. */
const FALLBACK_SECONDS_PER_CHAR = 0.075;

const CUE = /\[\s*([A-Za-z][\w]*)\s*\]/g;

/**
 * Parse speech text into spoken segments and animation cues, in order.
 * @param {string} text
 * @returns {Array<{ text: string } | { action: string }>}
 */
export function parseSpeech(text) {
  const items = [];
  let last = 0;
  for (const match of text.matchAll(CUE)) {
    for (const segment of splitSpeech(text.slice(last, match.index))) items.push({ text: segment });
    items.push({ action: ACTION_ALIASES[match[1]] ?? match[1] });
    last = match.index + match[0].length;
  }
  for (const segment of splitSpeech(text.slice(last))) items.push({ text: segment });
  return items;
}

/**
 * Timeline for when the voice hasn't been rendered: paces the balloon at
 * roughly the voice's speaking rate.
 * @param {Array<{ text: string } | { action: string }>} items
 */
export function estimateTimeline(items) {
  const segments = [];
  const actions = [];
  let cursor = 0;
  items.forEach((item, i) => {
    const start = cursor;
    if ('action' in item) {
      cursor += actionSeconds(item.action);
      actions.push({ name: item.action, start, end: cursor });
    } else {
      cursor += 0.4 + item.text.length * FALLBACK_SECONDS_PER_CHAR;
      segments.push({ text: item.text, start, end: cursor });
      if (items[i + 1] && 'text' in items[i + 1]) cursor += SENTENCE_GAP_SECONDS;
    }
  });
  return { segments, actions, duration: cursor };
}

/**
 * Split speech text into sentence-sized segments (long sentences are broken at
 * commas/semicolons, then at word boundaries).
 * @param {string} text
 * @returns {string[]}
 */
export function splitSpeech(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const sentences = [];
  const sentenceEnd = /[.!?]+["')\]]*(?=\s|$)/g;
  let start = 0;
  let match;
  while ((match = sentenceEnd.exec(clean))) {
    const end = match.index + match[0].length;
    sentences.push(clean.slice(start, end).trim());
    start = end;
  }
  if (start < clean.length) sentences.push(clean.slice(start).trim());

  return sentences
    .filter(Boolean)
    .flatMap((sentence) => (sentence.length <= MAX_SEGMENT_CHARS ? [sentence] : splitLong(sentence)));
}

/** @param {string} sentence */
function splitLong(sentence) {
  const chunks = [];
  let current = '';
  for (const word of sentence.split(' ')) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > MAX_SEGMENT_CHARS && current) {
      chunks.push(current);
      current = word;
    } else {
      current = candidate;
    }
    if (/[,;:]$/.test(current) && current.length > MAX_SEGMENT_CHARS / 2) {
      chunks.push(current);
      current = '';
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
