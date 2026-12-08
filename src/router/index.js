/**
 * Smart Model Router - selects optimal model for each task
 */

export class ModelRouter {
  constructor(options = {}) {
    this.preferences = options.preferences || 'balanced';
    this.customRules = options.customRules || [];

    this.models = {
      'claude-3-5-haiku-20241022': {
        maxTokens: 8192,
        costPer1k: { input: 0.80, output: 4.00 },
        strengths: ['simple-qa', 'formatting', 'extraction', 'classification', 'summarization'],
        latency: 'fast'
      },
      'claude-3-5-sonnet-20241022': {
        maxTokens: 8192,
        costPer1k: { input: 3.00, output: 15.00 },
        strengths: ['coding', 'analysis', 'debugging', 'refactoring', 'architecture', 'writing'],
        latency: 'medium'
      },
      'claude-3-opus-20240229': {
        maxTokens: 4096,
        costPer1k: { input: 15.00, output: 75.00 },
        strengths: ['complex-reasoning', 'multi-step', 'creative', 'math', 'science'],
        latency: 'slow'
      }
    };
  }

  async selectModel(optimized, taskType) {
    const { messages, files, context } = optimized;

    const complexity = this.analyzeComplexity(messages, files, context, taskType);

    for (const rule of this.customRules) {
      if (rule.condition(optimized)) {
        return { model: rule.model, reason: rule.reason, switched: true };
      }
    }

    let model;
    let reason;

    if (complexity.score <= 30) {
      model = 'claude-3-5-haiku-20241022';
      reason = `Low complexity (${complexity.score}/100) - Haiku sufficient`;
    } else if (complexity.score <= 70) {
      model = 'claude-3-5-sonnet-20241022';
      reason = `Medium complexity (${complexity.score}/100) - Sonnet optimal`;
    } else {
      model = 'claude-3-opus-20240229';
      reason = `High complexity (${complexity.score}/100) - Opus needed`;
    }

    if (this.preferences === 'cost' && model !== 'claude-3-5-haiku-20241022') {
      if (complexity.score < 50) {
        model = 'claude-3-5-haiku-20241022';
        reason += ' (cost preference)';
      }
    } else if (this.preferences === 'quality' && model !== 'claude-3-opus-20240229') {
      if (complexity.score > 40) {
        model = 'claude-3-opus-20240229';
        reason += ' (quality preference)';
      }
    }

    const estimatedTokens = this.estimateRequestTokens(optimized);
    const modelInfo = this.models[model];
    if (estimatedTokens > modelInfo.maxTokens * 0.8) {
      if (model === 'claude-3-5-haiku-20241022') {
        model = 'claude-3-5-sonnet-20241022';
        reason += ' (token budget)';
      }
    }

    return { model, reason, switched: model !== 'claude-3-5-sonnet-20241022', complexity };
  }

  analyzeComplexity(messages, files, context, taskType) {
    let score = 0;
    const factors = [];

    const taskScores = {
      'chat': 10,
      'code-review': 40,
      'debugging': 50,
      'refactoring': 60,
      'architecture': 80,
      'research': 70,
      'creative': 75,
      'analysis': 45
    };
    score += taskScores[taskType] || 30;
    factors.push(`task:${taskType}=${taskScores[taskType] || 30}`);

    const userMessages = messages?.filter(m => m.role === 'user') || [];
    const lastUser = userMessages[userMessages.length - 1]?.content || '';

    if (lastUser.length > 2000) { score += 20; factors.push('long-prompt'); }
    else if (lastUser.length > 500) { score += 10; factors.push('med-prompt'); }

    const complexKeywords = [
      'architect', 'design', 'refactor', 'optimize', 'debug', 'investigate',
      'analyze', 'compare', 'evaluate', 'strategy', 'plan', 'complex',
      'recursive', 'algorithm', 'distributed', 'concurrent', 'async'
    ];
    for (const kw of complexKeywords) {
      if (lastUser.toLowerCase().includes(kw)) { score += 5; factors.push(`kw:${kw}`); }
    }

    const reasoningKeywords = ['why', 'explain', 'reason', 'prove', 'derive', 'logic', 'step by step'];
    for (const kw of reasoningKeywords) {
      if (lastUser.toLowerCase().includes(kw)) { score += 8; factors.push(`reason:${kw}`); }
    }

    if (files && files.length > 0) {
      if (files.length > 10) { score += 15; factors.push('many-files'); }
      else if (files.length > 3) { score += 8; factors.push('several-files'); }

      const totalSize = files.reduce((sum, f) => sum + (f.content?.length || 0), 0);
      if (totalSize > 100000) { score += 15; factors.push('large-files'); }
      else if (totalSize > 20000) { score += 8; factors.push('med-files'); }
    }

    if (messages && messages.length > 6) { score += 10; factors.push('long-conversation'); }

    return { score: Math.min(100, score), factors };
  }

  estimateRequestTokens(optimized) {
    const { messages, files, context } = optimized;
    let tokens = 0;

    if (messages) {
      tokens += messages.reduce((sum, m) => sum + Math.ceil((m.content?.length || 0) / 4), 0);
    }
    if (files) {
      tokens += files.reduce((sum, f) => sum + Math.ceil((f.content?.length || 0) / 4), 0);
    }
    if (context) {
      tokens += Math.ceil(JSON.stringify(context).length / 4);
    }

    return tokens;
  }

  setPreference(pref) {
    this.preferences = pref;
  }

  addRule(condition, model, reason) {
    this.customRules.push({ condition, model, reason });
  }
}