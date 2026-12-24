# Groovebox (groovebox.waendom.com)

Mobile web groovebox: an M8-style tracker with SP-404-style sampler workflow. Vanilla ES modules, no build step,
served by GitHub Pages from `main` (repo `waendom/groovebox`).

**Before reading code, open `CODEMAP.md`**: it says which file and which search string holds each feature,
how to test and how to deploy. Search with `grep -n "<string>" <file>` and read only that part. Update
`CODEMAP.md` in the same commit when you add or move files, views or concepts.

Working rules
- Tests: `python3 tests/check.py` runs what the change since `origin/main` can have touched and must pass before a push
  (pages about 2.5 min, sound about 5.5 min; run it in the background with a timeout of 900 s). Not more than that: no
  `--all` "to be sure", no second run of what passed. While working, run only the part you are on: `python3 tests/check.py app`
  (`--list` names them). A new test goes into a part of `check.py`, or nobody runs it. Wait for an event, never for a time.
- Never overwrite the user's saved songs: test pages use `?test`.
- Deploy: push `main`, then check the Pages deployment status (see CODEMAP).
- UI text is English upper case in the pixel font; the user talks German.
