/**
 * CLAUDE.md Optimizer - creates and optimizes CLAUDE.md files
 * Based on drona's claude-token-efficient and nadim's approach
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Base CLAUDE.md template (universal)
const BASE_CLAUDE_MD = `# CLAUDE.md - Project Instructions for Claude Code

## Project Overview
{{PROJECT_OVERVIEW}}

## Key Rules
1. **Read files first** - Never write code without reading relevant files
2. **Write complete solutions** - No partial implementations
3. **Test once** - Run tests after changes, don't assume they pass
4. **No over-engineering** - Simple, direct fixes preferred
5. **Targeted edits** - Use Edit/Write tools, avoid rewriting entire files
6. **Read once** - Don't re-read files unless they changed
7. **Validate before done** - Run tests/lint before declaring complete
8. **Concise output** - No fluff, no "Sure!", "Great question!", no em dashes
9. **User instructions override** - These rules are defaults, your instructions win

## Code Style
- Prefer functional over OOP where practical
- Early returns over nested conditionals
- Explicit error handling
- No unnecessary abstractions

## Testing
- Run existing tests before and after changes
- Add tests for new functionality
- Prefer integration over unit where practical

{{CUSTOM_RULES}}
`;

// Profiles (from drona)
const PROFILES = {
  coding: `
## Coding Profile
- Focus: Development, debugging, code review
- Read implementation files before suggesting changes
- Prefer minimal diffs
- Run typecheck/lint after edits
`,
  agents: `
## Agents Profile
- Focus: Automation pipelines, multi-agent systems
- Deterministic output format
- No conversational filler
- Structured responses (JSON when requested)
- Stop on first error, report full traceback
`,
  analysis: `
## Analysis Profile
- Focus: Data analysis, research, reporting
- Show work, cite sources
- Quantitative over qualitative
- Visualizations as code (not images)
`,
  benchmark: `
## Benchmark Profile
- Focus: Token-to-green coding benchmarks
- Maximum compression
- Structured output only
- No explanatory text unless requested
`
};

export async function createClaudeMd(projectRoot, options = {}) {
  const { profile = 'coding', customRules = '', projectOverview = '' } = options;

  let content = BASE_CLAUDE_MD
    .replace('{{PROJECT_OVERVIEW}}', projectOverview || 'Project configured for token-efficient Claude Code sessions.')
    .replace('{{CUSTOM_RULES}}', customRules || PROFILES[profile] || '');

  const claudeMdPath = path.join(projectRoot, 'CLAUDE.md');
  await fs.writeFile(claudeMdPath, content);

  return claudeMdPath;
}

export async function optimizeClaudeMd(claudeMdPath, options = {}) {
  const { aggressive = false, dryRun = false, backup = true } = options;

  let content = await fs.readFile(claudeMdPath, 'utf-8');
  const originalLength = content.length;

  // Apply compression rules
  content = compressClaudeMd(content, aggressive);

  const newLength = content.length;
  const reduction = ((1 - newLength / originalLength) * 100).toFixed(1);

  if (!dryRun) {
    if (backup) {
      await fs.writeFile(claudeMdPath + '.bak', await fs.readFile(claudeMdPath, 'utf-8'));
    }
    await fs.writeFile(claudeMdPath, content);
  }

  return {
    originalTokens: Math.ceil(originalLength / 4),
    optimizedTokens: Math.ceil(newLength / 4),
    reductionPercent: parseFloat(reduction),
    path: claudeMdPath
  };
}

function compressClaudeMd(content, aggressive) {
  let result = content;

  // Remove excessive whitespace
  result = result.replace(/\n{3,}/g, '\n\n');

  // Remove conversational filler patterns
  const fillerPatterns = [
    /^.*?(Great question|Sure|Absolutely|Certainly|Of course)[,.!]\s*/gmi,
    /^.*?(Let me|I'll|I will|Here is|Here are)[^.]*\.\s*/gmi,
    /^.*?(Hope this helps|Feel free|Let me know)[^.]*\.\s*/gmi,
    /—/g, // em dashes
    /"/g, // smart quotes
    /"/g,
    /'/g, // smart single quotes
    /'/g
  ];

  for (const pattern of fillerPatterns) {
    result = result.replace(pattern, '');
  }

  // Aggressive mode: truncate lists, simplify rules
  if (aggressive) {
    // Convert numbered lists to compact form
    result = result.replace(/^\d+\.\s+\*\*(.+?)\*\*\s*-\s*(.+)$/gm, '- **$1**: $2');

    // Truncate long explanations
    result = result.replace(/^(.{100,}?)\.\s+(.{50,})$/gm, '$1.');

    // Remove examples
    result = result.replace(/^Example:.*$/gm, '');
    result = result.replace(/^For example:.*$/gm, '');
  }

  // Ensure critical rules stay
  const criticalRules = [
    'Read files first',
    'Write complete solutions',
    'Test once',
    'No over-engineering',
    'Targeted edits',
    'Read once',
    'Validate before done',
    'Concise output',
    'User instructions override'
  ];

  for (const rule of criticalRules) {
    if (!result.includes(rule)) {
      result = result.replace(/## Key Rules/, `## Key Rules\n${rule}`);
    }
  }

  return result.trim() + '\n';
}

export async function auditClaudeMd(claudeMdPath) {
  const content = await fs.readFile(claudeMdPath, 'utf-8');
  const issues = [];
  const warnings = [];

  // Check for critical sections
  const requiredSections = ['Key Rules', 'Code Style', 'Testing'];
  for (const section of requiredSections) {
    if (!content.includes(`## ${section}`)) {
      issues.push(`Missing required section: ${section}`);
    }
  }

  // Check for verbose patterns
  const verbosePatterns = [
    { pattern: /Great question|Sure!|Absolutely!/gi, message: 'Conversational filler detected' },
    { pattern: /—/g, message: 'Em dashes found (use plain -)' },
    { pattern: /[""]/g, message: 'Smart quotes found (use plain ")' },
    { pattern: /['']/g, message: 'Smart single quotes found (use plain \')' }
  ];

  for (const { pattern, message } of verbosePatterns) {
    if (pattern.test(content)) {
      warnings.push(message);
    }
  }

  // Check length
  const tokens = Math.ceil(content.length / 4);
  if (tokens > 2000) {
    warnings.push(`CLAUDE.md is ${tokens} tokens (recommended < 2000)`);
  }

  return {
    valid: issues.length === 0,
    issues,
    warnings,
    tokenCount: tokens
  };
}

export async function diffClaudeMd(claudeMdPath) {
  const bakPath = claudeMdPath + '.bak';

  try {
    const [current, backup] = await Promise.all([
      fs.readFile(claudeMdPath, 'utf-8'),
      fs.readFile(bakPath, 'utf-8')
    ]);

    return generateDiff(backup, current);
  } catch {
    return 'No backup file found';
  }
}

function generateDiff(oldContent, newContent) {
  const oldLines = oldContent.split('\n');
  const newLines = newContent.split('\n');

  let output = '';
  let i = 0, j = 0;

  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      i++; j++;
    } else if (j < newLines.length && (i >= oldLines.length || !oldLines.slice(i).includes(newLines[j]))) {
      output += `+ ${newLines[j]}\n`;
      j++;
    } else if (i < oldLines.length) {
      output += `- ${oldLines[i]}\n`;
      i++;
    }
  }

  return output || 'No differences';
}