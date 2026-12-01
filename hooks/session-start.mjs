#!/usr/bin/env node
// claude-daybudget: SessionStart hook.
// Injects the project's checkpoint (short state file) and a compact index of
// the parked skill library, so a new session knows the plan without reading
// old chats and without loading every skill description.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const HOME = os.homedir();
const LIBRARY = path.join(HOME, '.claude', 'skill-library');
const MAX_CHECKPOINT_LINES = 60;
const MAX_BLURB = 70;

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();

const out = [];

// 1. Checkpoint
const cp = path.join(cwd, '.claude', 'checkpoint.md');
if (fs.existsSync(cp)) {
  const lines = fs.readFileSync(cp, 'utf8').split(/\r?\n/);
  out.push('## Project checkpoint (.claude/checkpoint.md) — current state; trust it, do not re-derive');
  out.push(lines.slice(0, MAX_CHECKPOINT_LINES).join('\n'));
  if (lines.length > MAX_CHECKPOINT_LINES) out.push('(checkpoint truncated: rewrite it shorter)');
} else {
  out.push('## No project checkpoint yet. After the first task that changes state, write .claude/checkpoint.md with the `checkpoint` skill.');
}

// 2. Skill library index
function blurb(dir) {
  try {
    const md = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    const m = md.match(/^description:\s*(.*)$/m);
    if (!m) return '';
    let d = m[1].replace(/^["'>|-]\s*/, '').replace(/["']$/, '').trim();
    d = d.split(/(?<=\.)\s/)[0];
    return d.length > MAX_BLURB ? d.slice(0, MAX_BLURB - 1) + '…' : d;
  } catch { return ''; }
}

if (fs.existsSync(LIBRARY)) {
  const projSkills = path.join(cwd, '.claude', 'skills');
  const on = new Set(fs.existsSync(projSkills) ? fs.readdirSync(projSkills) : []);
  const names = fs.readdirSync(LIBRARY, { withFileTypes: true })
    .filter(d => d.isDirectory() || d.isSymbolicLink())
    .map(d => d.name).filter(n => !n.startsWith('_')).sort();
  if (names.length) {
    out.push('');
    out.push(`## Parked skill library (${names.length}, not loaded). If a task needs one: run \`node ~/.claude/daybudget/skillpack.mjs on <name>\` (local, no download, no need to ask), then use it; if the Skill tool does not see it yet, Read ~/.claude/skill-library/<name>/SKILL.md. [on] = already on for this project.`);
    out.push(names.map(n => `${n}${on.has(n) ? ' [on]' : ''}: ${blurb(path.join(LIBRARY, n))}`).join('\n'));
  }
}

process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: out.join('\n') }
}));
