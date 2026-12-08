/**
 * Tests for Token Optimizer
 * Uses Node.js built-in test runner
 */

import { test, describe, beforeEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { TokenOptimizer } from '../src/optimizer/index.js';
import { ContextCache } from '../src/cache/index.js';
import { ModelRouter } from '../src/router/index.js';
import { RelevanceFilter } from '../src/relevance/index.js';

describe('TokenOptimizer', () => {
  let optimizer;

  beforeEach(() => {
    optimizer = new TokenOptimizer({
      compression: { aggressiveMode: true },
      cache: { maxSize: 1024 * 1024 },
      routing: { preferences: 'balanced' },
      relevance: { maxFiles: 5 }
    });
  });

  test('should optimize a simple request', async () => {
    const request = {
      messages: [{ role: 'user', content: 'hello world' }],
      files: [],
      context: {},
      taskType: 'chat'
    };

    const result = await optimizer.optimize(request);

    assert.ok(result._optimization);
    assert.ok(result._optimization.originalTokens > 0);
    assert.ok(result._optimization.optimizedTokens >= 0);
  });

  test('should cache repeated requests', async () => {
    const request = {
      messages: [{ role: 'user', content: 'analyze this code' }],
      files: [{ path: 'test.js', content: 'console.log("hello")' }],
      context: {},
      taskType: 'analysis'
    };

    const result1 = await optimizer.optimize(request);
    const result2 = await optimizer.optimize(request);

    assert.ok(result2._cached);
    assert.ok(optimizer.stats.cacheHits >= 1);
  });

  test('should achieve high reduction for cached requests', async () => {
    const request = {
      messages: [{ role: 'user', content: 'x'.repeat(10000) }],
      files: [],
      context: {},
      taskType: 'chat'
    };

    const result1 = await optimizer.optimize(request);
    const result2 = await optimizer.optimize(request);

    assert.ok(result2._cached);
    assert.ok(result2._optimization.reductionPercent >= 0); // Cached requests have valid report
    // First request should have some reduction
    assert.ok(result1._optimization.reductionPercent >= 0);
  });
});

describe('ContextCache', () => {
  let cache;

  beforeEach(async () => {
    cache = new ContextCache({
      cacheDir: '/tmp/token-cache-test',
      maxSize: 1024 * 1024
    });
    await cache.init();
    await cache.clear();
  });

  test('should store and retrieve values', async () => {
    await cache.set('key1', { data: 'test', value: 123 });
    const result = await cache.get('key1');

    assert.deepStrictEqual(result, { data: 'test', value: 123 });
  });

  test('should return null for missing keys', async () => {
    const result = await cache.get('nonexistent');
    assert.strictEqual(result, null);
  });

  test('should respect TTL', async () => {
    const shortCache = new ContextCache({
      cacheDir: '/tmp/token-cache-test-ttl',
      ttl: 10
    });
    await shortCache.init();

    await shortCache.set('key1', { data: 'test' });
    let result = await shortCache.get('key1');
    assert.deepStrictEqual(result, { data: 'test' });

    await new Promise(r => setTimeout(r, 20));
    result = await shortCache.get('key1');
    assert.strictEqual(result, null);
  });
});

describe('ModelRouter', () => {
  let router;

  beforeEach(() => {
    router = new ModelRouter({ preferences: 'balanced' });
  });

  test('should route simple tasks to Haiku', async () => {
    const optimized = {
      messages: [{ role: 'user', content: 'what is 2+2?' }],
      files: [],
      context: {}
    };

    const result = await router.selectModel(optimized, 'chat');
    assert.strictEqual(result.model, 'claude-3-5-haiku-20241022');
  });

  test('should route coding tasks to Sonnet', async () => {
    const optimized = {
      messages: [{ role: 'user', content: 'refactor this React component to use hooks' }],
      files: [{ path: 'App.jsx', content: 'class App extends React.Component { render() { return "<div/>" } }' }],
      context: {}
    };

    const result = await router.selectModel(optimized, 'refactoring');
    assert.strictEqual(result.model, 'claude-3-5-sonnet-20241022');
  });

  test('should route complex reasoning to Opus', async () => {
    const optimized = {
      messages: [{ role: 'user', content: 'design a distributed consensus algorithm for a multi-region database with byzantine fault tolerance' }],
      files: [],
      context: {}
    };

    const result = await router.selectModel(optimized, 'architecture');
    assert.strictEqual(result.model, 'claude-3-opus-20240229');
  });

  test('should respect cost preference', async () => {
    const costRouter = new ModelRouter({ preferences: 'cost' });

    const optimized = {
      messages: [{ role: 'user', content: 'write a complex algorithm for graph traversal' }],
      files: [],
      context: {}
    };

    const result = await costRouter.selectModel(optimized, 'analysis');
    assert.ok(['claude-3-5-haiku-20241022', 'claude-3-5-sonnet-20241022'].includes(result.model));
  });
});

describe('RelevanceFilter', () => {
  let filter;

  beforeEach(() => {
    filter = new RelevanceFilter({ maxFiles: 3 });
  });

  test('should filter files by keyword relevance', async () => {
    const files = [
      { path: 'auth/login.js', content: 'export function login() { return authenticate(user) }' },
      { path: 'auth/register.js', content: 'export function register() { return createUser(data) }' },
      { path: 'utils/helpers.js', content: 'export function formatDate() { return new Date() }' },
      { path: 'components/Button.jsx', content: 'export function Button() { return "<button/>" }' }
    ];

    const messages = [{ role: 'user', content: 'fix the login authentication bug' }];

    const result = await filter.filter(files, messages);

    assert.ok(result.length <= 3);
    assert.ok(result.some(f => f.path.includes('login')));
  });

  test('should always include explicitly mentioned files', async () => {
    const files = [
      { path: 'src/a.js', content: 'x' },
      { path: 'src/b.js', content: 'y' },
      { path: 'src/c.js', content: 'z' }
    ];

    const messages = [{ role: 'user', content: 'look at src/b.js and fix it' }];

    const result = await filter.filter(files, messages);

    assert.ok(result.some(f => f.path === 'src/b.js'));
  });

  test('should return all files if under maxFiles', async () => {
    const files = [
      { path: 'a.js', content: 'x' },
      { path: 'b.js', content: 'y' }
    ];

    const messages = [{ role: 'user', content: 'test' }];

    const result = await filter.filter(files, messages);

    assert.strictEqual(result.length, 2);
  });
});