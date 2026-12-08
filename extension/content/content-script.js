// Content script for Claude Token Optimizer
// Injects into claude.ai to provide real-time token optimization

(function() {
  'use strict';

  const TRIGGER_WORDS = ['@optimize', '@lean', '@compress', '@tokens'];
  let isEnabled = true;
  let stats = { totalTokens: 0, savedTokens: 0, requests: 0, cacheHits: 0 };

  // Initialize
  async function init() {
    // Load settings from storage
    const settings = await chrome.storage.local.get('settings');
    isEnabled = settings.settings?.enabled ?? true;
    TRIGGER_WORDS.push(...(settings.settings?.triggerWords || []));

    // Load stats
    const statsResult = await chrome.storage.local.get('tokenStats');
    stats = statsResult.tokenStats || stats;

    // Observe chat input
    observeChatInput();

    // Listen for messages from background/popup
    chrome.runtime.onMessage.addListener(handleMessage);

    // Inject UI elements
    injectTokenCounter();
    injectOptimizeButton();

    console.log('[Claude Token Optimizer] Content script loaded');
  }

  // Handle messages from background/popup
  function handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case 'TOGGLE_OPTIMIZER':
        isEnabled = message.enabled;
        updateUIState();
        sendResponse({ success: true, enabled: isEnabled });
        break;
      case 'SHOW_STATS':
        showStatsPanel();
        sendResponse({ success: true });
        break;
      case 'GET_CURRENT_STATS':
        sendResponse(stats);
        break;
    }
    return true;
  }

  // Observe chat input for trigger words
  function observeChatInput() {
    // Try multiple selectors for claude.ai chat input
    const selectors = [
      'div[contenteditable="true"][data-testid="chat-input"]',
      'div[contenteditable="true"].prose',
      'textarea[data-testid="chat-input"]',
      '#chat-input',
      '.chat-input',
      '[data-testid="composer-input"]'
    ];

    let inputElement = null;
    for (const selector of selectors) {
      inputElement = document.querySelector(selector);
      if (inputElement) break;
    }

    if (!inputElement) {
      // Fallback: find any contenteditable div in chat area
      const chatArea = document.querySelector('[data-testid="chat-messages"], .chat-container, main');
      if (chatArea) {
        inputElement = chatArea.querySelector('div[contenteditable="true"]');
      }
    }

    if (inputElement) {
      setupInputObserver(inputElement);
    } else {
      // Retry after a delay
      setTimeout(observeChatInput, 1000);
    }
  }

  // Set up mutation observer on input
  function setupInputObserver(inputElement) {
    let lastText = '';

    const observer = new MutationObserver(() => {
      const text = inputElement.textContent || inputElement.value || '';
      if (text !== lastText) {
        lastText = text;
        checkForTriggers(text, inputElement);
      }
    });

    observer.observe(inputElement, {
      characterData: true,
      subtree: true,
      childList: true
    });

    // Also listen for keyboard events
    inputElement.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const text = inputElement.textContent || inputElement.value || '';
        handleSubmit(text, inputElement);
      }
    });
  }

  // Check for trigger words in input
  function checkForTriggers(text, inputElement) {
    if (!isEnabled) return;

    const lowerText = text.toLowerCase();
    const hasTrigger = TRIGGER_WORDS.some(trigger =>
      lowerText.includes(trigger.toLowerCase())
    );

    const counter = document.getElementById('cto-token-counter');
    if (counter) {
      counter.dataset.hasTrigger = hasTrigger;
      counter.classList.toggle('has-trigger', hasTrigger);
    }

    // Show optimization preview if trigger detected
    if (hasTrigger) {
      showOptimizationPreview(text);
    } else {
      hideOptimizationPreview();
    }
  }

  // Handle form submit
  async function handleSubmit(text, inputElement) {
    if (!isEnabled) return;

    const lowerText = text.toLowerCase();
    const hasTrigger = TRIGGER_WORDS.some(trigger =>
      lowerText.includes(trigger.toLowerCase())
    );

    if (hasTrigger) {
      // Prevent default submit
      // Note: We can't easily prevent submit on contenteditable, so we optimize after

      // Send to background for optimization
      const result = await chrome.runtime.sendMessage({
        type: 'OPTIMIZE_TEXT',
        text,
        options: { strategy: 'read-less', level: 'trim-2', blocksMode: true }
      });

      if (result && result.optimized !== result.original) {
        // Replace input with optimized version
        if (inputElement.tagName === 'TEXTAREA' || inputElement.tagName === 'INPUT') {
          inputElement.value = result.optimized;
        } else {
          inputElement.textContent = result.optimized;
        }

        // Update stats
        stats.totalTokens += result.originalTokens;
        stats.savedTokens += result.savings;
        stats.requests += 1;
        await chrome.runtime.sendMessage({
          type: 'UPDATE_STATS',
          data: stats
        });

        // Show notification
        showNotification(`Optimized: ${result.savingsPercent}% token savings (${result.savings} tokens)`);
      }
    }

    // Always count tokens
    const countResult = await chrome.runtime.sendMessage({
      type: 'COUNT_TOKENS',
      text
    });

    updateTokenCounter(countResult?.tokens || 0);
  }

  // Inject token counter UI
  function injectTokenCounter() {
    if (document.getElementById('cto-token-counter')) return;

    const counter = document.createElement('div');
    counter.id = 'cto-token-counter';
    counter.className = 'cto-token-counter';
    counter.innerHTML = `
      <span class="cto-label">Tokens:</span>
      <span class="cto-count" data-tokens="0">0</span>
      <span class="cto-savings" data-savings="0"></span>
      <button class="cto-toggle" title="Toggle optimization" aria-label="Toggle optimization">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8z"/>
          <path d="M12 6v6l4 2"/>
        </svg>
      </button>
    `;

    // Find chat input area to attach counter
    const chatInput = document.querySelector('div[contenteditable="true"][data-testid="chat-input"], div[contenteditable="true"].prose, textarea[data-testid="chat-input"]');
    if (chatInput) {
      const container = chatInput.closest('form') || chatInput.parentElement;
      if (container) {
        container.style.position = 'relative';
        container.appendChild(counter);
      }
    }

    // Add toggle button handler
    const toggleBtn = counter.querySelector('.cto-toggle');
    toggleBtn.addEventListener('click', async () => {
      isEnabled = !isEnabled;
      await chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        data: { enabled: isEnabled }
      });
      updateUIState();
    });
  }

  // Inject optimize button near send button
  function injectOptimizeButton() {
    if (document.getElementById('cto-optimize-btn')) return;

    const sendButton = document.querySelector('button[data-testid="send-button"], button[type="submit"], .send-button');
    if (sendButton) {
      const optimizeBtn = document.createElement('button');
      optimizeBtn.id = 'cto-optimize-btn';
      optimizeBtn.className = 'cto-optimize-btn';
      optimizeBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
        <span>Optimize</span>
      `;
      optimizeBtn.title = 'Optimize tokens before sending (Alt+Shift+O)';
      optimizeBtn.addEventListener('click', async () => {
        const input = document.querySelector('div[contenteditable="true"][data-testid="chat-input"], div[contenteditable="true"].prose, textarea[data-testid="chat-input"]');
        if (input) {
          const text = input.textContent || input.value || '';
          const result = await chrome.runtime.sendMessage({
            type: 'OPTIMIZE_TEXT',
            text,
            options: { strategy: 'read-less', level: 'trim-2', blocksMode: true }
          });
          if (result) {
            if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
              input.value = result.optimized;
            } else {
              input.textContent = result.optimized;
            }
            showNotification(`Optimized: ${result.savingsPercent}% savings`);
          }
        }
      });
      sendButton.parentElement?.insertBefore(optimizeBtn, sendButton);
    }
  }

  // Show optimization preview
  function showOptimizationPreview(text) {
    let preview = document.getElementById('cto-preview');
    if (!preview) {
      preview = document.createElement('div');
      preview.id = 'cto-preview';
      preview.className = 'cto-preview';
      const input = document.querySelector('div[contenteditable="true"][data-testid="chat-input"], div[contenteditable="true"].prose, textarea[data-testid="chat-input"]');
      input?.parentElement?.appendChild(preview);
    }
    preview.innerHTML = `
      <div class="cto-preview-header">
        <span>🔍 Optimization Preview</span>
        <button class="cto-preview-close" aria-label="Close preview">×</button>
      </div>
      <div class="cto-preview-content">Detected trigger word. Press Enter or click Optimize to compress tokens.</div>
    `;
    preview.style.display = 'block';

    preview.querySelector('.cto-preview-close').addEventListener('click', hideOptimizationPreview);
  }

  function hideOptimizationPreview() {
    const preview = document.getElementById('cto-preview');
    if (preview) preview.style.display = 'none';
  }

  // Update token counter display
  function updateTokenCounter(tokens) {
    const counter = document.getElementById('cto-token-counter');
    if (counter) {
      const countEl = counter.querySelector('.cto-count');
      if (countEl) {
        countEl.textContent = tokens.toLocaleString();
        countEl.dataset.tokens = tokens;
      }
    }
  }

  // Update UI state based on enabled status
  function updateUIState() {
    const counter = document.getElementById('cto-token-counter');
    const optimizeBtn = document.getElementById('cto-optimize-btn');
    if (counter) counter.dataset.enabled = isEnabled;
    if (optimizeBtn) {
      optimizeBtn.disabled = !isEnabled;
      optimizeBtn.style.opacity = isEnabled ? '1' : '0.5';
    }
  }

  // Show notification toast
  function showNotification(message) {
    let toast = document.getElementById('cto-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'cto-toast';
      toast.className = 'cto-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  // Show stats panel
  function showStatsPanel() {
    let panel = document.getElementById('cto-stats-panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'cto-stats-panel';
      panel.className = 'cto-stats-panel';
      panel.innerHTML = `
        <div class="cto-panel-header">
          <h3>📊 Token Statistics</h3>
          <button class="cto-panel-close" aria-label="Close panel">×</button>
        </div>
        <div class="cto-panel-content">
          <div class="cto-stat-row">
            <span class="cto-stat-label">Total Tokens</span>
            <span class="cto-stat-value" id="cto-stat-total">0</span>
          </div>
          <div class="cto-stat-row">
            <span class="cto-stat-label">Tokens Saved</span>
            <span class="cto-stat-value" id="cto-stat-saved">0</span>
          </div>
          <div class="cto-stat-row">
            <span class="cto-stat-label">Requests</span>
            <span class="cto-stat-value" id="cto-stat-requests">0</span>
          </div>
          <div class="cto-stat-row">
            <span class="cto-stat-label">Savings Rate</span>
            <span class="cto-stat-value" id="cto-stat-rate">0%</span>
          </div>
          <button class="cto-clear-btn" id="cto-clear-stats">Clear Statistics</button>
        </div>
      `;
      document.body.appendChild(panel);

      panel.querySelector('.cto-panel-close').addEventListener('click', () => panel.remove());
      panel.querySelector('#cto-clear-stats').addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' });
        stats = { totalTokens: 0, savedTokens: 0, requests: 0, cacheHits: 0 };
        updateStatsPanel();
      });
    }
    updateStatsPanel();
    panel.style.display = 'flex';
  }

  function updateStatsPanel() {
    const totalEl = document.getElementById('cto-stat-total');
    const savedEl = document.getElementById('cto-stat-saved');
    const requestsEl = document.getElementById('cto-stat-requests');
    const rateEl = document.getElementById('cto-stat-rate');

    if (totalEl) totalEl.textContent = stats.totalTokens.toLocaleString();
    if (savedEl) savedEl.textContent = stats.savedTokens.toLocaleString();
    if (requestsEl) requestsEl.textContent = stats.requests.toLocaleString();
    if (rateEl) {
      const rate = stats.totalTokens > 0
        ? Math.round((stats.savedTokens / stats.totalTokens) * 100)
        : 0;
      rateEl.textContent = `${rate}%`;
    }
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Re-initialize on SPA navigation
  let lastUrl = location.href;
  new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(init, 500);
    }
  }).observe(document, { subtree: true, childList: true });
})();