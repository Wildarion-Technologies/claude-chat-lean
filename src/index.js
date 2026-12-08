/**
 * Main entry point - Token Optimizer for Claude Code
 */

import { TokenOptimizer, getOptimizer } from './optimizer/index.js';
import { initHooks, generateHooksConfig, generateSlashCommands } from './hooks/index.js';
import { ContextCache } from './cache/index.js';
import { ModelRouter } from './router/index.js';
import { RelevanceFilter } from './relevance/index.js';

export {
  TokenOptimizer,
  getOptimizer,
  initHooks,
  generateHooksConfig,
  generateSlashCommands,
  ContextCache,
  ModelRouter,
  RelevanceFilter
};

// CLI interface
export async function cli(args) {
  const command = args[0];

  switch (command) {
    case 'init':
      return initProject(args[1]);
    case 'optimize':
      return optimizePrompt(args.slice(1).join(' '));
    case 'stats':
      return showStats();
    case 'cache':
      return manageCache(args[1], args[2]);
    case 'hooks':
      return installHooks();
    case 'config':
      return showConfig();
    default:
      return showHelp();
  }
}

async function initProject(targetDir = '.') {
  console.log('🔧 Initializing Token Optimizer...');

  const config = {
    compression: { aggressiveMode: true, maxTokens: 8000 },
    cache: { maxSize: '100MB', ttl: '7d' },
    routing: { preferences: 'balanced' },
    relevance: { maxFiles: 10 }
  };

  console.log('✅ Token Optimizer initialized!');
  console.log('📝 Add to your Claude Code settings.json:');
  console.log(JSON.stringify(generateHooksConfig(), null, 2));

  return config;
}

async function optimizePrompt(prompt) {
  if (!prompt) {
    console.log('Usage: token-optimizer optimize "your prompt here"');
    return;
  }

  const optimizer = getOptimizer();
  const result = await optimizer.quickOptimize([{ role: 'user', content: prompt }]);

  console.log('\n📊 Optimization Report:');
  console.log(`   Original: ${result._optimization.originalTokens} tokens`);
  console.log(`   Optimized: ${result._optimization.optimizedTokens} tokens`);
  console.log(`   Reduction: ${result._optimization.reductionPercent}%`);
  console.log(`   Model: ${result.model} (${result.modelReason})`);

  if (result._cached) {
    console.log('   ✅ Served from cache!');
  }

  console.log('\n📝 Optimized Prompt:');
  console.log(result.messages[result.messages.length - 1]?.content);
}

function showStats() {
  const optimizer = getOptimizer();
  const stats = optimizer.getStats();
  const cacheStats = optimizer.cache.getStats();

  console.log('\n📊 Token Optimizer Statistics:');
  console.log(`   Total Requests: ${stats.cacheHits + (stats.originalTokens > 0 ? 1 : 0)}`);
  console.log(`   Cache Hits: ${stats.cacheHits}`);
  console.log(`   Model Switches: ${stats.modelSwitches}`);
  console.log(`   Avg Reduction: ${stats.reductionPercent}%`);
  console.log(`   Target Met (90%+): ${stats.targetMet ? '✅ Yes' : '❌ No'}`);
  console.log(`\n💾 Cache: ${cacheStats.entries} entries, ${(cacheStats.totalSize/1024).toFixed(1)}KB`);
}

async function manageCache(action, arg) {
  const optimizer = getOptimizer();

  switch (action) {
    case 'clear':
      await optimizer.cache.clear();
      console.log('🗑️ Cache cleared');
      break;
    case 'stats':
      const stats = optimizer.cache.getStats();
      console.log(`Entries: ${stats.entries}, Size: ${(stats.totalSize/1024).toFixed(1)}KB`);
      break;
    default:
      console.log('Usage: token-optimizer cache [clear|stats]');
  }
}

function installHooks() {
  console.log('\n🔗 Hook Configuration for Claude Code:');
  console.log('Add this to ~/.claude/settings.json or .claude/settings.json:\n');
  console.log(JSON.stringify(generateHooksConfig(), null, 2));

  console.log('\n📋 Slash Commands:');
  console.log(JSON.stringify(generateSlashCommands(), null, 2));

  console.log('\n🎯 Usage in chat:');
  console.log('  @optimize your prompt here');
  console.log('  @lean your prompt here');
  console.log('  /optimize on|off|stats');
}

function showConfig() {
  const optimizer = getOptimizer();
  console.log('\n⚙️ Current Configuration:');
  console.log(JSON.stringify({
    compression: optimizer.compressor,
    cache: { maxSize: optimizer.cache.maxSize, ttl: optimizer.cache.ttl },
    routing: { preferences: optimizer.router.preferences },
    relevance: { maxFiles: optimizer.relevance.maxFiles }
  }, null, 2));
}

function showHelp() {
  console.log(`
🚀 Token Optimizer for Claude Code - 90%+ token reduction

Usage:
  token-optimizer <command> [args]

Commands:
  init [dir]        Initialize project with config
  optimize "prompt" Optimize a prompt and show savings
  stats             Show optimization statistics
  cache [clear|stats] Manage cache
  hooks             Show hook configuration for Claude Code
  config            Show current configuration
  help              Show this help

Triggers (use in chat):
  @optimize, @lean, @token-save, /optimize, /lean

Examples:
  token-optimizer init
  token-optimizer optimize "refactor this entire codebase to use async patterns"
  token-optimizer stats
  token-optimizer hooks
`);
}

// Run CLI if executed directly
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

if (import.meta.url === `file://${process.argv[1]}`) {
  cli(process.argv.slice(2)).catch(console.error);
}