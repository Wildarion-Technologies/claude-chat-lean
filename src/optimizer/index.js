/**
 * Core Token Optimizer - Combines all optimization techniques
 * Target: 90%+ token reduction
 * Integrates: nadim's CLAUDE.md pruning, anshma's manifest, drona's profiles,
 * caveman's read-less/auto/blocks, accurate token counting
 */

import { ContextCompressor } from '../compressor/index.js';
import { ContextCache } from '../cache/index.js';
import { ModelRouter } from '../router/index.js';
import { AutoRouter, getAutoRouter } from '../router/auto.js';
import { RelevanceFilter } from '../relevance/index.js';
import { ReadLessCompressor, readLessCompress } from '../compressor/readless.js';
import { generateManifest, formatManifest } from '../manifest/index.js';
import { createClaudeMd, optimizeClaudeMd, auditClaudeMd, diffClaudeMd } from '../claude-md/index.js';
import { countTokens, countTokensMessages, countTokensFiles, estimateTokens } from '../tokenizer/index.js';

export class TokenOptimizer {
  constructor(options = {}) {
    this.compressor = new ContextCompressor(options.compression);
    this.cache = new ContextCache(options.cache);
    this.router = new ModelRouter(options.routing);
    this.autoRouter = getAutoRouter(options.routing?.auto);
    this.relevance = new RelevanceFilter(options.relevance);
    this.readLess = new ReadLessCompressor(options.readLess);

    // Manifest generator for project indexing
    this.manifest = null;
    this.manifestPath = options.manifest?.path || '.token-optimizer/CONTEXT_MANIFEST.md';
    this.manifestEnabled = options.manifest?.enabled !== false;

    // CLAUDE.md optimizer
    this.claudeMdEnabled = options.claudeMd?.enabled !== false;
    this.claudeMdProfile = options.claudeMd?.profile || 'coding';

    this.stats = {
      originalTokens: 0,
      optimizedTokens: 0,
      cacheHits: 0,
      modelSwitches: 0,
      readLessSavings: 0,
      manifestHits: 0,
      errors: []
    };

    this.config = options;
  }

  /**
   * Main optimization pipeline - applies all techniques in sequence
   */
  async optimize(request) {
    const { messages, files, context, taskType, userPreferences, projectRoot } = request;

    // Accurate token counting
    this.stats.originalTokens = await this.countRequestTokens({ messages, files, context });

    let optimized = { messages, files, context };

    // 1. Check cache first (biggest win - 90%+ for repeated queries)
    const cacheKey = this.generateCacheKey(request);
    const cached = await this.cache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      this.stats.optimizedTokens = await this.countRequestTokens(cached);
      return { ...cached, _cached: true, _optimization: this.getOptimizationReport() };
    }

    // 2. Generate/update project manifest (anshma's approach)
    if (this.manifestEnabled && projectRoot && !this.manifest) {
      this.manifest = await this.getOrCreateManifest(projectRoot);
      optimized.context = { ...optimized.context, manifest: this.manifest.summary };
    }

    // 3. Filter relevance - only send files relevant to the query (anshma + caveman)
    optimized.files = await this.relevance.filter(optimized.files, messages);

    // 4. Apply Read Less compression to file contents (caveman's trim-2)
    if (optimized.files && optimized.files.length > 0) {
      const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
      const query = lastUserMsg?.content || '';

      const originalFileTokens = await countTokensFiles(optimized.files);
      optimized.files = await this.applyReadLess(optimized.files, query);
      const compressedFileTokens = await countTokensFiles(optimized.files);
      this.stats.readLessSavings += originalFileTokens - compressedFileTokens;
    }

    // 5. Compress context - summarize long conversations, diff-only for files
    optimized.context = await this.compressor.compress(optimized.context, messages);
    optimized.messages = await this.compressor.compressMessages(optimized.messages);

    // 6. Select optimal model using Auto router (caveman's Auto)
    const modelDecision = await this.autoRouter.selectModel({
      messages: optimized.messages,
      files: optimized.files,
      context: optimized.context,
      taskType: taskType || 'chat'
    });
    optimized.model = modelDecision.model;
    optimized.modelReason = modelDecision.reason;
    if (modelDecision.model !== 'claude-3-5-sonnet-20241022') this.stats.modelSwitches++;

    // 7. Apply aggressive compression for the selected model
    optimized = await this.compressor.aggressiveCompress(optimized, modelDecision.model);

    // 8. Final accurate token count
    this.stats.optimizedTokens = await this.countRequestTokens(optimized);

    // 9. Cache the optimized result
    await this.cache.set(cacheKey, optimized);

