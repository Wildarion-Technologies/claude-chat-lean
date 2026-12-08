/**
 * Main entry point - Token Optimizer for Claude Code
 * Integrates: nadim's CLAUDE.md pruning, anshma's manifest, drona's profiles,
 * caveman's read-less/auto/blocks, accurate token counting
 */

import { TokenOptimizer, getOptimizer } from './optimizer/index.js';
import { initHooks, generateHooksConfig, generateSlashCommands } from './hooks/index.js';
import { ContextCache } from './cache/index.js';
import { ModelRouter } from './router/index.js';
import { AutoRouter, getAutoRouter } from './router/auto.js';
import { RelevanceFilter } from './relevance/index.js';
import { ReadLessCompressor, readLessCompress } from './compressor/readless.js';
import { generateManifest, formatManifest } from './manifest/index.js';
import { createClaudeMd, optimizeClaudeMd, auditClaudeMd, diffClaudeMd } from './claude-md/index.js';
import { countTokens, countTokensMessages, countTokensFiles, estimateTokens } from './tokenizer/index.js';

export {
  TokenOptimizer,
  getOptimizer,
  initHooks,
  generateHooksConfig,
  generateSlashCommands,
  ContextCache,
  ModelRouter,
  AutoRouter,
  getAutoRouter,
  RelevanceFilter,
  ReadLessCompressor,
  readLessCompress,
  generateManifest,
  formatManifest,
  createClaudeMd,
  optimizeClaudeMd,
  auditClaudeMd,
  diffClaudeMd,
  countTokens,
  countTokensMessages,
  countTokensFiles,
  estimateTokens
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
    case 'manifest':
      return manageManifest(args[1], args[2], args[3]);
    case 'claude-md':
      return manageClaudeMd(args[1], args[2], args[3]);
    case 'read-less':
      return testReadLess(args[1], args[2]);
    case 'auto':
      return testAutoRouter(args[1], args.slice(2).join(' '));
    case 'measure':
      return measureTokens(args[1]);
    case 'prune':
      return pruneClaudeMd(args[1], args[2]);
    case 'compress':
      return compressClaudeMd(args[1], args[2]);
    case 'audit':
      return auditClaudeMdCli(args[1]);
    case 'diff':
      return diffClaudeMdCli(args[1]);
    default:
      return showHelp();
  }
}

