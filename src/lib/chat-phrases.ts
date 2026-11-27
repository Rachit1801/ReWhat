import type { Message } from './types';

export type PhraseSource = Pick<Message, 'id' | 'text'>;
export interface PhraseMatch { label: string; count: number; firstId: string; secondId?: string; latestId: string }
export interface ChatPhrases { phrases: PhraseMatch[]; emojis: PhraseMatch[] }

const commonWords = new Set('a about all am an and are as at be been but can could did do does for from had has have he hello hey hi how i if in is it just like me my no of oh ok okay on or our please really see should so some that thanks the their them then there they this to up us was we were what when where who will with would yeah yes you your'.split(' '));
const emojiPattern = /\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*/gu;
const words = /\p{L}[\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*/gu;

function record(matches: Map<string, PhraseMatch>, key: string, label: string, id: string) {
  const match = matches.get(key);
  if (!match) { matches.set(key, { label, count: 1, firstId: id, latestId: id }); return; }
  if (match.latestId === id) return;
  match.count++;
  if (match.count === 2) match.secondId = id;
  match.latestId = id;
}

function forEachPhrase(text: string, visit: (key: string, label: string) => void) {
  const normalized = text.normalize('NFC');
  const clean = normalized.replace(/(?:https?:\/\/|www\.)\S+|\p{N}+/giu, '\n');
  const parts = clean.split(/[.!?,;:\r\n…]+/u).filter(Boolean);
  for (const part of parts) {
    const display = part.match(words) ?? [];
    const tokens = display.map(token => token.replaceAll('’', "'").toLowerCase());
    const meaningful = tokens.map(token => !commonWords.has(token));
    if (display[0] && tokens.length === 1 && parts.length === 1 && clean === normalized && meaningful[0] && tokens[0].length >= 3 && tokens[0].length <= 64) {
      visit(tokens[0], display[0]);
    }
    for (let start = 0; start < tokens.length - 1; start++) {
      let meaningfulCount = Number(meaningful[start]);
      for (let end = start + 1; end < Math.min(start + 6, tokens.length); end++) {
        meaningfulCount += Number(meaningful[end]);
        if (meaningfulCount < 2 || (!meaningful[start] && !meaningful[end])) continue;
        const key = tokens.slice(start, end + 1).join(' ');
        if (key.length > 80) break;
        visit(key, display.slice(start, end + 1).join(' '));
      }
    }
  }
}

export function chatPhrases(messages: PhraseSource[]): ChatPhrases {
  const phrases = new Map<string, PhraseMatch>();
  const emojis = new Map<string, PhraseMatch>();
  // Two hash buckets discard most one-offs in large exports. All retained counts are exact.
  const counters = messages.length > 10_000 ? new Uint8Array(1 << 22) : null;
  const candidateBuckets = (key: string) => {
    let hash = 2166136261;
    for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
    return [hash & 0x1fffff, 0x200000 + ((hash ^ (hash >>> 21)) >>> 11)];
  };
  if (counters) {
    for (const { text } of messages) {
      forEachPhrase(text, key => {
        for (const bucket of candidateBuckets(key)) if (counters[bucket] < 2) counters[bucket]++;
      });
    }
  }
  for (const { id, text } of messages) {
    forEachPhrase(text, (key, label) => {
      if (!counters || candidateBuckets(key).every(bucket => counters[bucket] >= 2)) record(phrases, key, label, id);
    });
    for (const emoji of text.match(emojiPattern) ?? []) record(emojis, emoji.replaceAll('\uFE0F', ''), emoji, id);
  }

  const ranked = [...phrases].filter(([, match]) => match.count >= 2).sort((a, b) =>
    b[1].count - a[1].count || b[0].split(' ').length - a[0].split(' ').length || a[0].localeCompare(b[0]),
  );
  const selected: typeof ranked = [];
  for (const [key, match] of ranked) {
    const words = ` ${key} `;
    if (selected.some(([longer, other]) => other.count === match.count && ` ${longer} `.includes(words))) continue;
    selected.push([key, match]);
    if (selected.length === 8) break;
  }
  return {
    phrases: selected.map(([, match]) => match),
    emojis: [...emojis.values()].sort((a, b) => b.count - a.count).slice(0, 6),
  };
}
