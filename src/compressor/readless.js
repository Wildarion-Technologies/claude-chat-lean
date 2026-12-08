/**
 * Read Less Compression - compresses content before model reads it
 * Based on Caveman's "Read less" rock: trim-2 keeps only lines your ask needs
 */

export class ReadLessCompressor {
  constructor(options = {}) {
    this.mode = options.mode || 'trim-2'; // 'trim-1', 'trim-2', 'trim-3', 'blocks'
    this.maxLines = options.maxLines || 200;
    this.queryKeywords = new Set();
    this.foldMarker = '... [folded]';
  }

  /**
   * Main entry - compress content based on query relevance
   */
  async compress(content, query, options = {}) {
    if (!content || content.length < 500) return content;

    this.queryKeywords = this.extractKeywords(query);

    switch (this.mode) {
      case 'trim-1':
        return this.trimLevel1(content);
      case 'trim-2':
        return this.trimLevel2(content);
      case 'trim-3':
        return this.trimLevel3(content);
      case 'blocks':
        return this.blocksMode(content, options);
      default:
        return this.trimLevel2(content);
    }
  }

  /**
   * trim-1: Remove obviously irrelevant lines (comments, blank lines, debug)
   */
  trimLevel1(content) {
    const lines = content.split('\n');
    const filtered = lines.filter(line => {
      const trimmed = line.trim();
      // Keep non-empty, non-comment-only lines
      if (!trimmed) return false;
      if (trimmed.startsWith('//') && !this.hasKeyword(trimmed)) return false;
      if (trimmed.startsWith('#') && !this.hasKeyword(trimmed)) return false;
      if (trimmed.startsWith('/*') || trimmed.startsWith('*')) return false;
      if (trimmed.match(/^(console\.log|debug|print|logger)/i)) return false;
      return true;
    });

    return this.addFoldMarkers(lines, filtered);
  }

  /**
   * trim-2: Keep only lines relevant to query + context (DEFAULT)
   * This is Caveman's measured 42.9% session cost reduction
   */
  trimLevel2(content) {
    const lines = content.split('\n');
    const scored = lines.map((line, i) => ({
      line,
      index: i,
      score: this.scoreLine(line)
    }));

    // Keep high-score lines + surrounding context
    const threshold = 0.3;
    const keep = new Set();

    for (const { line, index, score } of scored) {
      if (score >= threshold) {
        // Keep this line + 2 lines before/after
        for (let j = Math.max(0, index - 2); j <= Math.min(lines.length - 1, index + 2); j++) {
          keep.add(j);
        }
      }
    }

    // Always keep first 10 lines (imports, exports, class defs)
    for (let i = 0; i < Math.min(10, lines.length); i++) {
      keep.add(i);
    }

    // Always keep last 5 lines
    for (let i = Math.max(0, lines.length - 5); i < lines.length; i++) {
      keep.add(i);
    }

    const sortedIndices = Array.from(keep).sort((a, b) => a - b);
    const filtered = sortedIndices.map(i => lines[i]);

    return this.addFoldMarkers(lines, filtered, sortedIndices);
  }

  /**
   * trim-3: Maximum aggression - only direct keyword matches + signature lines
   */
  trimLevel3(content) {
    const lines = content.split('\n');
    const keep = new Set();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (this.scoreLine(line) > 0.5) {
        keep.add(i);
        // Minimal context
        if (i > 0) keep.add(i - 1);
        if (i < lines.length - 1) keep.add(i + 1);
      }
    }

    // First 5 lines only
    for (let i = 0; i < Math.min(5, lines.length); i++) keep.add(i);

    const sorted = Array.from(keep).sort((a, b) => a - b);
    const filtered = sorted.map(i => lines[i]);

