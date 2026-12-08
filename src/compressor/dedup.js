/**
 * Semantic Deduplication - removes redundant information across context
 */

export async function semanticDedup(items, options = {}) {
  const { threshold = 0.8, keyFn = JSON.stringify } = options;

  if (!items || items.length <= 1) return items;

  const seen = new Map();
  const result = [];

  for (const item of items) {
    const key = keyFn(item);
    const signature = generateSignature(item);

    let isDuplicate = false;
    for (const [existingKey, existingSig] of seen) {
      if (similarity(signature, existingSig) >= threshold) {
        isDuplicate = true;
        break;
      }
    }

    if (!isDuplicate) {
      seen.set(key, signature);
      result.push(item);
    }
  }

  return result;
}

function generateSignature(item) {
  const str = typeof item === 'string' ? item : JSON.stringify(item);
  return str
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[{}[\](),;:]/g, ' ')
    .split(' ')
    .filter(w => w.length > 2)
    .sort()
    .join(' ');
}

function similarity(a, b) {
  const setA = new Set(a.split(' '));
  const setB = new Set(b.split(' '));

  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }

  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}