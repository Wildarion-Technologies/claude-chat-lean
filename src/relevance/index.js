/**
 * Relevance Filter - selects only files relevant to the current query
 */

export class RelevanceFilter {
  constructor(options = {}) {
    this.maxFiles = options.maxFiles || 10;
    this.minScore = options.minScore || 0.1;
    this.includeTests = options.includeTests || false;
    this.includeConfig = options.includeConfig || false;
  }

  async filter(files, messages) {
    if (!files || files.length === 0) return files;
    if (files.length <= this.maxFiles) return files;

    const query = this.extractQuery(messages);
    const keywords = this.extractKeywords(query);

    const scored = files.map(file => ({
      file,
      score: this.scoreFile(file, keywords, query)
    }));

    scored.sort((a, b) => b.score - a.score);

    const relevant = scored
      .filter(s => s.score >= this.minScore)
      .slice(0, this.maxFiles)
      .map(s => s.file);

    const mentioned = this.findMentionedFiles(query, files);
    for (const f of mentioned) {
      if (!relevant.includes(f)) relevant.unshift(f);
    }

    return relevant.slice(0, this.maxFiles);
  }

  extractQuery(messages) {
    const userMessages = messages?.filter(m => m.role === 'user') || [];
    return userMessages.map(m => m.content).join(' ');
  }

  extractKeywords(text) {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have',
      'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      'this', 'that', 'these', 'those', 'i', 'you', 'we', 'they', 'it',
      'can', 'need', 'want', 'like', 'please', 'help', 'how', 'what', 'why'
    ]);

    const words = text.toLowerCase().match(/\b\w{3,}\b/g) || [];
    const freq = {};

    for (const w of words) {
      if (!stopWords.has(w)) {
        freq[w] = (freq[w] || 0) + 1;
      }
    }

    return freq;
  }

  scoreFile(file, keywords, query) {
    let score = 0;
    const path = file.path?.toLowerCase() || '';
    const content = file.content?.toLowerCase() || '';
    const ext = path.split('.').pop() || '';

    for (const [kw, freq] of Object.entries(keywords)) {
      if (path.includes(kw)) score += freq * 10;
      if (path.split('/').some(part => part.includes(kw))) score += freq * 5;
    }

    for (const [kw, freq] of Object.entries(keywords)) {
      const matches = (content.match(new RegExp(kw, 'g')) || []).length;
      score += Math.min(matches, 10) * freq * 2;
    }

    const codeExts = ['js', 'ts', 'jsx', 'tsx', 'py', 'java', 'go', 'rs', 'cpp', 'c', 'h'];
    const configExts = ['json', 'yaml', 'yml', 'toml', 'ini', 'config'];
    const testExts = ['test', 'spec', 'e2e'];

    if (codeExts.includes(ext)) score += 5;
    if (configExts.includes(ext) && this.includeConfig) score += 3;
    if (testExts.some(t => path.includes(t)) && this.includeTests) score += 2;

    if (content) {
      const exports = content.match(/export\s+(const|function|class|default)\s+\w+/g) || [];
      score += exports.length * 2;

      if (content.includes('async') || content.includes('await')) score += 2;
      if (content.includes('class ')) score += 3;
      if (content.includes('interface ')) score += 3;
    }

    if (file.size && file.size < 5000) score += 2;

    return score;
  }

  findMentionedFiles(query, files) {
    const mentioned = [];
    const fileMap = new Map(files.map(f => [f.path.toLowerCase(), f]));

    const pathMatches = query.match(/[\w/.-]+\.(js|ts|jsx|tsx|py|java|go|rs|cpp|json|yaml|yml|md)/gi) || [];

    for (const match of pathMatches) {
      const normalized = match.toLowerCase();
      for (const [path, file] of fileMap) {
        if (path.includes(normalized) || normalized.includes(path.split('/').pop())) {
          mentioned.push(file);
        }
      }
    }

    const importMatches = query.match(/['"`]([\w/.-]+)['"`]/g) || [];
    for (const match of importMatches) {
      const imp = match.slice(1, -1);
      for (const [path, file] of fileMap) {
        if (path.endsWith(imp) || path.includes(imp)) {
          mentioned.push(file);
        }
      }
    }

    return [...new Set(mentioned)];
  }
}