// Popup script for Claude Token Optimizer browser extension

const STORAGE_KEYS = {
  SETTINGS: 'settings',
  TOKEN_STATS: 'tokenStats'
};

const DEFAULT_SETTINGS = {
  enabled: true,
  autoOptimize: true,
  showTokenCount: true,
  showSavings: true,
  compressionLevel: 'trim-2',
  triggerWords: ['@optimize', '@lean', '@compress', '@tokens']
};

// DOM elements
const elements = {};

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
  cacheElements();
  await loadSettings();
  await loadStats();
  setupEventListeners();
  updateUI();
});

// Cache DOM elements
function cacheElements() {
  elements.masterToggle = document.getElementById('master-toggle');
  elements.autoOptimize = document.getElementById('auto-optimize');
  elements.showTokens = document.getElementById('show-tokens');
  elements.showSavings = document.getElementById('show-savings');
  elements.compressionLevel = document.getElementById('compression-level');
  elements.newTrigger = document.getElementById('new-trigger');
  elements.addTrigger = document.getElementById('add-trigger');
  elements.triggerTags = document.getElementById('trigger-tags');
  elements.openDashboard = document.getElementById('open-dashboard');
  elements.clearStats = document.getElementById('clear-stats');
  elements.exportData = document.getElementById('export-data');

  // Stat elements
  elements.statTotal = document.getElementById('stat-total');
  elements.statSaved = document.getElementById('stat-saved');
  elements.statRate = document.getElementById('stat-rate');
  elements.sessionRequests = document.getElementById('session-requests');
  elements.sessionCache = document.getElementById('session-cache');
  elements.sessionCost = document.getElementById('session-cost');
}

// Load settings from storage
async function loadSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const settings = { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };

  elements.masterToggle.checked = settings.enabled;
  elements.autoOptimize.checked = settings.autoOptimize;
  elements.showTokens.checked = settings.showTokenCount;
  elements.showSavings.checked = settings.showSavings;
  elements.compressionLevel.value = settings.compressionLevel;

  renderTriggerTags(settings.triggerWords);
}

// Load statistics from storage
async function loadStats() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TOKEN_STATS);
  const stats = result[STORAGE_KEYS.TOKEN_STATS] || {
    totalTokens: 0,
    savedTokens: 0,
    requests: 0,
    cacheHits: 0
  };

  updateStatsDisplay(stats);
}

// Update statistics display
function updateStatsDisplay(stats) {
  const { totalTokens, savedTokens, requests, cacheHits } = stats;
  const rate = totalTokens > 0 ? Math.round((savedTokens / totalTokens) * 100) : 0;
  const costSaved = (savedTokens / 1000000) * 15; // Rough estimate: $15/M tokens

  elements.statTotal.textContent = totalTokens.toLocaleString();
  elements.statSaved.textContent = savedTokens.toLocaleString();
  elements.statRate.textContent = `${rate}%`;
  elements.sessionRequests.textContent = requests.toLocaleString();
  elements.sessionCache.textContent = cacheHits.toLocaleString();
  elements.sessionCost.textContent = `$${costSaved.toFixed(2)}`;
}

// Render trigger word tags
function renderTriggerTags(triggers) {
  elements.triggerTags.innerHTML = '';
  triggers.forEach(trigger => {
    const tag = document.createElement('span');
    tag.className = 'trigger-tag';
    tag.innerHTML = `
      ${escapeHtml(trigger)}
      <button class="trigger-remove" data-trigger="${escapeHtml(trigger)}" aria-label="Remove trigger">×</button>
    `;
    elements.triggerTags.appendChild(tag);
  });

  // Add remove event listeners
  elements.triggerTags.querySelectorAll('.trigger-remove').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const trigger = e.target.dataset.trigger;
      await removeTriggerWord(trigger);
    });
  });
}

