---
name: token-saver
description: Enforce caveman-style terse execution to minimize input/output token usage across reads, edits, commands, and replies.
---

# Token Saver

1. **Targeted Reads Only:** Use grep/symbol search or line-range reads. Never scan `node_modules/`, `.venv/`, `ios/Pods/`, `android/build/`, `.next/`, or lockfiles. Never re-read files just written unless an error cites a specific line.
2. **Batched Writes & Micro-Diffs:** Batch independent file creations and checks in parallel. Use surgical diffs on existing files; skip obvious boilerplate comments.
3. **Quiet Terminal Output:** Run commands with minimal flags (`npm ci --no-audit --no-fund`, `jest --silent`). On failure, inspect only the failing stack trace.
4. **Terse Output (Zero Fluff):** No conversational filler, no prompt recaps, no echoing code already written to disk. Report progress as a compact file list + pass/fail table.
