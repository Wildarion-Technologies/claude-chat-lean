/**
 * Auto Model Router - dynamically selects model per request
 * Based on Caveman's "Auto" rock: picks model and effort for each ask
 * Achieves ~0.46x cost of Opus at xhigh
 */

import { countTokens, countTokensMessages, countTokensFiles } from '../tokenizer/index.js';

export class AutoRouter {
  constructor(options = {}) {
    this.preferences = options.preferences || 'balanced';
    this.fallbackModel = options.fallbackModel || 'claude-3-5-sonnet-20241022';
    this.costThreshold = options.costThreshold || 0.5; // Switch if cheaper model can handle

    this.models = {
      'claude-3-5-haiku-20241022': {
        name: 'Haiku',
        maxInputTokens: 200000,
        maxOutputTokens: 8192,
        costPer1kInput: 0.80,
        costPer1kOutput: 4.00,
        latency: 'fast',
        quality: 7,
        strengths: ['simple-qa', 'formatting', 'extraction', 'classification', 'summarization', 'grep', 'read']
      },
      'claude-3-5-sonnet-20241022': {
        name: 'Sonnet',
        maxInputTokens: 200000,
        maxOutputTokens: 8192,
        costPer1kInput: 3.00,
        costPer1kOutput: 15.00,
        latency: 'medium',
        quality: 9,
        strengths: ['coding', 'analysis', 'debugging', 'refactoring', 'architecture', 'writing', 'multi-step']
      },
      'claude-3-opus-20240229': {
        name: 'Opus',
        maxInputTokens: 200000,
        maxOutputTokens: 4096,
        costPer1kInput: 15.00,
        costPer1kOutput: 75.00,
        latency: 'slow',
        quality: 10,
        strengths: ['complex-reasoning', 'multi-step', 'creative', 'math', 'science', 'novel-problems']
      }
    };

    this.taskProfiles = {
      'read': { complexity: 10, preferredModels: ['haiku', 'sonnet'] },
      'grep': { complexity: 10, preferredModels: ['haiku', 'sonnet'] },
      'glob': { complexity: 5, preferredModels: ['haiku'] },
      'edit': { complexity: 30, preferredModels: ['haiku', 'sonnet'] },
      'write': { complexity: 40, preferredModels: ['sonnet'] },
      'bash': { complexity: 20, preferredModels: ['haiku', 'sonnet'] },
      'task': { complexity: 50, preferredModels: ['sonnet', 'opus'] },
      'code-review': { complexity: 45, preferredModels: ['sonnet'] },
      'debugging': { complexity: 55, preferredModels: ['sonnet', 'opus'] },
      'refactoring': { complexity: 60, preferredModels: ['sonnet', 'opus'] },
      'architecture': { complexity: 80, preferredModels: ['opus'] },
      'research': { complexity: 70, preferredModels: ['sonnet', 'opus'] },
      'creative': { complexity: 75, preferredModels: ['opus'] }
    };
  }

  /**
   * Select optimal model for request
   */
  async selectModel(request) {
    const { messages, files, taskType, estimatedOutputTokens } = request;

    // Analyze request complexity
    const analysis = await this.analyzeRequest({
      ...request,
      estimatedOutputTokens: estimatedOutputTokens || this.estimateOutputTokens(taskType || 'chat', 30)
    });

    // Get candidate models
    const candidates = this.getCandidateModels(analysis, taskType);

    // Score each candidate
    const scored = await Promise.all(
      candidates.map(model => this.scoreModel(model, analysis, request))
    );

    // Pick best
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    return {
      model: best.model,
      reason: best.reason,
      analysis,
      alternatives: scored.slice(1).map(s => ({ model: s.model, score: s.score.toFixed(2) }))
    };
  }

  async analyzeRequest(request) {
    const { messages, files, taskType, estimatedOutputTokens } = request;

    let complexity = 0;
    const factors = [];

    // Base task complexity
    const profile = this.taskProfiles[taskType] || { complexity: 30 };
    complexity += profile.complexity;
    factors.push(`task:${taskType}=${profile.complexity}`);

    // Message analysis
    const userMessages = messages?.filter(m => m.role === 'user') || [];
    const lastUser = userMessages[userMessages.length - 1]?.content || '';

    // Length
    if (lastUser.length > 5000) { complexity += 25; factors.push('very-long-prompt'); }
    else if (lastUser.length > 2000) { complexity += 15; factors.push('long-prompt'); }
    else if (lastUser.length > 500) { complexity += 8; factors.push('med-prompt'); }

    // Complexity keywords
    const complexPatterns = [
      { pattern: /\b(architect|design|refactor|optimize|debug|investigate|analyze|compare|evaluate|strategy|plan)\b/i, weight: 10 },
      { pattern: /\b(recursive|algorithm|distributed|concurrent|async|parallel|consensus|byzantine)\b/i, weight: 15 },
      { pattern: /\b(why|explain|reason|prove|derive|logic|step.by.step|think|reason)\b/i, weight: 12 },
      { pattern: /\b(fix|bug|error|issue|problem|crash|fail)\b/i, weight: 8 },
      { pattern: /\b(create|implement|build|design|develop)\b/i, weight: 8 }
    ];

    for (const { pattern, weight } of complexPatterns) {
      if (pattern.test(lastUser)) {
        complexity += weight;
        factors.push(`kw:${pattern.source.slice(2, -2)}`);
      }
    }

    // File context
    if (files && files.length > 0) {
      const totalSize = files.reduce((sum, f) => sum + (f.content?.length || 0), 0);
      if (files.length > 15) { complexity += 20; factors.push('many-files'); }
      else if (files.length > 5) { complexity += 10; factors.push('several-files'); }
      if (totalSize > 200000) { complexity += 20; factors.push('large-context'); }
      else if (totalSize > 50000) { complexity += 10; factors.push('med-context'); }
    }

    // Conversation length
    if (messages && messages.length > 10) { complexity += 15; factors.push('long-conversation'); }
    else if (messages && messages.length > 5) { complexity += 8; factors.push('med-conversation'); }

    // Estimate tokens
    const inputTokens = await this.estimateInputTokens(request);
    const outputTokens = estimatedOutputTokens || this.estimateOutputTokens(taskType, complexity);

    return {
      complexity: Math.min(100, complexity),
      factors,
      inputTokens,
      outputTokens,
      taskType
    };
  }

