/**
 * Accurate Token Counter - uses Anthropic's tokenizer
 * Fallback to approximation if tokenizer unavailable
 */

let tokenizer = null;
let tokenizerPromise = null;

async function getTokenizer() {
  if (tokenizer) return tokenizer;
  if (tokenizerPromise) return tokenizerPromise;

  tokenizerPromise = (async () => {
    try {
      const mod = await import('@anthropic-ai/tokenizer');
      tokenizer = mod.default || mod;
      return tokenizer;
    } catch {
      return null;
    }
  })();

  return tokenizerPromise;
}

export async function countTokens(text) {
  const tok = await getTokenizer();
  if (tok && tok.encode) {
    return tok.encode(text).length;
  }
  // Fallback: ~4 chars per token for English
  return Math.ceil(text.length / 4);
}

export async function countTokensMessages(messages) {
  let total = 0;
  for (const msg of messages) {
    total += await countTokens(msg.content || '');
    total += 4; // Role + formatting overhead
  }
  return total;
}

export async function countTokensFiles(files) {
  let total = 0;
  for (const file of files || []) {
    total += await countTokens(file.content || '');
    total += await countTokens(file.path || '');
  }
  return total;
}

export function estimateTokens(text) {
  // Fast synchronous approximation
  return Math.ceil(text.length / 4);
}

export function estimateTokensMessages(messages) {
  let total = 0;
  for (const msg of messages) {
    total += estimateTokens(msg.content || '');
    total += 4;
  }
  return total;
}