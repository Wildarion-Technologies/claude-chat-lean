/**
 * Context Manifest Generator - creates structural index of codebase
 * Based on anshma's context-optimizer approach
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const LANGUAGE_MAP = {
  '.js': 'javascript', '.ts': 'typescript', '.jsx': 'jsx', '.tsx': 'tsx',
  '.py': 'python', '.java': 'java', '.go': 'go', '.rs': 'rust',
  '.cpp': 'cpp', '.c': 'c', '.h': 'c', '.hpp': 'cpp',
  '.cs': 'csharp', '.rb': 'ruby', '.php': 'php', '.swift': 'swift',
  '.kt': 'kotlin', '.scala': 'scala', '.clj': 'clojure',
  '.html': 'html', '.css': 'css', '.scss': 'scss', '.sass': 'sass',
  '.json': 'json', '.yaml': 'yaml', '.yml': 'yaml', '.toml': 'toml',
  '.md': 'markdown', '.txt': 'text', '.sh': 'bash', '.sql': 'sql',
  '.dockerfile': 'dockerfile', '.tf': 'terraform'
};

const IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.vercel',
  'coverage', '.nyc_output', 'target', 'bin', 'obj', '__pycache__',
  '.pytest_cache', '.mypy_cache', '.ruff_cache', 'venv', '.venv',
  'env', '.env', 'vendor', 'bower_components', '.gradle', '.idea',
  '.vscode', '.vs', '*.log', '*.tmp', '*.cache'
]);

const IGNORE_FILES = new Set([
  '.DS_Store', 'Thumbs.db', '*.min.js', '*.min.css', 'package-lock.json',
  'yarn.lock', 'pnpm-lock.yaml', 'requirements.txt', 'Pipfile.lock',
  'poetry.lock', 'go.sum', 'Cargo.lock', 'composer.lock'
]);

export async function generateManifest(projectRoot, options = {}) {
  const { maxFiles = 5000, includePatterns = [], excludePatterns = [] } = options;

  const files = await scanFiles(projectRoot, maxFiles, includePatterns, excludePatterns);
  const manifest = await buildManifest(files, projectRoot);

  return manifest;
}

async function scanFiles(root, maxFiles, includePatterns, excludePatterns) {
  const files = [];
  const queue = [root];

  while (queue.length > 0 && files.length < maxFiles) {
    const dir = queue.shift();
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(root, fullPath);

      // Check ignore patterns
      if (shouldIgnore(relPath, entry.name, entry.isDirectory())) continue;
      if (!matchesPatterns(relPath, includePatterns, excludePatterns)) continue;

      if (entry.isDirectory()) {
        queue.push(fullPath);
      } else if (entry.isFile()) {
        const stats = await fs.stat(fullPath).catch(() => null);
        if (stats && stats.size < 5 * 1024 * 1024) { // Skip files > 5MB
          files.push({ path: relPath, fullPath, size: stats.size });
        }
      }
    }
  }

  return files;
}

function shouldIgnore(relPath, name, isDir) {
  const parts = relPath.split(path.sep);
  for (const part of parts) {
    if (IGNORE_DIRS.has(part) || IGNORE_DIRS.has(name)) return true;
    if (part.startsWith('.') && !['.github', '.vscode'].includes(part)) return true;
  }

  if (!isDir) {
    for (const pattern of IGNORE_FILES) {
      if (minimatch(name, pattern)) return true;
    }
  }
  return false;
}

function matchesPatterns(relPath, include, exclude) {
  if (exclude.length > 0) {
    for (const pattern of exclude) {
      if (minimatch(relPath, pattern)) return false;
    }
  }
  if (include.length > 0) {
    for (const pattern of include) {
      if (minimatch(relPath, pattern)) return true;
    }
    return false;
  }
  return true;
}

function minimatch(str, pattern) {
  // Simple glob matching
  const regex = pattern
    .replace(/\./g, '\\.')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${regex}$`).test(str);
}

async function buildManifest(files, projectRoot) {
  const manifest = {
    generated: new Date().toISOString(),
    root: projectRoot,
    totalFiles: files.length,
    totalSize: files.reduce((sum, f) => sum + f.size, 0),
    languages: {},
    directories: {},
    files: [],
    imports: {},
    exports: {},
    dependencies: {}
  };

  // Process files in parallel batches
  const batchSize = 50;
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);
    await Promise.all(batch.map(f => processFile(f, projectRoot, manifest)));
  }

  // Sort by importance
  manifest.files.sort((a, b) => b.importance - a.importance);

  // Generate summary
  manifest.summary = generateSummary(manifest);

  return manifest;
}

async function processFile(fileInfo, projectRoot, manifest) {
  const { path: relPath, fullPath, size } = fileInfo;
  const ext = path.extname(relPath).toLowerCase();
  const language = LANGUAGE_MAP[ext] || 'unknown';

  // Update language stats
  if (!manifest.languages[language]) {
    manifest.languages[language] = { files: 0, size: 0 };
  }
  manifest.languages[language].files++;
  manifest.languages[language].size += size;

  // Update directory stats
  const dir = path.dirname(relPath) || '.';
  if (!manifest.directories[dir]) {
    manifest.directories[dir] = { files: 0, size: 0 };
  }
  manifest.directories[dir].files++;
  manifest.directories[dir].size += size;

  // Read and analyze content
  let content = '';
  let imports = [];
  let exports = [];
  let lines = 0;
  let complexity = 0;

  try {
    content = await fs.readFile(fullPath, 'utf-8');
    lines = content.split('\n').length;
    ({ imports, exports, complexity } = analyzeCode(content, language));
  } catch {
    // Binary or unreadable file
  }

  // Calculate importance score
  const importance = calculateImportance(relPath, size, lines, exports.length, imports.length, complexity);

  const fileEntry = {
    path: relPath,
    language,
    size,
    lines,
    imports: imports.slice(0, 20), // Limit
    exports: exports.slice(0, 20),
    complexity,
    importance
  };

  manifest.files.push(fileEntry);

  // Track imports/exports for dependency graph
  for (const imp of imports) {
    if (!manifest.imports[imp]) manifest.imports[imp] = [];
    manifest.imports[imp].push(relPath);
  }
  for (const exp of exports) {
    manifest.exports[exp] = relPath;
  }
}

function analyzeCode(content, language) {
  const imports = [];
  const exports = [];
  let complexity = 0;

  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();

    // Imports
    if (language === 'javascript' || language === 'typescript' || language === 'jsx' || language === 'tsx') {
      const importMatch = trimmed.match(/^import\s+.*?\s+from\s+['"]([^'"]+)['"]/);
      if (importMatch) imports.push(importMatch[1]);
      const requireMatch = trimmed.match(/require\(['"]([^'"]+)['"]\)/);
      if (requireMatch) imports.push(requireMatch[1]);
      const exportMatch = trimmed.match(/^export\s+(default\s+)?(const|function|class|interface|type)\s+(\w+)/);
      if (exportMatch) exports.push(exportMatch[3]);
    } else if (language === 'python') {
      const importMatch = trimmed.match(/^(?:from\s+(\S+)\s+)?import\s+(.+)/);
      if (importMatch) imports.push(importMatch[1] || importMatch[2].split(',')[0].trim());
      const defMatch = trimmed.match(/^(?:async\s+)?def\s+(\w+)|^class\s+(\w+)/);
      if (defMatch) exports.push(defMatch[1] || defMatch[2]);
    } else if (language === 'go') {
      const importMatch = trimmed.match(/^import\s+(?:"([^"]+)"|\(([^)]+)\))/);
      if (importMatch) imports.push(importMatch[1] || importMatch[2]);
      const funcMatch = trimmed.match(/^func\s+(?:\(\w+\s+\*?\w+\)\s+)?(\w+)/);
      if (funcMatch) exports.push(funcMatch[1]);
    } else if (language === 'rust') {
      const useMatch = trimmed.match(/^use\s+([^;]+);/);
      if (useMatch) imports.push(useMatch[1]);
      const pubMatch = trimmed.match(/^pub\s+(?:fn|struct|enum|mod|const|static)\s+(\w+)/);
      if (pubMatch) exports.push(pubMatch[1]);
    }

    // Complexity indicators
    if (/\b(if|for|while|switch|catch|&&|\|\||\?\:)\b/.test(trimmed)) complexity++;
    if (/\b(class|interface|trait|impl)\b/.test(trimmed)) complexity += 2;
  }

  return { imports: [...new Set(imports)], exports: [...new Set(exports)], complexity };
}

function calculateImportance(relPath, size, lines, exportCount, importCount, complexity) {
  let score = 0;

  // Entry points are important
  const name = path.basename(relPath).toLowerCase();
  if (['index', 'main', 'app', 'server', 'entry'].some(e => name.includes(e))) score += 50;
  if (['config', 'setup', 'init'].some(e => name.includes(e))) score += 30;

  // Test files less important for context
  if (/\.(test|spec|e2e)\./.test(relPath)) score -= 20;

  // Exported symbols = more important
  score += exportCount * 5;

  // Complexity
  score += Math.min(complexity, 20);

  // Size factor (prefer medium files)
  if (lines > 100 && lines < 500) score += 10;
  else if (lines > 500) score -= 10;

  return Math.max(0, score);
}

function generateSummary(manifest) {
  const topFiles = manifest.files.slice(0, 20).map(f => ({
    path: f.path,
    language: f.language,
    lines: f.lines,
    exports: f.exports.length,
    importance: f.importance
  }));

  const langStats = Object.entries(manifest.languages)
    .sort((a, b) => b[1].size - a[1].size)
    .map(([lang, stats]) => ({ language: lang, ...stats }));

  return {
    topFiles,
    languages: langStats,
    totalFiles: manifest.totalFiles,
    totalLines: manifest.files.reduce((sum, f) => sum + f.lines, 0),
    totalExports: manifest.files.reduce((sum, f) => sum + f.exports.length, 0),
    totalImports: Object.keys(manifest.imports).length
  };
}

export function formatManifest(manifest) {
  let output = `# CONTEXT MANIFEST\n\n`;
  output += `Generated: ${manifest.generated}\n`;
  output += `Root: ${manifest.root}\n`;
  output += `Total Files: ${manifest.totalFiles}\n`;
  output += `Total Size: ${(manifest.totalSize / 1024).toFixed(1)} KB\n\n`;

  output += `## Languages\n`;
  for (const lang of manifest.summary.languages) {
    output += `- ${lang.language}: ${lang.files} files, ${(lang.size / 1024).toFixed(1)} KB\n`;
  }
  output += `\n`;

  output += `## Top Files (by importance)\n`;
  for (const f of manifest.summary.topFiles) {
    output += `- ${f.path} (${f.language}, ${f.lines} lines, ${f.exports} exports, score: ${f.importance})\n`;
  }
  output += `\n`;

  output += `## Directory Structure\n`;
  const dirs = Object.entries(manifest.directories)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 30);
  for (const [dir, stats] of dirs) {
    output += `- ${dir}/: ${stats.files} files, ${(stats.size / 1024).toFixed(1)} KB\n`;
  }

  return output;
}