async function initProject(targetDir = '.') {
  console.log('🔧 Initializing Token Optimizer...');

  const config = {
    compression: { aggressiveMode: true, maxTokens: 8000 },
    cache: { maxSize: '100MB', ttl: '7d' },
    routing: { preferences: 'balanced', auto: { preferences: 'balanced' } },
    relevance: { maxFiles: 10 },
    readLess: { mode: 'trim-2' },
    manifest: { enabled: true, path: '.token-optimizer/CONTEXT_MANIFEST.md' },
    claudeMd: { enabled: true, profile: 'coding' }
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
  console.log(`   Read Less Savings: ${stats.readLessSavings} tokens`);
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

async function manageManifest(action, projectRoot, arg) {
  const optimizer = getOptimizer();
  const root = projectRoot || process.cwd();

  switch (action) {
    case 'generate':
      console.log(`📋 Generating manifest for ${root}...`);
      const manifest = await generateManifest(root);
      console.log(formatManifest(manifest));
      console.log(`\n✅ Manifest saved to ${optimizer.manifestPath}`);
      break;
    case 'show':
      if (optimizer.manifest) {
        console.log(formatManifest(optimizer.manifest));
      } else {
        console.log('No manifest loaded. Run: token-optimizer manifest generate');
      }
      break;
    case 'path':
      console.log(`Manifest path: ${optimizer.manifestPath}`);
      break;
    default:
      console.log('Usage: token-optimizer manifest [generate|show|path] [project-root]');
  }
}

async function manageClaudeMd(action, path, arg) {
  const claudeMdPath = path || 'CLAUDE.md';

  switch (action) {
    case 'init':
      const profile = arg || 'coding';
      console.log(`📝 Creating CLAUDE.md with ${profile} profile...`);
      await createClaudeMd(process.cwd(), { profile });
      console.log(`✅ Created ${claudeMdPath}`);
      break;
    case 'optimize':
      console.log(`🗜️ Optimizing ${claudeMdPath}...`);
      const result = await optimizeClaudeMd(claudeMdPath, { aggressive: true });
      console.log(`   Original: ${result.originalTokens} tokens`);
      console.log(`   Optimized: ${result.optimizedTokens} tokens`);
      console.log(`   Reduction: ${result.reductionPercent}%`);
      break;
    case 'audit':
      console.log(`🔍 Auditing ${claudeMdPath}...`);
      const audit = await auditClaudeMd(claudeMdPath);
      console.log(`   Valid: ${audit.valid ? '✅' : '❌'}`);
      console.log(`   Tokens: ${audit.tokenCount}`);
      if (audit.issues.length) console.log('   Issues:', audit.issues);
      if (audit.warnings.length) console.log('   Warnings:', audit.warnings);
      break;
    case 'diff':
      console.log(`📊 Diff for ${claudeMdPath}:`);
      const diff = await diffClaudeMd(claudeMdPath);
      console.log(diff);
      break;
    default:
      console.log('Usage: token-optimizer claude-md [init|optimize|audit|diff] [path] [profile]');
  }
}

async function testReadLess(filePath, query) {
  if (!filePath || !query) {
    console.log('Usage: token-optimizer read-less <file> "query"');
    return;
  }

  const fs = await import('fs/promises');
  const content = await fs.readFile(filePath, 'utf-8');

  const compressor = new ReadLessCompressor({ mode: 'trim-2' });
  const result = await compressor.compress(content, query);

  console.log(`\n📄 Original: ${content.length} chars (~${Math.ceil(content.length/4)} tokens)`);
  console.log(`📄 Compressed: ${result.length} chars (~${Math.ceil(result.length/4)} tokens)`);
  console.log(`📉 Reduction: ${((1 - result.length/content.length) * 100).toFixed(1)}%`);
  console.log('\n--- Compressed Content ---');
  console.log(result);
}

async function testAutoRouter(taskType, prompt) {
  if (!prompt) {
    console.log('Usage: token-optimizer auto <task-type> "prompt"');
    return;
  }

  const router = getAutoRouter();
  const result = await router.selectModel({
    messages: [{ role: 'user', content: prompt }],
    files: [],
    taskType: taskType || 'chat'
  });

  console.log(`\n🧠 Auto Router Decision:`);
  console.log(`   Model: ${result.model}`);
  console.log(`   Reason: ${result.reason}`);
  console.log(`   Complexity: ${result.analysis.complexity}/100`);
  console.log(`   Input Tokens: ${result.analysis.inputTokens}`);
  console.log(`   Est. Output: ${result.analysis.outputTokens}`);
  console.log(`   Factors: ${result.analysis.factors.join(', ')}`);
  console.log(`\n📋 Alternatives:`);
  for (const alt of result.alternatives) {
    console.log(`   ${alt.model}: score ${alt.score}`);
  }
}

async function measureTokens(path) {
  const fs = await import('fs/promises');
  const targetPath = path || 'CLAUDE.md';

  try {
    const content = await fs.readFile(targetPath, 'utf-8');
    const tokens = await countTokens(content);
    console.log(`\n📊 ${targetPath}: ${tokens} tokens (${content.length} chars)`);
  } catch {
    console.log(`File not found: ${targetPath}`);
  }
}

async function pruneClaudeMd(path, arg) {
  const claudeMdPath = path || 'CLAUDE.md';
  const aggressive = arg === '--aggressive' || arg === '-a';

  console.log(`✂️ Pruning ${claudeMdPath}...`);
  const result = await optimizeClaudeMd(claudeMdPath, { aggressive, backup: true });
  console.log(`   Original: ${result.originalTokens} tokens`);
  console.log(`   Optimized: ${result.optimizedTokens} tokens`);
  console.log(`   Reduction: ${result.reductionPercent}%`);
}

async function compressClaudeMd(path, arg) {
  const claudeMdPath = path || 'CLAUDE.md';
  const dryRun = arg === '--dry-run';

  console.log(`🗜️ Compressing ${claudeMdPath}${dryRun ? ' (dry run)' : ''}...`);
  const result = await optimizeClaudeMd(claudeMdPath, { aggressive: true, dryRun });
  console.log(`   Original: ${result.originalTokens} tokens`);
  console.log(`   Optimized: ${result.optimizedTokens} tokens`);
  console.log(`   Reduction: ${result.reductionPercent}%`);
}

async function auditClaudeMdCli(path) {
  const claudeMdPath = path || 'CLAUDE.md';
  console.log(`🔍 Auditing ${claudeMdPath}...`);
  const audit = await auditClaudeMd(claudeMdPath);
  console.log(`   Valid: ${audit.valid ? '✅' : '❌'}`);
  console.log(`   Tokens: ${audit.tokenCount}`);
  if (audit.issues.length) console.log('   Issues:', audit.issues);
  if (audit.warnings.length) console.log('   Warnings:', audit.warnings);
}

async function diffClaudeMdCli(path) {
  const claudeMdPath = path || 'CLAUDE.md';
  console.log(`📊 Diff for ${claudeMdPath}:`);
  const diff = await diffClaudeMd(claudeMdPath);
  console.log(diff);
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
    routing: { preferences: optimizer.router.preferences, auto: optimizer.autoRouter?.preferences },
    relevance: { maxFiles: optimizer.relevance.maxFiles },
    readLess: { mode: optimizer.readLess.mode },
    manifest: { enabled: optimizer.manifestEnabled, path: optimizer.manifestPath },
    claudeMd: { enabled: optimizer.claudeMdEnabled, profile: optimizer.claudeMdProfile }
  }, null, 2));
}

