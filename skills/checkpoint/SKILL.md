---
name: checkpoint
description: Save or refresh the project's short state file (.claude/checkpoint.md) so the next session knows the plan without reading old chats. Use at the end of any task that changed files, decisions or next steps, before a long chat is abandoned, or when the user says "checkpoint" or "save state".
---

# Checkpoint

Write `<project>/.claude/checkpoint.md`. **Overwrite** it, never append. Hard limit: 40 lines. It is loaded into every new session by the SessionStart hook, so every line costs tokens forever: keep only what a fresh session needs to continue.

## Format

```markdown
# Checkpoint — <project name> (updated <YYYY-MM-DD>)

## Goal
<1–2 lines: what this project is for right now>

## State
- <what is done / shipped / live, with file paths>
- <what is half-done, and where>

## Decisions (keep until reversed)
- <decision> — <why, few words> (<date>)

## Next
1. <next concrete step>
2. ...

## Pointers
- <key file or doc>: <what it holds>
```

## Rules

- Facts only. Mark anything unverified as "(unverified)".
- No secrets, keys, passwords or personal data.
- Drop finished items that no longer affect future work. Keep decisions the user made until they change them.
- Do not repeat what CLAUDE.md, README or memory files already say; point to them.
- If the project is a git repo and `.claude/checkpoint.md` is not tracked, add `/.claude/checkpoint.md` to `.git/info/exclude` unless the user wants it committed.
- After writing, say one line: "Checkpoint saved."