  getCandidateModels(analysis, taskType) {
    const profile = this.taskProfiles[taskType] || { preferredModels: ['sonnet'] };
    const preferred = profile.preferredModels || ['sonnet'];

    // Always include preferred models
    const candidates = new Set(preferred);

    // Add cheaper models if complexity allows
    if (analysis.complexity < 40) candidates.add('haiku');
    if (analysis.complexity < 70) candidates.add('sonnet');
    if (analysis.complexity > 50) candidates.add('opus');

    return Array.from(candidates).map(k => this.getModelKey(k));
  }

  getModelKey(name) {
    const map = {
      'haiku': 'claude-3-5-haiku-20241022',
      'sonnet': 'claude-3-5-sonnet-20241022',
      'opus': 'claude-3-opus-20240229'
    };
    return map[name] || name;
  }

  async scoreModel(modelKey, analysis, request) {
    const model = this.models[modelKey];
    if (!model) return { model: modelKey, score: -1, reason: 'Unknown model' };

    let score = 0;
    const reasons = [];

    // Quality match (0-10)
    const qualityNeeded = analysis.complexity / 10;
    const qualityMatch = Math.max(0, 1 - Math.abs(model.quality - qualityNeeded) / 5);
    score += qualityMatch * 30;
    reasons.push(`quality:${(qualityMatch*100).toFixed(0)}%`);

    // Cost efficiency
    const estimatedCost = this.estimateCost(model, analysis.inputTokens, analysis.outputTokens);
    const cheapestCost = Math.min(...Object.values(this.models).map(m =>
      this.estimateCost(m, analysis.inputTokens, analysis.outputTokens)
    ));
    const costRatio = cheapestCost / estimatedCost;
    score += costRatio * 25;
    reasons.push(`cost:${(costRatio*100).toFixed(0)}%`);

    // Token budget fit
    const totalTokens = analysis.inputTokens + analysis.outputTokens;
    const budgetFit = totalTokens < model.maxInputTokens * 0.8 ? 1 : 0.5;
    score += budgetFit * 20;
    reasons.push(`budget:${budgetFit}`);

    // Task affinity
    const taskMatch = model.strengths.some(s =>
      analysis.factors.some(f => f.includes(s))
    ) ? 1 : 0.5;
    score += taskMatch * 15;
    reasons.push(`task:${taskMatch}`);

    // Latency preference
    const latencyScore = { fast: 1, medium: 0.7, slow: 0.4 }[model.latency] || 0.5;
    score += latencyScore * 10;
    reasons.push(`latency:${latencyScore}`);

    return {
      model: modelKey,
      score,
      reason: `${model.name}: ${reasons.join(', ')}`
    };
  }

  estimateCost(model, inputTokens, outputTokens) {
    return (inputTokens / 1000) * model.costPer1kInput + (outputTokens / 1000) * model.costPer1kOutput;
  }

  async estimateInputTokens(request) {
    const { messages, files, context } = request;
    let tokens = 0;

    if (messages) {
      tokens += await countTokensMessages(messages);
    }
    if (files) {
      tokens += await countTokensFiles(files);
    }
    if (context) {
      tokens += await countTokens(JSON.stringify(context));
    }

    return tokens;
  }

  estimateOutputTokens(taskType, complexity) {
    const baseOutput = {
      'read': 500, 'grep': 300, 'glob': 200, 'edit': 1000,
      'write': 2000, 'bash': 800, 'task': 3000,
      'code-review': 2000, 'debugging': 2500, 'refactoring': 3000,
      'architecture': 4000, 'research': 3500, 'creative': 4000
    };

    const base = baseOutput[taskType] || 1500;
    return Math.ceil(base * (1 + complexity / 100));
  }

  // Convenience: quick model selection for chat
  async quickSelect(messages, taskType = 'chat') {
    return this.selectModel({ messages, files: [], taskType });
  }
}

// Export singleton
let autoRouter = null;
export function getAutoRouter(options) {
  if (!autoRouter) autoRouter = new AutoRouter(options);
  return autoRouter;
}