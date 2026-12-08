// Background service worker for Claude Token Optimizer
// Handles message passing, storage, and extension lifecycle

const STORAGE_KEYS = {
  TOKEN_STATS: 'tokenStats',
  SETTINGS: 'settings',
  CACHE: 'optimizerCache'
};

const DEFAULT_SETTINGS = {
  enabled: true,
  autoOptimize: true,
  showTokenCount: true,
  showSavings: true,
  triggerWords: ['@optimize', '@lean', '@compress', '@tokens'],
  model: 'auto'
};

// Initialize extension
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.local.set({
      [STORAGE_KEYS.SETTINGS]: DEFAULT_SETTINGS,
      [STORAGE_KEYS.TOKEN_STATS]: {
        totalTokens: 0,
        savedTokens: 0,
        requests: 0,
        cacheHits: 0
      }
    });
    console.log('Claude Token Optimizer installed');
  }
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'GET_STATS':
      getStats().then(sendResponse);
      return true;
    case 'UPDATE_STATS':
      updateStats(message.data).then(sendResponse);
      return true;
    case 'GET_SETTINGS':
      getSettings().then(sendResponse);
      return true;
    case 'UPDATE_SETTINGS':
      updateSettings(message.data).then(sendResponse);
      return true;
    case 'OPTIMIZE_TEXT':
      optimizeText(message.text, message.options).then(sendResponse);
      return true;
    case 'COUNT_TOKENS':
      countTokens(message.text).then(sendResponse);
      return true;
    case 'CLEAR_CACHE':
      clearCache().then(sendResponse);
      return true;
  }
});

// Handle keyboard commands
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  switch (command) {
    case 'toggle-optimizer':
      const settings = await getSettings();
      await updateSettings({ enabled: !settings.enabled });
      chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OPTIMIZER', enabled: !settings.enabled });
      break;
    case 'show-stats':
      chrome.tabs.sendMessage(tab.id, { type: 'SHOW_STATS' });
      break;
  }
});

// Get token statistics
async function getStats() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TOKEN_STATS);
  return result[STORAGE_KEYS.TOKEN_STATS] || {
    totalTokens: 0,
    savedTokens: 0,
    requests: 0,
    cacheHits: 0
  };
}

// Update token statistics
async function updateStats(data) {
  const current = await getStats();
  const updated = { ...current, ...data };
  await chrome.storage.local.set({ [STORAGE_KEYS.TOKEN_STATS]: updated });
  return updated;
}

// Get settings
async function getSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  return { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };
}

// Update settings
async function updateSettings(data) {
  const current = await getSettings();
  const updated = { ...current, ...data };
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: updated });
  return updated;
}

// Clear cache
async function clearCache() {
  await chrome.storage.local.remove(STORAGE_KEYS.CACHE);
  return { success: true };
}

// Simple token estimation (fallback when WASM tokenizer not available)
function estimateTokens(text) {
  if (!text) return 0;
  // Rough estimation: ~4 chars per token for English
  return Math.ceil(text.length / 4);
}

// Optimize text using various strategies
async function optimizeText(text, options = {}) {
  const settings = await getSettings();
  let optimized = text;
  let savings = 0;

  // Strategy 1: Read-less compression (trim redundant content)
  if (options.strategy !== 'none') {
    optimized = applyReadLessCompression(optimized, options.level || 'trim-2');
  }

  // Strategy 2: Remove trigger words
  for (const trigger of settings.triggerWords) {
    const regex = new RegExp(`\\s*${escapeRegExp(trigger)}\\s*`, 'gi');
    optimized = optimized.replace(regex, ' ');
  }

  // Strategy 3: Blocks mode - compress repeated patterns
  if (options.blocksMode) {
    optimized = applyBlocksMode(optimized);
  }

  const originalTokens = estimateTokens(text);
  const optimizedTokens = estimateTokens(optimized);
  savings = originalTokens - optimizedTokens;

  // Update stats
  await updateStats({
    totalTokens: originalTokens,
    savedTokens: savings,
    requests: 1
  });

  return {
    original: text,
    optimized,
    originalTokens,
    optimizedTokens,
    savings,
    savingsPercent: originalTokens > 0 ? Math.round((savings / originalTokens) * 100) : 0
  };
}

// Read-less compression (inspired by caveman-coder)
function applyReadLessCompression(text, level = 'trim-2') {
  let result = text;

  // Trim-1: Remove excessive whitespace
  if (level === 'trim-1' || level === 'trim-2' || level === 'trim-3') {
    result = result
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  // Trim-2: Remove redundant phrases, boilerplate
  if (level === 'trim-2' || level === 'trim-3') {
    const redundantPatterns = [
      /^.*?(?:here is|here are|below is|below are|following is|following are).*?[:]\s*/gmi,
      /^(?:certainly|sure|absolutely|of course|definitely)[,.]?\s*/gmi,
      /(?:\n|^)\s*(?:note|important|remember|please note)[:\s].*?(?:\n|$)/gmi,
      /(?:\n|^)\s*---\s*(?:\n|$)/g
    ];
    for (const pattern of redundantPatterns) {
      result = result.replace(pattern, '\n');
    }
  }

  // Trim-3: Aggressive - keep only essential content
  if (level === 'trim-3') {
    // Keep first and last paragraphs, summarize middle
    const paragraphs = result.split('\n\n').filter(p => p.trim());
    if (paragraphs.length > 4) {
      const keep = [paragraphs[0], paragraphs[1], '...', paragraphs[paragraphs.length - 2], paragraphs[paragraphs.length - 1]];
      result = keep.join('\n\n');
    }
  }

  return result;
}

// Blocks mode compression (caveman-coder's 397→76 tokens)
function applyBlocksMode(text) {
  // Identify repeated blocks and compress
  const lines = text.split('\n');
  const blockMap = new Map();
  const result = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      result.push(line);
      continue;
    }

    const count = blockMap.get(trimmed) || 0;
    blockMap.set(trimmed, count + 1);

    if (count === 0) {
      result.push(line);
    } else if (count < 3) {
      result.push(`  ${line} (×${count + 1})`);
    }
    // Skip further duplicates
  }

  return result.join('\n');
}

// Count tokens in text
async function countTokens(text) {
  const tokens = estimateTokens(text);
  return { tokens, characters: text.length };
}

// Escape regex special characters
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Handle tab updates to inject content script if needed
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('claude.ai')) {
    // Content script auto-injects via manifest
  }
});

// Periodic stats cleanup (keep last 30 days)
setInterval(async () => {
  const stats = await getStats();
  // Could implement time-based cleanup here
}, 24 * 60 * 60 * 1000);