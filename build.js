#!/usr/bin/env node
/**
 * Build script - creates distribution package
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function build() {
  console.log('🔨 Building claude-token-optimizer...');

  const pkg = JSON.parse(await fs.readFile(path.join(__dirname, 'package.json'), 'utf-8'));

  // Files to include in npm package
  const files = [
    'src/',
    'README.md',
    'LICENSE',
    'CHANGELOG.md',
    'package.json'
  ];

  // Verify all source files exist
  for (const file of files) {
    const fullPath = path.join(__dirname, file);
    try {
      await fs.access(fullPath);
      console.log(`  ✓ ${file}`);
    } catch {
      console.error(`  ✗ Missing: ${file}`);
      process.exit(1);
    }
  }

  // Run tests
  console.log('\n🧪 Running tests...');
  const { spawn } = await import('node:child_process');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['test'], { stdio: 'inherit', cwd: __dirname });
    proc.on('close', code => code === 0 ? resolve() : reject(new Error('Tests failed')));
  });

  console.log('\n✅ Build successful!');
  console.log(`📦 Version: ${pkg.version}`);
  console.log(`📁 Files: ${files.join(', ')}`);
}

build().catch(e => {
  console.error('❌ Build failed:', e.message);
  process.exit(1);
});