# Groovebox (groovebox.waendom.com)

Mobile web groovebox: an M8-style tracker with SP-404-style sampler workflow. Vanilla ES modules, no build step,
served by GitHub Pages from `main` (repo `waendom/groovebox`).

**Before reading code, open `CODEMAP.md`**: it says which file and which search string holds each feature,
how to test and how to deploy. Search with `grep -n "<string>" <file>` and read only that part. Update
`CODEMAP.md` in the same commit when you add or move files, views or concepts.

Working rules
- Tests: `timeout 700 python3 tests/run.py --json /tmp/r.json > /tmp/r.txt` (all must pass before a push).
- Never overwrite the user's saved songs: test pages use `?test`.
- Deploy: push `main`, then check the Pages deployment status (see CODEMAP).
- UI text is English upper case in the pixel font; the user talks German.
