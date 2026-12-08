#!/usr/bin/env node
/**
 * Install Token Optimizer hooks into Claude Code settings
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateHooksConfig, generateSlashCommands } from '../src/hooks/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function install() {
  const settingsPath = path.join(process.env.HOME, '.claude', 'settings.json');
  const projectSettingsPath = path.join(process.cwd(), '.claude', 'settings.json');

  let settings = { hooks: {} };
  let targetPath = settingsPath;

  try {
    const content = await fs.readFile(projectSettingsPath, 'utf-8');
    settings = JSON.parse(content);
    targetPath = projectSettingsPath;
    console.log('📁 Found project settings:', projectSettingsPath);
  } catch {
    try {
      const content = await fs.readFile(settingsPath, 'utf-8');
      settings = JSON.parse(content);
      console.log('📁 Found global settings:', settingsPath);
    } catch {
      console.log('📁 Creating new settings at:', settingsPath);
      await fs.mkdir(path.dirname(settingsPath), { recursive: true });
    }
  }

  const newHooks = generateHooksConfig();

  for (const [event, hooks] of Object.entries(newHooks.hooks)) {
    if (!settings.hooks[event]) settings.hooks[event] = [];

    for (const hook of hooks) {
      const exists = settings.hooks[event].some(h =>
        h.hooks?.[0]?.command?.includes('token-optimizer')
      );

      if (!exists) {
        settings.hooks[event].push(hook);
        console.log(`✅ Added ${event} hook`);
      } else {
        console.log(`⏭️  ${event} hook already exists`);
      }
    }
  }

  await fs.writeFile(targetPath, JSON.stringify(settings, null, 2));
  console.log('\n✅ Hooks installed to:', targetPath);

  console.log('\n📋 Available slash commands:');
  console.log(JSON.stringify(generateSlashCommands(), null, 2));

  console.log('\n🎯 Usage in chat:');
  console.log('  @optimize your prompt here');
  console.log('  @lean your prompt here');
  console.log('  /optimize on|off|stats');
}

install().catch(console.error);