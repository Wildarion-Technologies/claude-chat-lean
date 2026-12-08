# Claude Token Optimizer

**90%+ token reduction for Claude Code** via a 9-stage optimization pipeline. CLI tool, browser extension, and developer platform.

## What It Does

Reduces token usage in Claude Code conversations by applying multiple optimization techniques in sequence:

1. **Relevance Filtering** - Semantic scoring to keep only relevant context (15-25%)
2. **Prompt Caching** - Anthropic prompt cache integration (30-50%)
3. **Context Manifest** - Auto-generated project summary (20-35%)
4. **Read-less Compression** - trim-1/2/3 + Blocks mode (42.9%)
5. **Smart Compression** - Multi-algorithm text compression (10-20%)
6. **Auto Model Router** - Routes to optimal model by complexity (54% cost)
7. **Aggressive Mode** - Extreme optimization for large contexts (60-80%)
8. **Token Counting** - Official Anthropic tokenizer (accurate)
9. **Persistent Cache** - TTL-based file cache (repeat savings)

## Install

```bash
# NPM (recommended)
npm install -g claude-token-optimizer

# Or use directly
npx claude-token-optimizer --help

# From source
git clone https://github.com/Wildarion-Technologies/claude-chat-lean.git
cd claude-chat-lean
npm install
npm link
```

## Quick Start

```bash
# Initialize project with hooks & config
cto init

# Generate CONTEXT_MANIFEST.md (project summary for Claude)
cto manifest

# Create optimized CLAUDE.md profile
cto claude-md --profile coding

# Compress text with read-less compression
cto read-less "your text here" --level trim-2

# Auto-route to optimal model
cto auto "complex task description" --analyze

# Count tokens accurately
cto measure "text to count"

# View optimization stats
cto stats
```

## Commands

| Command | Description |
|---------|-------------|
| `cto init` | Initialize project with hooks & config |
| `cto manifest` | Generate CONTEXT_MANIFEST.md |
| `cto claude-md` | Create/optimize CLAUDE.md profiles (coding, agents, analysis, benchmark) |
| `cto read-less` | Apply read-less compression (trim-1/2/3, blocks) |
| `cto auto` | Auto-route to optimal model (haiku/sonnet/opus) |
| `cto measure` | Count tokens using official Anthropic tokenizer |
| `cto prune` | Prune context to token budget |
| `cto compress` | Multi-algorithm compression |
| `cto audit` | Audit CLAUDE.md for bloat |
| `cto diff` | Compare CLAUDE.md versions |
| `cto stats` | Show optimization statistics |
| `cto cache` | Manage persistent cache |
| `cto hooks` | Install/manage Claude Code hooks |
| `cto config` | View/update configuration |
| `cto optimize` | Full pipeline optimization |

Run `cto <command> --help` for options.

## Browser Extension

1. Open Chrome → `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** → select `extension/` folder
4. Visit `claude.ai` → token counter & optimize button appear

Trigger words: `@optimize`, `@lean`, `@compress`, `@tokens`, `@save`

## Configuration

Config file: `~/.config/claude-token-optimizer/config.yaml`

```yaml
optimization:
  defaultLevel: "trim-2"          # trim-1 | trim-2 | trim-3 | blocks
  aggressiveThreshold: 50000      # tokens before aggressive mode
  cacheTTL: 86400000              # 24 hours
  maxCacheSize: 100               # max cached entries

router:
  defaultModel: "auto"            # auto | haiku | sonnet | opus
  complexityThresholds:
    simple: 1000                  # → haiku
    medium: 10000                 # → sonnet
    complex: 50000                # → opus
  costOptimization: true

profiles:
  coding:
    maxTokens: 8000
    sections: ["guidelines", "patterns", "tools", "testing"]
  agents:
    maxTokens: 12000
    sections: ["architecture", "communication", "delegation", "memory"]
  analysis:
    maxTokens: 15000
    sections: ["methodology", "frameworks", "output-formats"]
  benchmark:
    maxTokens: 5000
    sections: ["metrics", "baselines", "comparison"]

hooks:
  userPromptSubmit: true
  preToolUse: true
  postToolUse: true
  sessionStart: true
```

## Claude Code Hooks Integration

Add to `~/.claude/settings.json`:

```json
{
  "hooks": {
    "UserPromptSubmit": [{
      "matcher": ".*",
      "hooks": [{ "type": "command", "command": "cto hooks pre-prompt" }]
    }],
    "PreToolUse": [{
      "matcher": ".*",
      "hooks": [{ "type": "command", "command": "cto hooks pre-tool" }]
    }],
    "SessionStart": [{
      "hooks": [{ "type": "command", "command": "cto hooks session-start" }]
    }]
  }
}
```

## Project Structure

```
claude-token-optimizer/
├── src/
│   ├── index.js                 # CLI entry (15+ commands)
│   ├── optimizer/index.js       # 9-stage TokenOptimizer pipeline
│   ├── compressor/readless.js   # ReadLessCompressor (trim/blocks)
│   ├── router/auto.js           # AutoRouter with complexity analysis
│   ├── manifest/index.js        # CONTEXT_MANIFEST.md generator
│   ├── claude-md/index.js       # Profile management (4 profiles)
│   ├── tokenizer/index.js       # Official Anthropic tokenizer
│   └── hooks/index.js           # Claude Code hooks integration
├── extension/                   # Browser extension (MV3)
│   ├── manifest.json
│   ├── background/service-worker.js
│   ├── content/content-script.js
│   └── popup/
├── tests/optimizer.test.js      # 13 tests
├── .github/workflows/test.yml   # CI/CD
├── package.json
├── build.js
├── LICENSE
├── CHANGELOG.md
└── CLAUDE.md                    # Project instructions
```

## Development

```bash
npm install        # Install dependencies
npm test           # Run tests (13 passing)
npm run build      # Build & verify
npm run dev        # Watch mode
npm link           # Local development
```

## Tech Stack

- **Runtime**: Node.js 18+, ES Modules
- **Tokenizer**: @anthropic-ai/tokenizer (WASM)
- **CLI**: Native Node.js (no framework deps)
- **Config**: js-yaml
- **Testing**: Node.js test runner
- **Extension**: Manifest V3, Vanilla JS

## License

MIT - see [LICENSE](LICENSE)

## Acknowledgments

Integrates techniques from:
- [nadimtuhin/claude-token-optimizer](https://github.com/nadimtuhin/claude-token-optimizer) - Prompt caching & relevance filtering
- [anshma/cc-token-optimizer](https://github.com/anshma/cc-token-optimizer) - CONTEXT_MANIFEST.md generation
- [drona/claude-code-optimizer](https://github.com/drona/claude-code-optimizer) - CLAUDE.md profile system
- [caveman-coder/claude-code-token-optimizer](https://github.com/caveman-coder/claude-code-token-optimizer) - Read-less compression, auto-router, blocks mode