    return this.addFoldMarkers(lines, filtered, sorted);
  }

  /**
   * Blocks mode: Keep entire code blocks/functions that are relevant
   * Based on Caveman's "Blocks" rock - 397→76 tokens for test runs
   */
  blocksMode(content, options = {}) {
    const { language = 'javascript' } = options;
    const blocks = this.extractBlocks(content, language);

    const scored = blocks.map(block => ({
      ...block,
      score: this.scoreBlock(block.content)
    }));

    scored.sort((a, b) => b.score - a.score);

    let result = '';
    let usedLines = 0;
    const maxLines = this.maxLines;

    for (const block of scored) {
      if (usedLines + block.lines > maxLines && result.length > 0) break;

      result += `${this.foldMarker} (${block.type}:${block.name}, ${block.lines} lines)\n`;
      result += block.content + '\n';
      usedLines += block.lines;
    }

    return result;
  }

  /**
   * Score a single line for relevance
   */
  scoreLine(line) {
    let score = 0;
    const lower = line.toLowerCase();

    // Direct keyword matches
    for (const kw of this.queryKeywords) {
      if (lower.includes(kw)) {
        score += 0.5;
        // Bonus for code identifiers
        if (/\b\w*${kw}\w*\b/i.test(line)) score += 0.3;
      }
    }

    // Structural importance
    if (/^(export|import|class|interface|function|const|let|var|def|fn|pub)\b/.test(line.trim())) score += 0.4;
    if (/^\s*[}\]\)];?\s*$/.test(line)) score += 0.1; // Block endings

    // Penalize verbose comments
    if (/^\s*\/\/\s+.{50,}/.test(line)) score -= 0.2;

    return Math.max(0, Math.min(1, score));
  }

  scoreBlock(block) {
    let score = 0;
    for (const kw of this.queryKeywords) {
      if (block.content.toLowerCase().includes(kw)) score += 1;
      if (block.name.toLowerCase().includes(kw)) score += 2;
    }
    return score;
  }

  extractKeywords(query) {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have',
      'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      'this', 'that', 'these', 'those', 'i', 'you', 'we', 'they', 'it',
      'can', 'need', 'want', 'like', 'please', 'help', 'how', 'what', 'why',
      'fix', 'add', 'remove', 'update', 'change', 'modify', 'create', 'delete'
    ]);

    return new Set(
      query.toLowerCase()
        .match(/\b\w{3,}\b/g) || []
        .filter(w => !stopWords.has(w))
    );
  }

  hasKeyword(line) {
    for (const kw of this.queryKeywords) {
      if (line.toLowerCase().includes(kw)) return true;
    }
    return false;
  }

  addFoldMarkers(originalLines, filteredLines, keptIndices = null) {
    if (filteredLines.length >= originalLines.length * 0.9) {
      return filteredLines.join('\n'); // Not much folded
    }

    let result = '';
    let lastKept = -2;

    for (let i = 0; i < filteredLines.length; i++) {
      const originalIndex = keptIndices ? keptIndices[i] : originalLines.indexOf(filteredLines[i], lastKept + 1);

      if (originalIndex - lastKept > 1) {
        const foldedCount = originalIndex - lastKept - 1;
        result += `${this.foldMarker} (${foldedCount} lines)\n`;
      }

      result += filteredLines[i] + '\n';
      lastKept = originalIndex;
    }

    // Check for folded lines at end
    if (originalLines.length - lastKept > 1) {
      result += `${this.foldMarker} (${originalLines.length - lastKept - 1} lines)\n`;
    }

    return result;
  }

  extractBlocks(content, language) {
    const blocks = [];
    const lines = content.split('\n');
    let currentBlock = null;
    let braceDepth = 0;
    let inFunction = false;
    let functionName = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Detect block starts
      if (language === 'javascript' || language === 'typescript') {
        // Function/class/interface
        const fnMatch = trimmed.match(/^(export\s+)?(async\s+)?(function\s+(\w+)|const\s+(\w+)\s*=|class\s+(\w+)|interface\s+(\w+))/);
        if (fnMatch && !inFunction) {
          if (currentBlock) blocks.push(this.finalizeBlock(currentBlock, lines));
          functionName = fnMatch[4] || fnMatch[5] || fnMatch[6] || fnMatch[7] || 'anonymous';
          currentBlock = { type: 'function', name: functionName, start: i, lines: [], braces: 0 };
          inFunction = true;
        }
      } else if (language === 'python') {
        const defMatch = trimmed.match(/^(async\s+)?def\s+(\w+)|^class\s+(\w+)/);
        if (defMatch && !inFunction) {
          if (currentBlock) blocks.push(this.finalizeBlock(currentBlock, lines));
          functionName = defMatch[2] || defMatch[3] || 'anonymous';
          currentBlock = { type: 'function', name: functionName, start: i, lines: [], indent: this.getIndent(line) };
          inFunction = true;
        }
      }

      if (currentBlock) {
        currentBlock.lines.push(line);

        // Track braces for JS/TS
        if (language === 'javascript' || language === 'typescript') {
          for (const ch of line) {
            if (ch === '{') currentBlock.braces++;
            if (ch === '}') currentBlock.braces--;
          }
          if (currentBlock.braces === 0 && inFunction) {
            blocks.push(this.finalizeBlock(currentBlock, lines));
            currentBlock = null;
            inFunction = false;
          }
        } else if (language === 'python') {
          // Python uses indentation
          if (i > currentBlock.start) {
            const currIndent = this.getIndent(line);
            if (currIndent <= currentBlock.indent && trimmed && !trimmed.startsWith('#')) {
              blocks.push(this.finalizeBlock(currentBlock, lines));
              currentBlock = null;
              inFunction = false;
            }
          }
        }
      }
    }

    if (currentBlock) blocks.push(this.finalizeBlock(currentBlock, lines));

    return blocks;
  }

  finalizeBlock(block, lines) {
    const content = block.lines.join('\n');
    return {
      type: block.type,
      name: block.name,
      start: block.start,
      end: block.start + block.lines.length - 1,
      lines: block.lines.length,
      content
    };
  }

  getIndent(line) {
    const match = line.match(/^(\s*)/);
    return match ? match[1].length : 0;
  }
}

// Convenience function
export async function readLessCompress(content, query, mode = 'trim-2') {
  const compressor = new ReadLessCompressor({ mode });
  return compressor.compress(content, query);
}