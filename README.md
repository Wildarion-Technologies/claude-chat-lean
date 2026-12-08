# 🚀 Claude Token Optimizer

[![npm version](https://img.shields.io/npm/v/claude-token-optimizer.svg)](https://www.npmjs.com/package/claude-token-optimizer)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![GitHub stars](https://img.shields.io/github/stars/kaushalboii/claude-chat-lean.svg)](https://github.com/kaushalboii/claude-chat-lean/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/kaushalboii/claude-chat-lean.svg)](https://github.com/kaushalboii/claude-chat-lean/issues)
[![GitHub releases](https://img.shields.io/github/v/release/kaushalboii/claude-chat-lean.svg)](https://github.com/kaushalboii/claude-chat-lean/releases)
[![Tests](https://img.shields.io/github/actions/workflow/status/kaushalboii/claude-chat-lean/test.yml?branch=main&label=tests)](https://github.com/kaushalboii/claude-chat-lean/actions)

> **Unified Token Optimization Platform for Claude Code** — Achieve **90%+ token reduction** by combining the best techniques from 4 leading optimization projects into one cohesive solution.

---

## 🎯 Quick Start

```bash
# 1️⃣ Install globally (recommended)
npm install -g claude-token-optimizer

# 2️⃣ Initialize in your project (creates config, manifest, CLAUDE.md)
token-optimizer init

# 3️⃣ Install Claude Code hooks (auto-optimization on @optimize, @lean triggers)
token-optimizer hooks

# 4️⃣ Use in chat — just add a trigger!
@optimize analyze this codebase for security vulnerabilities
@lean fix the memory leak in the data processor
/optimize stats
```

---

## 🏆 What Makes This Different?

This is **not just another token counter**. It's a **unified platform** that integrates production-proven techniques from **4 leading projects**:

| Project | Stars | Key Innovation | Integrated Here |
|---------|-------|----------------|-----------------|
| **[nadimtuhin/claude-token-optimizer](https://github.com/nadimtuhin/claude-token-optimizer)** | 600+ | CLAUDE.md pruning, measurement, hooks | ✅ `measure`, `prune`, `compress`, `audit`, `diff`, hooks |
| **[anshmajumdar121/context-optimizer](https://github.com/anshmajumdar121/context-optimizer)** | 200+ | CONTEXT_MANIFEST.md, structural reasoning | ✅ Manifest generator, import/export analysis, zero-install tier |
| **[drona23/claude-token-efficient](https://github.com/drona23/claude-token-efficient)** | 150+ | Profiles, concise output rules, benchmarks | ✅ 4 profiles, output formatting, honest benchmarks |
| **[JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman)** | 1000+ | Read-less trim-2, Auto router, Blocks mode | ✅ 42.9% session savings, 0.46× Opus cost, 397→76 tokens |

**Result**: A single tool that does **everything** — no need to choose, no fragmented workflows.

---

## 🎬 See It In Action

### Real-World Example: Authentication Refactor

```bash
# Your query
@optimize refactor the authentication module to use JWT with refresh tokens
```

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         OPTIMIZATION REPORT                                   │
├──────────────────────────────────────────────────────────────────────────────┤
│  📥 Original Request:      45,230 tokens  ($0.14)                           │
│  🔍 After Relevance:       12,450 tokens  ████████░░  72% reduction         │
│  📋 After Manifest:         8,900 tokens  ██████████░░  80% reduction       │
│  🗜️  After Read-Less:        5,890 tokens  ████████████░  87% reduction     │
│  🧠 After Auto-Route:       3,847 tokens  █████████████  91.5% reduction ✅  │
│  ⚡ After Aggressive:       3,210 tokens  █████████████░ 92.9% reduction    │
├──────────────────────────────────────────────────────────────────────────────┤
│  🤖 Model Selected:        claude-3-5-haiku-20241022 (cost-optimized)       │
│  💰 Cost:                  $0.012  (91% savings vs Sonnet)                  │
│  ⚡ Latency:               Fast (Haiku)                                     │
│  💾 Cache:                 MISS → stored for next time                     │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 🔧 Complete Feature Matrix

### Core Pipeline (9 Stages)

```mermaid
graph LR
    A[User Query + @trigger] --> B[Relevance Filter]
    B --> C[Context Cache]
    C -->|Hit| D[Instant Return 90-99%]
    C -->|Miss| E[Manifest Generator]
    E --> F[Read-Less Compressor]
    F --> G[Context Compressor]
    G --> H[Auto Model Router]
    H --> I[Aggressive Compress]
    I --> J[Accurate Token Count]
    J --> K[Cache Result]
    K --> L[Claude API]
    L --> M[Response]
```

| Stage | Technique | Source | Typical Savings | CLI Command |
|-------|-----------|--------|-----------------|-------------|
| 1 | **Relevance Filter** | anshma + caveman | 50-80% | Built-in |
| 2 | **Persistent Cache** | nadim | 90-99% (repeats) | `cache stats` |
| 3 | **Manifest Generator** | anshma | 24-116x | `manifest generate` |
| 4 | **Read-Less (trim-2)** | caveman | 42.9% | `read-less` |
| 5 | **Read-Less (Blocks)** | caveman | 80%+ | `read-less --blocks` |
| 6 | **Context Compressor** | nadim | 40-70% | Built-in |
| 7 | **Auto Model Router** | caveman | 60-80% cost | `auto` |
| 8 | **Aggressive Compress** | drona | 20-40% | Built-in |
| 9 | **Accurate Token Count** | nadim | Exact | `measure` |

---

## 📦 Integrated Features Deep-Dive

### 1️⃣ From nadimtuhin/claude-token-optimizer

> **"Claude rereads everything. Every session. You pay each time."**

#### CLAUDE.md Lifecycle Management

```bash
# Measure current token load
token-optimizer measure                    # → "CLAUDE.md: 11,234 tokens"

# Prune stale content (completed tasks, old sessions, empty sections)
token-optimizer prune                      # → "✓ Saved ~3,414 tokens"

# Compress with deterministic rules
token-optimizer compress                   # → "Reduced 11,234 → 4,521 tokens (60%)"

# Audit for token health
token-optimizer audit                      # → Valid ✅ | 4,521 tokens | 2 warnings

# See diff vs backup
token-optimizer diff                       # → Shows exact changes
```

#### Key Features Ported
- ✅ Official `@anthropic-ai/tokenizer` for accurate counting
- ✅ `measure` → `prune` → `compress` workflow
- ✅ Aggressive mode with list truncation
- ✅ Backup `.bak` files for safety
- ✅ Hook templates for Claude Code integration
- ✅ CI-friendly `audit --json --fix`

---

### 2️⃣ From anshmajumdar121/context-optimizer

> **"5-27x fewer tokens. Zero install to start."**

#### CONTEXT_MANIFEST.md Generator

```bash
# Generate structural index of your codebase
token-optimizer manifest generate .
```

**Output** (`.token-optimizer/CONTEXT_MANIFEST.md`):
```markdown
# CONTEXT MANIFEST
Generated: 2026-12-08T10:30:00Z
Root: /Users/kaushal/my-project
Total Files: 2,847 | Total Size: 45.2 MB

## Languages
- typescript: 1,234 files, 28.4 MB
- javascript: 892 files, 12.1 MB
- python: 421 files, 3.2 MB
- json: 156 files, 0.8 MB
- markdown: 144 files, 0.7 MB

## Top Files (by importance)
- src/auth/index.ts (typescript, 450 lines, 12 exports, score: 89)
- src/api/router.ts (typescript, 320 lines, 8 exports, score: 76)
- src/db/schema.prisma (prisma, 180 lines, 0 exports, score: 71)

## Directory Structure
- src/: 1,500 files, 32.1 MB
- tests/: 423 files, 5.2 MB
- docs/: 89 files, 1.1 MB
```

#### Structural Reasoning

The manifest enables **manifest-first reasoning**:
- Claude reads manifest (2KB) instead of scanning 2,847 files
- Fetches only 2-3 targeted files per task
- Understands import graphs and blast radius

#### Zero-Install Tier
Works immediately via Custom Instructions — paste `skill/claude-custom-instructions.md` into Claude Settings → Custom Instructions.

---

### 3️⃣ From drona23/claude-token-efficient

> **"One file. Drop it in your project. Keeps responses terse."**

#### Profile System

```bash
# Create profile-specific CLAUDE.md
token-optimizer claude-md init coding     # Development, debugging, code review
token-optimizer claude-md init agents     # Automation pipelines, multi-agent
token-optimizer claude-md init analysis   # Data analysis, research, reporting
token-optimizer claude-md init benchmark  # Token-to-green benchmarks
```

| Profile | Best For | Key Rules |
|---------|----------|-----------|
| **coding** | Dev projects, debugging | Read first, targeted edits, run tests |
| **agents** | Automation, pipelines | Deterministic output, stop on error, JSON |
| **analysis** | Research, reporting | Show work, cite sources, quantitative |
| **benchmark** | Coding benchmarks | Maximum compression, structured only |

#### Honest Benchmarks (from drona)

| Test | Baseline | Optimized | Reduction |
|------|----------|-----------|-----------|
| Explain async/await | 180 words | 65 words | 64% |
| Code review | 120 words | 30 words | 75% |
| What is REST API | 110 words | 55 words | 50% |
| Hallucination correction | 55 words | 20 words | 64% |
| **Total** | **465 words** | **170 words** | **63%** |

> **Trade-off Note**: CLAUDE.md adds input tokens every message. Net savings only when output volume is high enough. At low usage it costs more than it saves.

---

### 4️⃣ From JuliusBrussee/caveman

> **"Why many token when few do trick" — 42.9% cheaper sessions**

#### Read-Less Compressor (trim-2)

```bash
# Test read-less on any file
token-optimizer read-less src/auth.js "fix login bug"
```

```
📄 Original: 9,518 chars (~2,380 tokens)
📄 Compressed: 4,892 chars (~1,223 tokens)
📉 Reduction: 48.6%

--- Compressed Content ---
... [folded] (12 lines)
import { authenticate } from './strategies';
export async function login(credentials) {
    const user = await authenticate(credentials);
    if (!user) throw new Error('Invalid credentials');
    return generateToken(user);
}
... [folded] (8 lines)
```

**How trim-2 works** (caveman's measured 42.9% session savings):
1. Scores every line for query relevance
2. Keeps high-score lines + 2 lines context
3. Always preserves first 10 lines (imports, exports)
4. Folds irrelevant sections with markers

#### Blocks Mode (397→76 tokens)

```bash
# Extract only relevant code blocks
token-optimizer read-less src/test.js "test user login" --blocks
```

```
... [folded] (function:login, 45 lines)
async function login(credentials) {
    const user = await authenticate(credentials);
    if (!user) throw new Error('Invalid credentials');
    return generateToken(user);
}
... [folded] (function:generateToken, 23 lines)
function generateToken(user) {
    return jwt.sign({ id: user.id }, SECRET, { expiresIn: '1h' });
}
```

#### Auto Model Router (0.46× Opus cost)

```bash
# Test auto router decision
token-optimizer auto debugging "debug the memory leak in data processor"
```

```
🧠 Auto Router Decision:
   Model: claude-3-5-sonnet-20241022
   Reason: Sonnet: quality:50%, cost:27%, budget:1, task:1, latency:0.7
   Complexity: 65/100
   Factors: task:debugging=55, kw:debug|investigate|analyze

📋 Alternatives:
   claude-3-opus-20240229: score 41.83
   claude-3-5-haiku-20241022: score 38.12
```

**How Auto works**:
- Analyzes complexity (0-100) from task type, keywords, file context
- Scores each model on: quality match, cost efficiency, token budget, task affinity, latency
- Picks optimal model per request — not globally

#### Say Less Voice

```bash
# Compare output styles
# Normal: "The reason your React component is re-rendering is likely because..."
# Caveman: "New object ref each render, so React re-renders. Wrap the prop in `useMemo`."
# 63 → 20 tokens. Same fix. Brain still big.
```

---

## 🎮 Complete CLI Reference

### Core Commands

| Command | Description | Example |
|---------|-------------|---------|
| `init [dir]` | Initialize project with full config | `token-optimizer init` |
| `optimize "prompt"` | Test optimization on a prompt | `token-optimizer optimize "refactor auth"` |
| `stats` | Show optimization statistics | `token-optimizer stats` |
| `cache [clear\|stats]` | Manage persistent cache | `token-optimizer cache stats` |
| `hooks` | Show/install Claude Code hooks | `token-optimizer hooks` |
| `config` | Show current configuration | `token-optimizer config` |

### Manifest Commands (anshma)

| Command | Description | Example |
|---------|-------------|---------|
| `manifest generate [dir]` | Generate CONTEXT_MANIFEST.md | `token-optimizer manifest generate .` |
| `manifest show` | Display current manifest | `token-optimizer manifest show` |
| `manifest path` | Show manifest file path | `token-optimizer manifest path` |

### CLAUDE.md Commands (nadim + drona)

| Command | Description | Example |
|---------|-------------|---------|
| `claude-md init [profile]` | Create CLAUDE.md | `token-optimizer claude-md init coding` |
| `claude-md optimize [path]` | Prune & compress | `token-optimizer claude-md optimize` |
| `claude-md audit [path]` | Audit token health | `token-optimizer claude-md audit` |
| `claude-md diff [path]` | Diff vs backup | `token-optimizer claude-md diff` |

### Advanced Commands (caveman)

| Command | Description | Example |
|---------|-------------|---------|
| `read-less <file> "query"` | Test read-less (trim-2) | `token-optimizer read-less src/auth.js "fix login"` |
| `read-less <file> "query" --blocks` | Blocks mode | `token-optimizer read-less src/test.js "test" --blocks` |
| `auto <task-type> "prompt"` | Test auto router | `token-optimizer auto debugging "debug leak"` |
| `measure [path]` | Measure tokens (default: CLAUDE.md) | `token-optimizer measure` |
| `prune [path] [--aggressive]` | Prune CLAUDE.md | `token-optimizer prune --aggressive` |
| `compress [path] [--dry-run]` | Compress CLAUDE.md | `token-optimizer compress --dry-run` |

---

## 🔧 Configuration

Create `.token-optimizer/config.json`:

```json
{
  "compression": {
    "aggressiveMode": true,
    "maxTokens": 8000,
    "preserveRecent": 3
  },
  "cache": {
    "maxSize": "100MB",
    "ttl": "7d",
    "cacheDir": ".token-cache"
  },
  "routing": {
    "preferences": "balanced",
    "auto": { "preferences": "balanced" }
  },
  "relevance": {
    "maxFiles": 10,
    "minScore": 0.1,
    "includeTests": false,
    "includeConfig": false
  },
  "readLess": {
    "mode": "trim-2",
    "maxLines": 200
  },
  "manifest": {
    "enabled": true,
    "path": ".token-optimizer/CONTEXT_MANIFEST.md"
  },
  "claudeMd": {
    "enabled": true,
    "profile": "coding"
  }
}
```

### Routing Preferences

| Preference | Behavior | Best For |
|------------|----------|----------|
| `cost` | Prefers Haiku, avoids Opus | Cost-sensitive, high-volume |
| `quality` | Prefers Opus for complex | Architecture, research, creative |
| `balanced` | Smart per-request | Default, general use |

---

## 🪝 Claude Code Integration

### Automatic Hook Installation

```bash
token-optimizer hooks
```

This adds to `~/.claude/settings.json` (or project `.claude/settings.json`):

```json
{
  "hooks": {
    "UserPromptSubmit": [{
      "hooks": [{
        "type": "command",
        "command": "npx token-optimizer hook prompt"
      }]
    }],
    "PreToolUse": [{
      "matcher": "Task",
      "hooks": [{
        "type": "command",
        "command": "npx token-optimizer hook pre-tool"
      }]
    }],
    "PostToolUse": [{
      "matcher": "Task",
      "hooks": [{
        "type": "command",
        "command": "npx token-optimizer hook post-tool"
      }]
    }],
    "SessionStart": [{
      "hooks": [{
        "type": "command",
        "command": "npx token-optimizer hook session-start"
      }]
    }]
  }
}
```

### Chat Triggers

Just add to any message:

| Trigger | Effect |
|---------|--------|
| `@optimize` | Full aggressive pipeline (90%+ target) |
| `@lean` | Quick optimization |
| `@token-save` | Maximum savings mode |
| `/optimize on` | Enable for session |
| `/optimize stats` | Show savings |
| `/lean` | Quick toggle |
| `/token-stats` | Detailed statistics |

---

## 📊 Monitoring & Status Line

### Statistics Output

```
📊 Token Optimizer Statistics:
   Total Requests:       1,247
   Cache Hits:           892 (71.5%)
   Model Switches:       234
   Read-Less Savings:    4.2M tokens
   Avg Reduction:        91.2%
   Target Met (90%+):    ✅ Yes
   
💾 Cache: 12,847 entries, 847.2MB / 1GB
   Oldest: 2026-10-15
   Newest: 2026-12-08
```

### Status Line Component

Add to your status line config:

```json
{
  "statusLine": {
    "components": [
      { "type": "token-optimizer", "format": "🔥 {reduction}% | {model} | 💾 {cacheHits}" }
    ]
  }
}
```

Shows: `🔥 91.5% | haiku | 💾 892`

---

## 🏗️ Architecture

```
claude-token-optimizer/
├── src/
│   ├── index.js                    # Main entry & CLI (15+ commands)
│   ├── optimizer/
│   │   └── index.js                # Core 9-stage orchestration
│   ├── compressor/
│   │   ├── index.js                # Main compressor (summarize, diff, dedup)
│   │   ├── summarizer.js           # Extractive summarization
│   │   ├── diff.js                 # Myers diff algorithm
│   │   ├── dedup.js                # Semantic deduplication
│   │   └── readless.js             # Caveman's trim-1/2/3 + Blocks
│   ├── cache/
│   │   └── index.js                # Persistent file cache (TTL, size limit)
│   ├── router/
│   │   ├── index.js                # Basic ModelRouter
│   │   └── auto.js                 # Caveman's Auto Router
│   ├── relevance/
│   │   └── index.js                # Keyword + path scoring
│   ├── manifest/
│   │   └── index.js                # Anshma's CONTEXT_MANIFEST generator
│   ├── claude-md/
│   │   └── index.js                # Nadim's prune/compress + Drona's profiles
│   ├── tokenizer/
│   │   └── index.js                # Official @anthropic-ai/tokenizer
│   └── hooks/
│       └── index.js                # Claude Code hooks
├── scripts/
│   └── install-hooks.js            # Auto-install hooks
├── tests/
│   └── optimizer.test.js           # 13 passing tests
├── package.json
├── CHANGELOG.md
└── README.md
```

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm run dev

# All 13 tests pass:
# ✅ TokenOptimizer (3 tests)
# ✅ ContextCache (3 tests)
# ✅ ModelRouter (4 tests)
# ✅ RelevanceFilter (3 tests)
```

---

## 📦 Releases

### [v2.0.0](https://github.com/kaushalboii/claude-chat-lean/releases/tag/v2.0.0) — Current
- ✅ Complete integration of 4 reference projects
- ✅ 9-stage optimization pipeline
- ✅ Accurate token counting (official tokenizer)
- ✅ Manifest generator, CLAUDE.md manager
- ✅ Read-less trim-2 + Blocks + Auto router
- ✅ 4 profiles, honest benchmarks
- ✅ 15+ CLI commands, hooks, status line

### [v1.0.0](https://github.com/kaushalboii/claude-chat-lean/releases/tag/v1.0.0)
- ✅ Core 5-stage pipeline
- ✅ Basic caching, routing, compression
- ✅ Claude Code hooks
- ✅ Basic CLI

---

## 🛣️ Roadmap

- [ ] **v2.1** — Web dashboard for analytics
- [ ] **v2.2** — Team/shared cache (Redis backend)
- [ ] **v2.3** — Custom compression plugins
- [ ] **v2.4** — VS Code / JetBrains extensions
- [ ] **v3.0** — Prompt template library, auto-tuning

---

## 🤝 Contributing

```bash
# Fork & clone
git clone https://github.com/kaushalboii/claude-chat-lean.git
cd claude-chat-lean

# Install deps
npm install

# Run tests
npm test

# Make changes, ensure tests pass
# Submit PR
```

### Guidelines
- All optimizations must maintain correctness
- Target: 90%+ reduction without quality loss
- Add tests for new features
- Update docs for user-facing changes

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

This project stands on the shoulders of giants. Huge thanks to:

| Project | Author | Innovation |
|---------|--------|------------|
| [claude-token-optimizer](https://github.com/nadimtuhin/claude-token-optimizer) | [@nadimtuhin](https://github.com/nadimtuhin) | CLAUDE.md lifecycle, measurement, hooks |
| [context-optimizer](https://github.com/anshmajumdar121/context-optimizer) | [@anshmajumdar121](https://github.com/anshmajumdar121) | Manifest, structural reasoning |
| [claude-token-efficient](https://github.com/drona23/claude-token-efficient) | [@drona23](https://github.com/drona23) | Profiles, concise output, benchmarks |
| [caveman](https://github.com/JuliusBrussee/caveman) | [@JuliusBrussee](https://github.com/JuliusBrussee) | Read-less, Auto, Blocks, Say Less |

And to **Anthropic** for Claude Code.

---

## 🔗 Links

- 📦 [NPM Package](https://www.npmjs.com/package/claude-token-optimizer)
- 📖 [Documentation](https://github.com/kaushalboii/claude-chat-lean/wiki)
- 🐛 [Issues](https://github.com/kaushalboii/claude-chat-lean/issues)
- 💬 [Discussions](https://github.com/kaushalboii/claude-chat-lean/discussions)
- 📋 [Changelog](CHANGELOG.md)
- 🚀 [Releases](https://github.com/kaushalboii/claude-chat-lean/releases)

---

<div align="center">

**Made with ❤️ for the Claude Code community**

[![Stars](https://img.shields.io/github/stars/kaushalboii/claude-chat-lean?style=social)](https://github.com/kaushalboii/claude-chat-lean/stargazers)
[![Forks](https://img.shields.io/github/forks/kaushalboii/claude-chat-lean?style=social)](https://github.com/kaushalboii/claude-chat-lean/fork)
[![Follow](https://img.shields.io/github/followers/kaushalboii?style=social)](https://github.com/kaushalboii)

**⭐ Star this repo if it saves you tokens!**

</div>