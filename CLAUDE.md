# CLAUDE.md - Project Instructions for Claude Code

## Project Overview
Project configured for token-efficient Claude Code sessions.

## Key Rules
Concise output
1. **Read files first** - Never write code without reading relevant files
2. **Write complete solutions** - No partial implementations
3. **Test once** - Run tests after changes, dont assume they pass
4. **No over-engineering** - Simple, direct fixes preferred
5. **Targeted edits** - Use Edit/Write tools, avoid rewriting entire files
6. **Read once** - Dont re-read files unless they changed
7. **Validate before done** - Run tests/lint before declaring complete
, Great question!, no em dashes
9. **User instructions override** - These rules are defaults, your instructions win

## Code Style
- Prefer functional over OOP where practical
- Early returns over nested conditionals
- Explicit error handling
- No unnecessary abstractions

## Testing
- Run existing tests before and after changes
- Add tests for new functionality
- Prefer integration over unit where practical

## Coding Profile
- Focus: Development, debugging, code review
- Read implementation files before suggesting changes
- Prefer minimal diffs
- Run typecheck/lint after edits
