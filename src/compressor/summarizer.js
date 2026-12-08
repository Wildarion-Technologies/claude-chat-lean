/**
 * Lightweight Summarizer - extracts key information without LLM calls
 */

export async function summarize(text, options = {}) {
  const { maxTokens = 1000, focus = 'general' } = options;

  if (!text || typeof text !== 'string') return text;

  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;

  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

  const keywords = getFocusKeywords(focus);
  const scored = sentences.map((sentence, i) => {
    let score = 0;
    const lower = sentence.toLowerCase();

    if (i < 3) score += 10;
    if (i >= sentences.length - 3) score += 5;

    for (const kw of keywords) {
      if (lower.includes(kw)) score += 5;
    }

    if (sentence.length > 200) score -= 3;
    if (/\d+/.test(sentence)) score += 2;
    if (/[{}();]/.test(sentence)) score += 2;

    return { sentence, score, index: i };
  });

  scored.sort((a, b) => b.score - a.score);

  let result = '';
  let usedChars = 0;
  const selected = [];

  for (const { sentence, index } of scored) {
    const sentenceChars = sentence.length;
    if (usedChars + sentenceChars > maxChars && selected.length > 0) break;
    selected.push({ sentence, index });
    usedChars += sentenceChars;
  }

  selected.sort((a, b) => a.index - b.index);
  result = selected.map(s => s.sentence).join(' ');

  if (result.length < text.length) {
    result += ` [...truncated from ${text.length} to ${result.length} chars]`;
  }

  return result;
}

function getFocusKeywords(focus) {
  const maps = {
    'key-findings': ['found', 'discovered', 'issue', 'bug', 'error', 'problem', 'fix', 'solution', 'result', 'conclusion'],
    'recent-changes': ['added', 'removed', 'modified', 'changed', 'updated', 'refactored', 'deleted', 'created', 'commit', 'branch'],
    'decisions-and-outcomes': ['decided', 'chose', 'selected', 'agreed', 'concluded', 'determined', 'outcome', 'result', 'next', 'action'],
    'general': ['important', 'key', 'main', 'primary', 'critical', 'essential', 'significant', 'note', 'summary']
  };
  return maps[focus] || maps.general;
}