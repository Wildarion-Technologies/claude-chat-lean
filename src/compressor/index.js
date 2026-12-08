/**
 * Aggressive Context Compressor
 * Techniques: Summarization, Diff-only, Semantic deduplication, Token-aware truncation
 */

import { summarize } from './summarizer.js';
import { diffOnly } from './diff.js';
import { semanticDedup } from './dedup.js';

export class ContextCompressor {
  constructor(options = {}) {
    this.maxTokens = options.maxTokens || 8000;
    this.aggressiveMode = options.aggressiveMode || false;
    this.preserveRecent = options.preserveRecent || 3;
  }

  async compress(context, messages) {
    if (!context || Object.keys(context).length === 0) return context;

    const compressed = { ...context };

    if (compressed.files) {
      compressed.files = await this.compressFiles(compressed.files, messages);
    }

    if (compressed.analysis) {
      compressed.analysis = await summarize(compressed.analysis, {
        maxTokens: 500,
        focus: 'key-findings'
      });
    }

    if (compressed.gitHistory) {
      compressed.gitHistory = await summarize(compressed.gitHistory, {
        maxTokens: 300,
        focus: 'recent-changes'
      });
    }

    return compressed;
  }

  async compressMessages(messages) {
    if (!messages || messages.length <= this.preserveRecent) return messages;

    const recent = messages.slice(-this.preserveRecent);
    const older = messages.slice(0, -this.preserveRecent);

    if (older.length === 0) return messages;

    const summary = await summarize(older.map(m => `${m.role}: ${m.content}`).join('\n'), {
      maxTokens: 800,
      focus: 'decisions-and-outcomes'
    });

    return [
      { role: 'system', content: `[Conversation Summary]\n${summary}`, _compressed: true },
      ...recent
    ];
  }

  async aggressiveCompress(optimized, model) {
    const { messages, files, context } = optimized;

    const budgets = {
      'claude-3-5-haiku-20241022': { messages: 2000, files: 1500, context: 1000 },
      'claude-3-5-sonnet-20241022': { messages: 4000, files: 3000, context: 2000 },
      'claude-3-opus-20240229': { messages: 6000, files: 5000, context: 3000 }
    };

    const budget = budgets[model] || budgets['claude-3-5-sonnet-20241022'];

    let result = { ...optimized };

    if (files && files.length > 0) {
      result.files = await this.compressFilesAggressive(files, budget.files, messages);
    }

    if (messages) {
      result.messages = await this.compressMessagesAggressive(messages, budget.messages);
    }

    if (context) {
      result.context = await this.compressContextMinimal(context, budget.context);
    }

    return result;
  }

  async compressFiles(files, messages) {
    const query = messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
    const keywords = this.extractKeywords(query);

    return files.map(file => {
      if (!file.content) return file;

      if (file.content.length > 5000) {
        const relevant = this.extractRelevantSections(file.content, keywords);
        return {
          ...file,
          content: relevant,
          _truncated: true,
          _originalLength: file.content.length
        };
      }
      return file;
    });
  }

  async compressFilesAggressive(files, tokenBudget, messages) {
    const query = messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
    const keywords = this.extractKeywords(query);

    let usedTokens = 0;
    const result = [];

    for (const file of files) {
      if (!file.content) continue;

      const chunks = this.extractRelevantChunks(file.content, keywords, 3);
      const chunkContent = chunks.join('\n...\n');
      const chunkTokens = Math.ceil(chunkContent.length / 4);

      if (usedTokens + chunkTokens > tokenBudget && result.length > 0) break;

      result.push({
        path: file.path,
        content: chunkContent,
        _aggressive: true,
        _chunksUsed: chunks.length,
        _originalLength: file.content.length
      });
      usedTokens += chunkTokens;
    }

    return result;
  }

  async compressMessagesAggressive(messages, tokenBudget) {
    if (messages.length <= 2) return messages;

    const system = messages.find(m => m.role === 'system');
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');

    const essential = [system, lastAssistant, lastUser].filter(Boolean);
    const essentialTokens = essential.reduce((sum, m) => sum + Math.ceil(m.content.length / 4), 0);

    if (essentialTokens <= tokenBudget) return essential;

    return essential.map(m => ({
      ...m,
      content: m.content.slice(0, tokenBudget * 4 / essential.length),
      _truncated: true
    }));
  }

  async compressContextMinimal(context, tokenBudget) {
    const entries = Object.entries(context);
    let used = 0;
    const result = {};

    const priority = ['currentTask', 'recentErrors', 'keyPatterns', 'fileStructure', 'gitHistory'];
    const sorted = entries.sort((a, b) => {
      const ai = priority.indexOf(a[0]);
      const bi = priority.indexOf(b[0]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

    for (const [key, value] of sorted) {
      const tokens = Math.ceil(JSON.stringify(value).length / 4);
      if (used + tokens > tokenBudget) break;
      result[key] = value;
      used += tokens;
    }

    return result;
  }

  extractKeywords(text) {
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'this', 'that', 'these', 'those']);

    return text
      .toLowerCase()
      .match(/\b\w{3,}\b/g) || []
      .filter(w => !stopWords.has(w))
      .reduce((acc, w) => {
        acc[w] = (acc[w] || 0) + 1;
        return acc;
      }, {});
  }

  extractRelevantSections(content, keywords) {
    const lines = content.split('\n');
    const scored = lines.map((line, i) => {
      let score = 0;
      for (const kw of Object.keys(keywords)) {
        if (line.toLowerCase().includes(kw)) score += keywords[kw];
      }
      return { line, index: i, score };
    });

    const top = scored.sort((a, b) => b.score - a.score).slice(0, 50);
    const indices = new Set(top.map(t => t.index));

    const finalIndices = new Set();
    for (const idx of indices) {
      for (let i = Math.max(0, idx - 2); i <= Math.min(lines.length - 1, idx + 2); i++) {
        finalIndices.add(i);
      }
    }

    return Array.from(finalIndices).sort((a, b) => a - b).map(i => lines[i]).join('\n');
  }

  extractRelevantChunks(content, keywords, maxChunks) {
    const lines = content.split('\n');
    const chunkSize = 50;
    const chunks = [];

    for (let i = 0; i < lines.length; i += chunkSize) {
      const chunk = lines.slice(i, i + chunkSize).join('\n');
      let score = 0;
      for (const kw of Object.keys(keywords)) {
        if (chunk.toLowerCase().includes(kw)) score += keywords[kw];
      }
      if (score > 0 || chunks.length < 2) {
        chunks.push({ content: chunk, score, start: i });
      }
    }

    return chunks
      .sort((a, b) => b.score - a.score)
      .slice(0, maxChunks)
      .map(c => c.content);
  }
}