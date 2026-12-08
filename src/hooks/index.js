/**
 * Claude Code Hooks Integration
 */

import { getOptimizer } from '../optimizer/index.js';

let optimizer = null;

export function initHooks(options = {}) {
  optimizer = getOptimizer(options);
  return optimizer;
}

export function getOptimizerInstance() {
  return optimizer;
}

export async function preToolUse(context) {
  const { tool, parameters } = context;

  if (tool !== 'Task') return context;

  try {
    const { prompt, subagent_type } = parameters;

    const optimized = await optimizer.quickOptimize(
      [{ role: 'user', content: prompt }],
      null
    );

    return {
      ...context,
      parameters: {
        ...parameters,
        prompt: optimized.messages[optimized.messages.length - 1]?.content || prompt,
        _optimization: optimized._optimization
      }
    };
  } catch (e) {
    console.error('Token optimizer hook error:', e.message);
    return context;
  }
}

export async function postToolUse(context) {
  const { tool, result } = context;

  if (tool === 'Task' && result?._optimization) {
    const opt = result._optimization;
    console.log(`[TokenOptimizer] ${opt.reductionPercent}% reduction (${opt.originalTokens}→${opt.optimizedTokens} tokens)`);

    if (opt.targetMet) {
      console.log('[TokenOptimizer] ✓ 90%+ target achieved!');
    }
  }

  return context;
}

export async function userPromptSubmit(context) {
  const { prompt } = context;

  const triggers = ['@optimize', '@lean', '@token-save', '/optimize', '/lean'];
  const shouldOptimize = triggers.some(t => prompt.includes(t));

  if (shouldOptimize) {
    let cleanPrompt = prompt;
    for (const t of triggers) {
      cleanPrompt = cleanPrompt.replace(t, '').trim();
    }

    try {
      const optimized = await optimizer.quickOptimize(
        [{ role: 'user', content: cleanPrompt }]
      );

      const opt = optimized._optimization;
      return {
        ...context,
        prompt: optimized.messages[optimized.messages.length - 1]?.content || cleanPrompt,
        _optimizationNote: `Token optimization applied: ${opt.reductionPercent}% reduction`
      };
    } catch (e) {
      console.error('Prompt optimization failed:', e.message);
    }
  }

  return context;
}

export async function sessionStart() {
  if (optimizer) {
    const stats = optimizer.cache.getStats();
    console.log(`[TokenOptimizer] Cache: ${stats.entries} entries, ${(stats.totalSize/1024).toFixed(1)}KB`);
  }
}

export function generateHooksConfig() {
  return {
    hooks: {
      PreToolUse: [
        {
          matcher: "Task",
          hooks: [{
            type: "command",
            command: "node -e \"import('./hooks/index.js').then(m => m.preToolUse(JSON.parse(process.argv[1]))).then(r => console.log(JSON.stringify(r)))\""
          }]
        }
      ],
      PostToolUse: [
        {
          matcher: "Task",
          hooks: [{
            type: "command",
            command: "node -e \"import('./hooks/index.js').then(m => m.postToolUse(JSON.parse(process.argv[1]))).then(r => console.log(JSON.stringify(r)))\""
          }]
        }
      ],
      UserPromptSubmit: [
        {
          hooks: [{
            type: "command",
            command: "node -e \"import('./hooks/index.js').then(m => m.userPromptSubmit(JSON.parse(process.argv[1]))).then(r => console.log(JSON.stringify(r)))\""
          }]
        }
      ],
      SessionStart: [
        {
          hooks: [{
            type: "command",
            command: "node -e \"import('./hooks/index.js').then(m => m.sessionStart())\""
          }]
        }
      ]
    }
  };
}

export function generateSlashCommands() {
  return {
    '/optimize': {
      description: 'Enable aggressive token optimization for this conversation',
      usage: '/optimize [on|off|status|stats]'
    },
    '/lean': {
      description: 'Quick toggle for token optimization',
      usage: '/lean'
    },
    '/token-stats': {
      description: 'Show token usage statistics',
      usage: '/token-stats'
    }
  };
}