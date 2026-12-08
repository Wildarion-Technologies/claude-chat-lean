#!/usr/bin/env node
/**
 * Generate PNG icons from SVG for browser extension
 * Uses sharp for conversion (install: npm install sharp)
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SIZES = [16, 32, 48, 128];
const SVG_PATH = path.join(__dirname, 'icons', 'icon.svg');
const OUTPUT_DIR = path.join(__dirname, 'icons');

async function generateIcons() {
  try {
    // Try to use sharp if available
    let sharp;
    try {
      sharp = (await import('sharp')).default;
    } catch {
      console.log('sharp not available, creating placeholder PNGs...');
      await createPlaceholderPNGs();
      return;
    }

    const svgBuffer = await fs.readFile(SVG_PATH);

    for (const size of SIZES) {
      const outputPath = path.join(OUTPUT_DIR, `icon${size}.png`);
      await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toFile(outputPath);
      console.log(`✓ Generated icon${size}.png`);
    }

    console.log('\n✅ All icons generated successfully!');
  } catch (error) {
    console.error('Error generating icons:', error.message);
    await createPlaceholderPNGs();
  }
}

async function createPlaceholderPNGs() {
  // Create minimal valid PNG files (1x1 transparent) as placeholders
  // These are valid minimal PNG files
  const minimalPNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );

  for (const size of SIZES) {
    const outputPath = path.join(OUTPUT_DIR, `icon${size}.png`);
    await fs.writeFile(outputPath, minimalPNG);
    console.log(`✓ Created placeholder icon${size}.png`);
  }

  console.log('\n⚠️  Placeholder icons created. Replace with actual icons for production.');
  console.log('   Run: npm install sharp && node extension/generate-icons.js');
}

generateIcons();