# groovebox

A mobile web groovebox: an 8-track tracker in the spirit of the Dirtywave M8, a modular synth,
a drum synth, live pads and SP-404-style effects. Portrait, touch first, all on one LCD-style screen.

Runs entirely in the browser. Nothing is sent to a server: songs and samples stay in the browser
of whoever uses it (localStorage and IndexedDB of this site's origin).

## Open

- Live: GitHub Pages of this repository
- Locally: `python3 -m http.server` in this folder, then open http://localhost:8000
  (ES modules need a web server, `file://` does not work)
- `?demo` loads the demo song, `?test` opens the app without loading or saving projects

## Tests

- In the browser: PROJECT → SELF TEST, or open `tests/index.html`
- Headless (Playwright + Chrome): `python3 tests/run.py`
  (`--update-baseline` stores new reference renders after an intended change of the sound)

## Structure

- `index.html`, `css/`: the device and its screen
- `js/audio/`: engine, synth voices, drum synth, sampler, effects
- `js/sequencer/`: player and clock
- `js/screens/`: the views (song, chain, phrase, instrument, pads, mixer, project, menu)
- `js/state/`: project data, demo song, presets, migration of old saves
- `js/ui/`, `js/input/`: screen grid, controls, keys
- `assets/fonts/`: GNU Unifont subset, see `UNIFONT-NOTICE.txt`
