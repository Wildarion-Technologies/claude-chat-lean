/**
 * Diff-only compression - only send changes, not full files
 */

export async function diffOnly(oldContent, newContent, options = {}) {
  const { contextLines = 3, maxDiffSize = 5000 } = options;

  if (!oldContent) return newContent;
  if (oldContent === newContent) return '';

  const oldLines = oldContent.split('\n');
  const newLines = newContent.split('\n');

  const diff = computeDiff(oldLines, newLines);

  let output = '';
  for (const hunk of diff) {
    output += formatHunk(hunk, contextLines);
    if (output.length > maxDiffSize) {
      output += '\n... [diff truncated]';
      break;
    }
  }

  return output || newContent;
}

function computeDiff(oldLines, newLines) {
  const n = oldLines.length;
  const m = newLines.length;
  const max = n + m;

  const v = new Array(2 * max + 1).fill(-1);
  const trace = [];

  v[max + 1] = 0;

  for (let d = 0; d <= max; d++) {
    const vCopy = [...v];
    trace.push(vCopy);

    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[max + k - 1] < v[max + k + 1])) {
        x = v[max + k + 1];
      } else {
        x = v[max + k - 1] + 1;
      }

      let y = x - k;

      while (x < n && y < m && oldLines[x] === newLines[y]) {
        x++;
        y++;
      }

      v[max + k] = x;

      if (x >= n && y >= m) {
        return buildDiffPath(trace, oldLines, newLines, d, max);
      }
    }
  }

  return [{ type: 'replace', oldLines, newLines }];
}

function buildDiffPath(trace, oldLines, newLines, d, max) {
  const path = [];
  let x = oldLines.length;
  let y = newLines.length;

  for (let i = trace.length - 1; i >= 0; i--) {
    const v = trace[i];
    const k = x - y;

    let prevK;
    if (k === -i || (k !== i && v[max + k - 1] < v[max + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }

    const prevX = v[max + prevK];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      path.unshift({ type: 'equal', line: oldLines[x - 1] });
      x--; y--;
    }

    if (x > prevX) {
      path.unshift({ type: 'delete', line: oldLines[x - 1] });
      x--;
    } else if (y > prevY) {
      path.unshift({ type: 'insert', line: newLines[y - 1] });
      y--;
    }
  }

  return groupIntoHunks(path);
}

function groupIntoHunks(path) {
  const hunks = [];
  let currentHunk = [];

  for (const item of path) {
    if (item.type === 'equal' && currentHunk.length > 0) {
      const recentChanges = currentHunk.filter(c => c.type !== 'equal').length;
      if (recentChanges === 0) {
        hunks.push(currentHunk);
        currentHunk = [];
      }
    }
    currentHunk.push(item);
  }

  if (currentHunk.length > 0) hunks.push(currentHunk);

  return hunks.map(hunk => ({
    type: hunk.some(c => c.type !== 'equal') ? 'change' : 'equal',
    lines: hunk
  }));
}

function formatHunk(hunk, contextLines) {
  if (hunk.type === 'equal') return '';

  const lines = hunk.lines;
  let output = '';
  let oldStart = 1, newStart = 1;
  let oldCount = 0, newCount = 0;

  for (const line of lines) {
    if (line.type === 'equal' || line.type === 'delete') oldCount++;
    if (line.type === 'equal' || line.type === 'insert') newCount++;
  }

  output += `@@ -${oldStart},${oldCount} +${newStart},${newCount} @@\n`;

  for (const line of lines) {
    switch (line.type) {
      case 'equal': output += ` ${line.line}\n`; break;
      case 'delete': output += `-${line.line}\n`; break;
      case 'insert': output += `+${line.line}\n`; break;
    }
  }

  return output;
}