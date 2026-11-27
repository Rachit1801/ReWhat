import { chatPhrases } from '../lib/chat-phrases';
import type { PhraseSource } from '../lib/chat-phrases';

self.onmessage = (event: MessageEvent<PhraseSource[]>) => self.postMessage(chatPhrases(event.data));