    return { ...optimized, _optimization: this.getOptimizationReport(), _modelAnalysis: modelDecision.analysis };
  }

  /**
   * Quick optimization for chat injection - minimal overhead
   */
  async quickOptimize(messages, currentFile = null, projectRoot = null) {
    const request = {
      messages,
      files: currentFile ? [currentFile] : [],
      context: {},
      taskType: 'chat',
      projectRoot
    };
    return this.optimize(request);
  }

  /**
   * Apply Read Less compression to files
   */
  async applyReadLess(files, query) {
    const compressed = [];
    for (const file of files) {
      if (!file.content) {
        compressed.push(file);
        continue;
      }

      const compressedContent = await this.readLess.compress(file.content, query, {
        language: this.detectLanguage(file.path)
      });

      compressed.push({
        ...file,
        content: compressedContent,
        _readLess: true,
        _originalLength: file.content.length
      });
    }
    return compressed;
  }

  detectLanguage(filePath) {
    const ext = filePath.split('.').pop()?.toLowerCase();
    const map = {
      'js': 'javascript', 'ts': 'typescript', 'jsx': 'javascript', 'tsx': 'typescript',
      'py': 'python', 'java': 'java', 'go': 'go', 'rs': 'rust',
      'cpp': 'cpp', 'c': 'c', 'cs': 'csharp', 'rb': 'ruby', 'php': 'php'
    };
    return map[ext] || 'text';
  }

  /**
   * Get or create project manifest
   */
  async getOrCreateManifest(projectRoot) {
    if (this.manifest) return this.manifest;

    try {
      const manifest = await generateManifest(projectRoot, {
        maxFiles: 5000,
        excludePatterns: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**']
      });

      // Save manifest for reuse
      const fs = await import('fs/promises');
      const path = await import('path');
      const manifestDir = path.dirname(this.manifestPath);
      await fs.mkdir(manifestDir, { recursive: true });
      await fs.writeFile(this.manifestPath, formatManifest(manifest));

      this.manifest = manifest;
      return manifest;
    } catch (e) {
      console.warn('Manifest generation failed:', e.message);
      return null;
    }
  }

  /**
   * Initialize CLAUDE.md for project (drona + nadim approach)
   */
  async initClaudeMd(projectRoot, options = {}) {
    return createClaudeMd(projectRoot, {
      profile: this.claudeMdProfile,
      projectOverview: options.overview,
      customRules: options.customRules
    });
  }

  /**
   * Optimize existing CLAUDE.md (nadim's prune/compress)
   */
  async optimizeClaudeMd(claudeMdPath, options = {}) {
    return optimizeClaudeMd(claudeMdPath, options);
  }

  /**
   * Audit CLAUDE.md for token health
   */
  async auditClaudeMd(claudeMdPath) {
    return auditClaudeMd(claudeMdPath);
  }

  generateCacheKey(request) {
    const { messages, files, taskType } = request;
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
    const content = lastUserMsg?.content || '';
    const fileHashes = files?.map(f => f.path + (f.hash || '')).sort().join('|') || '';
    return `tokopt:${taskType}:${this.hash(content + fileHashes)}`;
  }

  hash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  async countRequestTokens(data) {
    const { messages, files, context } = data;
    let tokens = 0;

    if (messages) tokens += await countTokensMessages(messages);
    if (files) tokens += await countTokensFiles(files);
    if (context) tokens += await countTokens(JSON.stringify(context));

    return tokens;
  }

  getOptimizationReport() {
    const reduction = this.stats.originalTokens > 0
      ? ((1 - this.stats.optimizedTokens / this.stats.originalTokens) * 100).toFixed(1)
      : 0;

    return {
      originalTokens: this.stats.originalTokens,
      optimizedTokens: this.stats.optimizedTokens,
      reductionPercent: parseFloat(reduction),
      cacheHits: this.stats.cacheHits,
      modelSwitches: this.stats.modelSwitches,
      readLessSavings: this.stats.readLessSavings,
      manifestHits: this.stats.manifestHits,
      targetMet: reduction >= 90
    };
  }

  getStats() {
    return { ...this.stats, ...this.getOptimizationReport() };
  }

  resetStats() {
    this.stats = {
      originalTokens: 0,
      optimizedTokens: 0,
      cacheHits: 0,
      modelSwitches: 0,
      readLessSavings: 0,
      manifestHits: 0,
      errors: []
    };
  }
}

// Singleton
let optimizerInstance = null;
export function getOptimizer(options) {
  if (!optimizerInstance) {
    optimizerInstance = new TokenOptimizer(options);
  }
  return optimizerInstance;
}