// Setup event listeners
function setupEventListeners() {
  // Master toggle
  elements.masterToggle.addEventListener('change', async (e) => {
    await updateSetting('enabled', e.target.checked);
    notifyContentScript({ type: 'TOGGLE_OPTIMIZER', enabled: e.target.checked });
  });

  // Auto optimize
  elements.autoOptimize.addEventListener('change', async (e) => {
    await updateSetting('autoOptimize', e.target.checked);
  });

  // Show tokens
  elements.showTokens.addEventListener('change', async (e) => {
    await updateSetting('showTokenCount', e.target.checked);
  });

  // Show savings
  elements.showSavings.addEventListener('change', async (e) => {
    await updateSetting('showSavings', e.target.checked);
  });

  // Compression level
  elements.compressionLevel.addEventListener('change', async (e) => {
    await updateSetting('compressionLevel', e.target.value);
  });

  // Add trigger word
  elements.addTrigger.addEventListener('click', async () => {
    const trigger = elements.newTrigger.value.trim();
    if (trigger && !trigger.startsWith('@')) {
      showNotification('Trigger words should start with @');
      return;
    }
    if (trigger) {
      await addTriggerWord(trigger);
      elements.newTrigger.value = '';
    }
  });

  elements.newTrigger.addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
      elements.addTrigger.click();
    }
  });

  // Action buttons
  elements.openDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://github.com/Wildarion-Technologies/claude-chat-lean' });
  });

  elements.clearStats.addEventListener('click', async () => {
    if (confirm('Clear all statistics? This cannot be undone.')) {
      await chrome.storage.local.remove(STORAGE_KEYS.TOKEN_STATS);
      await loadStats();
      notifyContentScript({ type: 'CLEAR_STATS' });
      showNotification('Statistics cleared');
    }
  });

  elements.exportData.addEventListener('click', async () => {
    const settings = await getSettings();
    const stats = await getStats();
    const data = { settings, stats, exportedAt: new Date().toISOString() };
    downloadJSON(data, 'claude-token-optimizer-export.json');
    showNotification('Data exported');
  });
}

// Update a single setting
async function updateSetting(key, value) {
  const settings = await getSettings();
  settings[key] = value;
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: settings });
}

// Get all settings
async function getSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  return { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };
}

// Get stats
async function getStats() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TOKEN_STATS);
  return result[STORAGE_KEYS.TOKEN_STATS] || {
    totalTokens: 0,
    savedTokens: 0,
    requests: 0,
    cacheHits: 0
  };
}

// Add trigger word
async function addTriggerWord(trigger) {
  const settings = await getSettings();
  if (!settings.triggerWords.includes(trigger)) {
    settings.triggerWords.push(trigger);
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: settings });
    renderTriggerTags(settings.triggerWords);
    showNotification(`Added trigger: ${trigger}`);
  }
}

// Remove trigger word
async function removeTriggerWord(trigger) {
  const settings = await getSettings();
  settings.triggerWords = settings.triggerWords.filter(t => t !== trigger);
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: settings });
  renderTriggerTags(settings.triggerWords);
  showNotification(`Removed trigger: ${trigger}`);
}

// Notify content script
function notifyContentScript(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id) {
      chrome.tabs.sendMessage(tabs[0].id, message).catch(() => {
        // Content script might not be ready
      });
    }
  });
}

// Update UI based on settings
function updateUI() {
  const enabled = elements.masterToggle.checked;
  elements.autoOptimize.disabled = !enabled;
  elements.showTokens.disabled = !enabled;
  elements.showSavings.disabled = !enabled;
  elements.compressionLevel.disabled = !enabled;
  elements.newTrigger.disabled = !enabled;
  elements.addTrigger.disabled = !enabled;
  elements.openDashboard.disabled = !enabled;
  elements.clearStats.disabled = !enabled;
  elements.exportData.disabled = !enabled;

  elements.triggerTags.querySelectorAll('.trigger-remove').forEach(btn => {
    btn.disabled = !enabled;
  });
}

// Show notification
function showNotification(message) {
  // Create toast
  const toast = document.createElement('div');
  toast.className = 'popup-toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => toast.classList.add('show'));

  // Remove after delay
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// Download JSON file
function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Listen for storage changes from other contexts
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes[STORAGE_KEYS.TOKEN_STATS]) {
      updateStatsDisplay(changes[STORAGE_KEYS.TOKEN_STATS].newValue);
    }
    if (changes[STORAGE_KEYS.SETTINGS]) {
      const settings = changes[STORAGE_KEYS.SETTINGS].newValue;
      if (settings) {
        elements.masterToggle.checked = settings.enabled;
        elements.autoOptimize.checked = settings.autoOptimize;
        elements.showTokens.checked = settings.showTokenCount;
        elements.showSavings.checked = settings.showSavings;
        elements.compressionLevel.value = settings.compressionLevel;
        renderTriggerTags(settings.triggerWords);
        updateUI();
      }
    }
  }
});