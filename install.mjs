#!/usr/bin/env node
// claude-daybudget installer.
//   node install.mjs                         install hook, checkpoint skill, CLAUDE.md rules
//   node install.mjs --park --keep a,b,c     also park every global skill except the kept ones
//   node install.mjs --uninstall             remove hook + rules, unpark everything
// Backs up settings.json and CLAUDE.md to ~/.claude/backups/daybudget-<time>/ first.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLAUDE = path.join(os.homedir(), '.claude');
const DEST = path.join(CLAUDE, 'daybudget');
const SKILLS = path.join(CLAUDE, 'skills');
const LIBRARY = path.join(CLAUDE, 'skill-library');
const SETTINGS = path.join(CLAUDE, 'settings.json');
const CLAUDEMD = path.join(CLAUDE, 'CLAUDE.md');
const START = '<!-- daybudget:start -->', END = '<!-- daybudget:end -->';
const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const fwd = p => p.split(path.sep).join('/');
const HOOK_CMD = `node "${fwd(path.join(DEST, 'session-start.mjs'))}"`;

const RULES = `${START}
## Token budget (claude-daybudget)
- Each project keeps its state in \`.claude/checkpoint.md\` (max 40 lines), injected at session start. Trust it; do not re-read files or old chats to rediscover what it says.
- At the end of any task that changed files, decisions or next steps, refresh it with the \`checkpoint\` skill (overwrite, never append).
- Most skills are parked in \`~/.claude/skill-library\` and listed by name in the session-start index. When a task needs one, turn it on yourself with \`node ~/.claude/daybudget/skillpack.mjs on <name>\` (local, no download, no need to ask). If the Skill tool does not see it yet, Read its SKILL.md from the library.
- A skill that is not installed at all: tell the user its name, source and what it does, and install only after their yes. Never install from an unknown source.
- Read only what the task needs: grep or read line ranges instead of whole large files; do not re-read a file you just edited.
- When a chat gets long (many turns, or after a compact), save a checkpoint and suggest a fresh session.
${END}`;

function backup() {
  const dir = path.join(CLAUDE, 'backups', 'daybudget-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  for (const f of [SETTINGS, CLAUDEMD]) if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dir, path.basename(f)));
  console.log('backup:', dir);
}

function readSettings() { return fs.existsSync(SETTINGS) ? JSON.parse(fs.readFileSync(SETTINGS, 'utf8')) : {}; }
function writeSettings(s) { fs.writeFileSync(SETTINGS, JSON.stringify(s, null, 2) + '\n'); }
const isOurs = h => (h.hooks || []).some(x => (x.command || '').includes('daybudget'));

function setRules(on) {
  let md = fs.existsSync(CLAUDEMD) ? fs.readFileSync(CLAUDEMD, 'utf8') : '';
  const re = new RegExp(`\\n*${START}[\\s\\S]*?${END}\\n*`, 'g');
  md = md.replace(re, '\n').trimEnd();
  if (on) md += '\n\n' + RULES + '\n';
  fs.writeFileSync(CLAUDEMD, md.trimStart() + (on ? '' : '\n'));
}

function move(from, to, name) {
  const s = path.join(from, name), d = path.join(to, name);
  if (fs.existsSync(d)) return false;
  fs.renameSync(s, d);
  return true;
}

backup();

if (flag('--uninstall')) {
  const s = readSettings();
  if (s.hooks?.SessionStart) {
    s.hooks.SessionStart = s.hooks.SessionStart.filter(h => !isOurs(h));
    if (!s.hooks.SessionStart.length) delete s.hooks.SessionStart;
    if (!Object.keys(s.hooks).length) delete s.hooks;
  }
  writeSettings(s);
  setRules(false);
  if (fs.existsSync(LIBRARY)) for (const n of fs.readdirSync(LIBRARY)) move(LIBRARY, SKILLS, n) || console.log('kept in library (name clash):', n);
  console.log('uninstalled (project .claude/skills links and checkpoints left in place)');
  process.exit(0);
}

// files
fs.mkdirSync(DEST, { recursive: true });
fs.copyFileSync(path.join(HERE, 'hooks', 'session-start.mjs'), path.join(DEST, 'session-start.mjs'));
fs.copyFileSync(path.join(HERE, 'bin', 'skillpack.mjs'), path.join(DEST, 'skillpack.mjs'));
fs.mkdirSync(path.join(SKILLS, 'checkpoint'), { recursive: true });
fs.copyFileSync(path.join(HERE, 'skills', 'checkpoint', 'SKILL.md'), path.join(SKILLS, 'checkpoint', 'SKILL.md'));
fs.mkdirSync(LIBRARY, { recursive: true });

// hook
const s = readSettings();
s.hooks ??= {};
s.hooks.SessionStart = (s.hooks.SessionStart || []).filter(h => !isOurs(h));
s.hooks.SessionStart.push({ hooks: [{ type: 'command', command: HOOK_CMD, timeout: 10 }] });
writeSettings(s);

setRules(true);
console.log('installed hook, checkpoint skill, CLAUDE.md rules');

// park
if (flag('--park')) {
  const keep = new Set(['checkpoint', ...(opt('--keep') || '').split(',').map(x => x.trim()).filter(Boolean)]);
  let n = 0;
  for (const name of fs.readdirSync(SKILLS)) {
    if (keep.has(name)) continue;
    if (move(SKILLS, LIBRARY, name)) n++; else console.log('skip (already in library):', name);
  }
  console.log(`parked ${n} skills; kept global: ${[...keep].join(', ')}`);
}
