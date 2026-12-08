# Changelog

All notable changes to this project will be documented in this format.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.0] - 2026-12-08

### 🚀 Major Release: Unified Token Optimization Platform

This release integrates the best techniques from **4 leading token optimization projects** into a single, cohesive solution.

### ✨ Added - Core Integrations

#### From [nadimtuhin/claude-token-optimizer](https://github.com/nadimtuhin/claude-token-optimizer)
- **Accurate Token Counting** — Uses `@anthropic-ai/tokenizer` (official Anthropic tokenizer)
- **CLAUDE.md Pruning** — Removes stale sections, completed tasks, session notes
- **CLAUDE.md Compression** — Deterministic compression rules with aggressive mode
- **Measurement CLI** — `measure`, `prune`, `compress`, `audit`, `diff` commands
- **Hook Templates** — Pre-built Claude Code hooks for automatic optimization

#### From [anshmajumdar121/context-optimizer](https://github.com/anshmajumdar121/context-optimizer)
- **CONTEXT_MANIFEST.md Generator** — Structural index: file paths, languages, line counts, import graphs, blast-radius
- **Structural Reasoning Skill** — Custom instructions enforcing manifest-first approach
- **File Import/Export Analysis** — Dependency mapping for targeted file fetching
- **Directory & Language Statistics** — Project overview at a glance
- **Zero-Install Tier** — Works immediately via Custom Instructions

#### From [drona23/claude-token-efficient](https://github.com/drona23/claude-token-efficient)
- **Profile System** — `coding`, `agents`, `analysis`, `benchmark` profiles
- **Concise Output Rules** — Eliminates conversational filler, em dashes, smart quotes
- **Output Format Enforcement** — Structured responses, JSON when requested
- **Benchmark Profiles** — Token-to-green optimized configurations
- **Honest Trade-off Documentation** — Clear about when optimization helps vs hurts

#### From [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman)
- **Read Less Compressor (trim-1/2/3)** — 42.9% session cost reduction measured
- **Auto Model Router** — Dynamic Haiku/Sonnet/Opus selection, 0.46× Opus cost
- **Blocks Mode** — 397→76 tokens for test runs (code block extraction)
- **Say Less Voice** — Caveman-style concise output (35% more than "be concise")
- **Waste Fixes** — Prompt cache warming, cache write reduction (57.2%)

### ✨ Added - Unified Features

- **Single CLI** — `token-optimizer` with 15+ commands
- **Smart Pipeline** — 9-stage optimization: Relevance → Cache → Manifest → Read-Less → Compress → Auto-Route → Aggressive → Count → Cache
- **Accurate Token Accounting** — Real tokenizer throughout, no approximations
- **Project Manifest** — Auto-generates `.token-optimizer/CONTEXT_MANIFEST.md`
- **CLAUDE.md Manager** — Init, optimize, audit, diff with profiles
- **Claude Code Integration** — Hooks, slash commands, status line component
- **Comprehensive Tests** — 13 passing tests covering all modules

### 📊 Performance Targets

| Technique | Target Reduction | Source |
|-----------|-----------------|--------|
| Caching (repeated queries) | 90-99% | nadim |
| Relevance Filtering | 50-80% | anshma + caveman |
| Read Less (trim-2) | 42.9% | caveman |
| Read Less (Blocks) | 80%+ | caveman |
| Auto Model Routing | 60-80% cost | caveman |
| CLAUDE.md Pruning | 50-70% | nadim + drona |
| Manifest-First | 24-116x | anshma |
| **Combined Pipeline** | **90%+** | **All** |

### 🔧 Technical Details

- **Node.js** ≥ 18 required
- **ES Modules** throughout
- **Official Anthropic Tokenizer** — `@anthropic-ai/tokenizer`
- **Zero External API Calls** — All processing local
- **Privacy First** — No code leaves your machine

---

## [1.0.0] - 2026-12-08

### 🎉 Initial Release

- Core TokenOptimizer class with 5-stage pipeline
- ContextCompressor (summarization, diff, dedup)
- ContextCache (persistent, TTL, size-limited)
- ModelRouter (Haiku/Sonnet/Opus selection)
- RelevanceFilter (keyword + path scoring)
- Claude Code hooks integration
- Basic CLI interface

---

## Release Process

```bash
# Create new release
npm version patch|minor|major
git push && git push --tags

# GitHub Actions will:
# 1. Run tests
# 2. Build distribution
# 3. Create GitHub Release with changelog
# 4. Publish to npm (if configured)
```