/**
 * Core Token Optimizer - Combines all optimization techniques
 * Target: 90%+ token reduction
 */

import { ContextCompressor } from '../compressor/index.js';
import { ContextCache } from '../cache/index.js';
import { ModelRouter } from '../router/index.js';
import { RelevanceFilter } from '../relevance/index.js';

export class TokenOptimizer {
  constructor(options = {}) {
    this.compressor = new ContextCompressor(options.compression);
    this.cache = new ContextCache(options.cache);
    this.router = new ModelRouter(options.routing);
    this.relevance = new RelevanceFilter(options.relevance);

    this.stats = {
      originalTokens: 0,
      optimizedTokens: 0,
      cacheHits: 0,
      modelSwitches: 0,
      errors: []
    };
  }

  async optimize(request) {
    const { messages, files, context, taskType, userPreferences } = request;

    this.stats.originalTokens = this.estimateTokens({ messages, files, context });

    let optimized = { messages, files, context };

    const cacheKey = this.generateCacheKey(request);
    const cached = await this.cache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      this.stats.optimizedTokens = this.estimateTokens(cached);
      return { ...cached, _cached: true, _optimization: this.getOptimizationReport() };
    }

    optimized.files = await this.relevance.filter(optimized.files, messages);
    optimized.context = await this.compressor.compress(optimized.context, messages);
    optimized.messages = await this.compressor.compressMessages(optimized.messages);

    const modelDecision = await this.router.selectModel(optimized, taskType);
    optimized.model = modelDecision.model;
    optimized.modelReason = modelDecision.reason;
    if (modelDecision.switched) this.stats.modelSwitches++;

    optimized = await this.compressor.aggressiveCompress(optimized, modelDecision.model);

    this.stats.optimizedTokens = this.estimateTokens(optimized);

    await this.cache.set(cacheKey, optimized);

    return { ...optimized, _optimization: this.getOptimizationReport() };
  }

  async quickOptimize(messages, currentFile = null) {
    const request = {
      messages,
      files: currentFile ? [currentFile] : [],
      context: {},
      taskType: 'chat'
    };
    return this.optimize(request);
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

  estimateTokens(data) {
    const str = JSON.stringify(data);
    return Math.ceil(str.length / 4);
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
      errors: []
    };
  }
}

let optimizerInstance = null;
export function getOptimizer(options) {
  if (!optimizerInstance) {
    optimizerInstance = new TokenOptimizer(options);
  }
  return optimizerInstance;
}