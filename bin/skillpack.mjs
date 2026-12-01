#!/usr/bin/env node
// claude-daybudget: turn parked skills on/off per project.
//   skillpack.mjs list                 parked skills, [on] for this project
//   skillpack.mjs on <name> [...]      link library skill into ./.claude/skills
//   skillpack.mjs off <name> [...]     remove that link (library copy stays)
//   skillpack.mjs park <name> [...]    move a global skill into the library
//   skillpack.mjs unpark <name> [...]  move it back to ~/.claude/skills (global)
// Links are directory junctions on Windows (no admin needed), symlinks elsewhere.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const HOME = os.homedir();
const GLOBAL = path.join(HOME, '.claude', 'skills');
const LIBRARY = path.join(HOME, '.claude', 'skill-library');
const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const PROJ = path.join(cwd, '.claude', 'skills');
const [cmd, ...names] = process.argv.slice(2);

const die = m => { console.error(m); process.exit(1); };
const exists = p => { try { fs.lstatSync(p); return true; } catch { return false; } };

function gitExclude(rel) {
  let dir = cwd;
  while (true) {
    const ex = path.join(dir, '.git', 'info', 'exclude');
    if (fs.existsSync(path.join(dir, '.git'))) {
      if (!fs.existsSync(path.dirname(ex))) return;
      const relToRepo = path.relative(dir, path.join(cwd, rel)).split(path.sep).join('/');
      const cur = fs.existsSync(ex) ? fs.readFileSync(ex, 'utf8') : '';
      if (!cur.split(/\r?\n/).includes('/' + relToRepo)) fs.appendFileSync(ex, `\n/${relToRepo}`);
      return;
    }
    const up = path.dirname(dir);
    if (up === dir) return;
    dir = up;
  }
}

switch (cmd) {
  case 'list': {
    const on = new Set(exists(PROJ) ? fs.readdirSync(PROJ) : []);
    for (const n of fs.readdirSync(LIBRARY).sort()) if (!n.startsWith('_')) console.log(n + (on.has(n) ? ' [on]' : ''));
    break;
  }
  case 'on': {
    if (!names.length) die('usage: on <name> [...]');
    fs.mkdirSync(PROJ, { recursive: true });
    for (const n of names) {
      const src = path.join(LIBRARY, n), dst = path.join(PROJ, n);
      if (!exists(src)) { console.log(`skip ${n}: not in library`); continue; }
      if (exists(dst)) { console.log(`${n}: already on`); continue; }
      fs.symlinkSync(fs.realpathSync(src), dst, process.platform === 'win32' ? 'junction' : 'dir');
      gitExclude(path.join('.claude', 'skills', n));
      console.log(`${n}: on for ${cwd}`);
    }
    break;
  }
  case 'off': {
    for (const n of names) {
      const dst = path.join(PROJ, n);
      if (!exists(dst)) { console.log(`${n}: not on`); continue; }
      if (!fs.lstatSync(dst).isSymbolicLink()) { console.log(`skip ${n}: real folder, not a link`); continue; }
      fs.unlinkSync(dst);
      console.log(`${n}: off`);
    }
    break;
  }
  case 'park':
  case 'unpark': {
    const [from, to] = cmd === 'park' ? [GLOBAL, LIBRARY] : [LIBRARY, GLOBAL];
    fs.mkdirSync(to, { recursive: true });
    for (const n of names) {
      const s = path.join(from, n), d = path.join(to, n);
      if (!exists(s)) { console.log(`skip ${n}: not found`); continue; }
      if (exists(d)) { console.log(`skip ${n}: already in target`); continue; }
      fs.renameSync(s, d);
      console.log(`${n}: ${cmd}ed`);
    }
    break;
  }
  default:
    die('commands: list | on <names> | off <names> | park <names> | unpark <names>');
}
