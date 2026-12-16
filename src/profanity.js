import profanity from 'leo-profanity';

import { flatWords } from 'russian-bad-words';

profanity.add(flatWords);

export function filterProfanity(text) {
  // Keep punctuation and whitespace intact, including in hyphenated channel names.
  return text.replace(/[\p{L}\p{M}\p{N}]+/gu, (word) => profanity.clean(word));
}