function showHelp() {
  console.log(`
🚀 Token Optimizer for Claude Code - 90%+ token reduction

Integrates best techniques from:
  • nadimtuhin/claude-token-optimizer (CLAUDE.md pruning, measurement)
  • anshmajumdar121/context-optimizer (manifest, structural reasoning)
  • drona23/claude-token-efficient (profiles, concise output)
  • JuliusBrussee/caveman (read-less trim-2, auto router, blocks)

Usage:
  token-optimizer <command> [args]

Core Commands:
  init [dir]              Initialize project with full config
  optimize "prompt"       Optimize a prompt and show savings
  stats                   Show optimization statistics
  cache [clear|stats]     Manage cache
  hooks                   Show hook configuration for Claude Code
  config                  Show current configuration

Manifest Commands (anshma's approach):
  manifest generate [dir] Generate CONTEXT_MANIFEST.md for project
  manifest show           Show current manifest
  manifest path           Show manifest path

CLAUDE.md Commands (nadim + drona):
  claude-md init [profile]    Create CLAUDE.md (coding|agents|analysis|benchmark)
  claude-md optimize [path]   Prune & compress CLAUDE.md (nadim's prune)
  claude-md audit [path]      Audit CLAUDE.md token health
  claude-md diff [path]       Show diff vs backup

Advanced Features (caveman):
  read-less <file> "query"    Test read-less compression (trim-2)
  auto <task-type> "prompt"   Test auto model router
  measure [path]              Measure tokens in file (default: CLAUDE.md)
  prune [path] [--aggressive] Prune CLAUDE.md (nadim's prune)
  compress [path] [--dry-run] Compress CLAUDE.md
  audit [path]                Audit CLAUDE.md
  diff [path]                 Diff CLAUDE.md vs backup

Triggers (use in chat):
  @optimize, @lean, @token-save, /optimize, /lean

Examples:
  token-optimizer init
  token-optimizer manifest generate .
  token-optimizer claude-md init coding
  token-optimizer optimize "refactor this entire codebase to use async patterns"
  token-optimizer read-less src/auth.js "fix login bug"
  token-optimizer auto debugging "debug the memory leak"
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