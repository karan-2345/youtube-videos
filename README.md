# Visual Curve: vertical science and history Shorts

Each Short is one folder (`<topic>_short/`) with its whole pipeline: facts, script, Kokoro voice, a three.js scene
captured frame by frame, synthesized sound and music, captions, cover and upload notes. Finished videos are in each
folder's `renders/final/`.

- **Start here:** `CLAUDE.md` (the one source of context: preferences, pipeline, lessons, what each Short built).
- **New Short:** start a Claude Code session and send `/new-short` plus a topic (or a hook to use word for word). The
  whole process, from facts to the delivered video and pull request, is written in
  [`.claude/skills/new-short/SKILL.md`](.claude/skills/new-short/SKILL.md); edit that file to change how Shorts get made.
- **Ideas:** `IDEAS.md`.
- **Older Shorts:** archived as git tags `archive/<name>` (`git tag -l 'archive/*'`); drafts on `draft/*` branches.
