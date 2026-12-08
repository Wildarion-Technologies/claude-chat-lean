/**
 * Persistent Context Cache - stores optimized contexts for reuse
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class ContextCache {
  constructor(options = {}) {
    this.cacheDir = options.cacheDir || path.join(process.cwd(), '.token-cache');
    this.maxSize = options.maxSize || 100 * 1024 * 1024;
    this.ttl = options.ttl || 7 * 24 * 60 * 60 * 1000;
    this.index = new Map();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;

    try {
      await fs.mkdir(this.cacheDir, { recursive: true });
      await this.loadIndex();
      this.initialized = true;
    } catch (e) {
      console.warn('Cache init failed:', e.message);
    }
  }

  async loadIndex() {
    const indexPath = path.join(this.cacheDir, 'index.json');
    try {
      const data = await fs.readFile(indexPath, 'utf-8');
      const parsed = JSON.parse(data);
      this.index = new Map(Object.entries(parsed));
    } catch {
      this.index = new Map();
    }
  }

  async saveIndex() {
    const indexPath = path.join(this.cacheDir, 'index.json');
    const obj = Object.fromEntries(this.index);
    await fs.writeFile(indexPath, JSON.stringify(obj, null, 2));
  }

  async get(key) {
    await this.init();

    const entry = this.index.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.ttl) {
      await this.delete(key);
      return null;
    }

    try {
      const filePath = path.join(this.cacheDir, entry.file);
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data);
    } catch {
      await this.delete(key);
      return null;
    }
  }

  async set(key, value) {
    await this.init();

    await this.enforceSizeLimit();

    const file = `${key.replace(/[^a-zA-Z0-9]/g, '_')}.json`;
    const filePath = path.join(this.cacheDir, file);

    try {
      await fs.writeFile(filePath, JSON.stringify(value, null, 2));

      this.index.set(key, {
        file,
        timestamp: Date.now(),
        size: JSON.stringify(value).length
      });

      await this.saveIndex();
      return true;
    } catch (e) {
      console.error('Cache set failed:', e.message);
      return false;
    }
  }

  async delete(key) {
    const entry = this.index.get(key);
    if (entry) {
      try {
        await fs.unlink(path.join(this.cacheDir, entry.file));
      } catch {}
      this.index.delete(key);
      await this.saveIndex();
    }
  }

  async enforceSizeLimit() {
    let totalSize = 0;
    for (const entry of this.index.values()) {
      totalSize += entry.size;
    }

    if (totalSize > this.maxSize) {
      const entries = Array.from(this.index.entries())
        .sort((a, b) => a[1].timestamp - b[1].timestamp);

      for (const [key, entry] of entries) {
        if (totalSize <= this.maxSize * 0.8) break;
        await this.delete(key);
        totalSize -= entry.size;
      }
    }
  }

  async clear() {
    for (const key of this.index.keys()) {
      await this.delete(key);
    }
  }

  getStats() {
    let totalSize = 0;
    for (const entry of this.index.values()) {
      totalSize += entry.size;
    }
    return {
      entries: this.index.size,
      totalSize,
      maxSize: this.maxSize
    };
  }
}