# claude-daybudget

Make Claude Code's usage last the whole day. It does three things:

1. **Checkpoint memory.** Each project keeps a short `.claude/checkpoint.md` (40 lines at most) with the goal, the current state, the decisions made and the next steps. A SessionStart hook loads it into every new session, so Claude knows where things stand without you pasting old chats and without it re-reading files to find out.
2. **Parked skills.** Every skill in `~/.claude/skills` puts its description into every session, in every project, whether you use it or not. With 100+ skills that comes to thousands of tokens before you type anything. This tool moves the ones you rarely use into `~/.claude/skill-library`, where they are not loaded. Claude sees a one-line index of them instead, and turns one on for the current project when a task needs it, with a local link. Nothing is downloaded.
3. **Budget rules.** It adds a small block to `~/.claude/CLAUDE.md`: trust the checkpoint, refresh it after a task, read only what the task needs, and start a fresh session when a chat gets long.

No API keys, no background service, no network. Needs Node 18+.

## Install

```bash
git clone https://github.com/kanugirik/claude-daybudget.git
cd claude-daybudget
node install.mjs                                   # hook + checkpoint skill + rules
node install.mjs --park --keep caveman,humanizer   # optional: also park every other global skill
```

`settings.json` and `CLAUDE.md` are backed up to `~/.claude/backups/daybudget-<time>/` before they change. Start a new session to see the effect.

## Use

- Claude refreshes the checkpoint on its own at the end of a task. You can also say "checkpoint".
- Skills are managed from the project folder:

```bash
node ~/.claude/daybudget/skillpack.mjs list           # parked skills, [on] = on here
node ~/.claude/daybudget/skillpack.mjs on ffmpeg      # turn on for this project only
node ~/.claude/daybudget/skillpack.mjs off ffmpeg
node ~/.claude/daybudget/skillpack.mjs unpark ffmpeg  # back to global (every project)
```

On Windows the links are directory junctions, so no admin rights are needed. In a git repo, each link is added to `.git/info/exclude`.

## Uninstall

```bash
node install.mjs --uninstall
```

This removes the hook and the rules and moves every parked skill back to `~/.claude/skills`.

## What it does not do

- It does not cut tokens inside one long chat. Every turn re-sends the whole conversation, so starting fresh sessions with a good checkpoint is what saves the most.
- It does not touch plugins or MCP servers. Turn off the ones you don't use in your Claude app's plugin settings; their skills and tool lists load into every session too.
- It does not install skills from the internet. Claude names the skill and its source, and you decide.

## License

MIT
