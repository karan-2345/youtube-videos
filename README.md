# Visual Curve: vertical science and history Shorts

Each Short is one folder (`<topic>_short/`) with its whole pipeline: facts, script, Kokoro voice, a three.js scene
captured frame by frame, synthesized sound and music, captions, cover and upload notes. Finished videos are in each
folder's `renders/final/`.

- **Start here:** `CLAUDE.md` (the one source of context: preferences, pipeline, lessons, what each Short built).
- **New Short:** `python3 kit/new_short.py <topic>_short`, then follow `.claude/skills/new-short/SKILL.md`.
- **Ideas:** `IDEAS.md`.
- **Older Shorts:** archived as git tags `archive/<name>` (`git tag -l 'archive/*'`); drafts on `draft/*` branches.
