# CODEMAP – where things live

Read this before searching the code. Find code by the search strings given here (`grep -n`), not by
line numbers: they drift. Keep this file up to date when a file, view or concept is added or moved.

## Run, test, ship

| What | How |
|---|---|
| Tests before a push | `python3 tests/check.py`: the parts whose files differ from `origin/main`, two at a time; it prints what is not ok. `--list` (what, why, how long), names of parts (`tour band`), `--all` (≈5.5 min), `--stress`, `--update-baseline`, `--json FILE`. `parts()` says what each part runs and which files it depends on: `APP` everything the page loads, `SOUND` what a render reaches without a page, node tests exactly their imports (`reached`). What passed is remembered by content (`groovebox-passed.json` in the temp folder). `clock`, `device` and `sequencer` go by a real clock and run alone; a part that only fails beside others is reported as unsteady (Wacklig) |
| One suite step only (browser) | `tests/index.html?auto&only=modsTest,loadTest` (function names in `steps` at the end of `tests/suite.js`; the instrument renders are `instruments`) |
| Browser checks | `tests/run.py`, a function per part (Playwright, headless Chrome), each with a page of its own (`phone`): `app_checks`, `app_more_checks`, `tour_checks`, `clock_checks` (lookahead under load, quick taps), `storage_checks` (update, export, import), `wide_checks` (landscape), `margin_checks` (spacing inside the screen: 14 formats, every page), `pixel_ratio_checks` |
| Offline audio and logic tests | `tests/suite.js` → list `const steps = [...]` (export: `exportTest`, timing: `fxClockTest`) (OfflineAudioContext, stub engine `stubEngine`, helper `runPhrase`, `engineFor`, `renderInst`) |
| Self test on the device (PROJECT > SYSTEM > SELF TEST → `tests/index.html`) | buttons ALLES (offline suite, then device checks, stress test, scheduler), NUR GERÄT, STRESSTEST, MIKROFON; checks in `tests/device.js`: `deviceTests` (audio, worklet, wake lock, vibration, storage, downloads, sleeping voices, timing under load with `playbackStats`, `layoutCheck` in an iframe), `stressTest` (`LEVELS` tracks × chord voices, `stressProject`), `micTest`; capability gaps are `warn` on a phone, `known` under webdriver |
| Simulated drums, WANDER, LANES | `node tests/drums-node.mjs` (≈1 min; also that no kick scratches inside its kit), `node tests/lanes-node.mjs`, `python3 tests/drums.py [--wav DIR]` (`drum_checks` pages, `song_checks` MOVING PARTS as sound) |
| The band (musicians, takes, learning) | `node tests/ensemble-node.mjs` (≈6 s: what the players decide), `node tests/story-node.mjs` (≈6 s: LISTENING DEEP, measured over all bands; also the fingerprints of SIMPLE), `node tests/learn-node.mjs` (≈7 s: importers and estimates), `python3 tests/band.py` (≈25 s: pages, keys, touch, gamepad, take), `python3 tests/bandaudio.py [--wav DIR]` (≈95 s: live = WAV = single tracks, levels, cost, the A/B files) |
| JAM, grains, groups, freeze, 16 tracks, long phrases | `node tests/jam-node.mjs`, `node tests/tracks-node.mjs`, `node tests/phrases-node.mjs` (what plays, without sound), `tests/grain.py`, `tests/mixer.py` (groups, FREEZE against the live sound), `tests/long.py` (banks, CAST, LENGTH: pages, touch, sound) |
| SINGER | `node tests/voxtext-node.mjs` (words, sounds, syllables), `node tests/lyrics-node.mjs` (which syllable a note sings), `node tests/vox-node.mjs [--wav DIR]` (≈27 s: what the voice does, measured), `node tests/voxsound-node.mjs` (≈12 s: how it sounds, measured), `tests/singer.py` (pages, export, live) |
| Reference recordings of SINGER | `python3 tools/voice/recordings.py OUT` (2 to 4 min; says whether everything is as it was), any tool on an earlier state: `bash tools/voice/at.sh REF DIR`; what else is there: `SINGER.md` |
| Tools while working | `tools/dev/`: `shot.py STEPS.py OUT` (screenshots as on a Pixel 9), `one.py MODULE FUNCTION` (one browser check alone), `aside.sh OUT.txt [part …]` (tests on a copy). The band in numbers, without sound: `tools/band/*.mjs` (`h.mjs` plays a song in Node, `ROOT=` another checkout; `clash`, `dens`, `recall`, `sur`, `fuzz`, `cost`), as a picture `dump.mjs` then `roll.py`, as sound `wav.py` |
| INST: fronts, envelopes, listening | `tests/front.py`: every sound in every view (nothing drawn over something else), every control by keys and finger, PLAY held |
| PROJECT and its pages | `tests/project.py`; in tests `app.pick('ROW', 'value')` puts the cursor on a row of a settings page, `app.press()` is EDIT |
| Local server for ad-hoc scripts | `from run import serve` (sys.path tests/) → `httpd, base = serve()`; open `{base}/index.html?demo&test#song` |
| App handle in the page | `window.groovebox` = `app` (`app.go(id)`, `app.goView(id)`, `app.screenInput(ev)`, `app.dirty()`, `app.heldKeys()`, `app.player`, `app.engine`, `app.project`, `app.ui`) |
| Deploy | `git -c push.negotiate=true push origin main`, then poll `gh api repos/waendom/groovebox/deployments` (+`/{id}/statuses`) until `success` |
| Tests never touch user saves | always open with `?test` (or `?demo&test`) |

## Data (one project object, `app.project`)

- Shape: `emptyProject()` in `js/state/demo.js`. Step `{ n, v, i, fx:[{c,a}|null ×3], tk? }`, chain row `{ p, t }`,
  `song[64][8 or 16]` chain ids, `phrases{id: 1 to 128 steps}` (the array's length is the phrase's length), `chains{id:16 rows}`, `instruments{id}`, `fx[ch].slots[2..4]` (0, 1 = A, B: the player's; 2, 3 = C, D: only while a macro moves them, `OWN` in fxdefs.js),
  `tracks[8 or 16]` (with `group`), `groups[4]` (only once used), `frozen{track}` (only while something is frozen),
  `turing[tracks]` (`defaultTuring` in `js/state/turing.js`), `key`, `rec`, `master`, `morphs[track][0..3]` (macros, only once used),
  `motion` (knob moves recorded before 22.12.2026; new ones are points in `step.locks`).
- The band: `band` (only once used; `js/state/band.js`: players, links, chords, form, conductor, `sanitizeBand`), Turing machines
  per instrument: `machines[inst]` (`defaultMachine`, `sanitizeMachines` in `js/state/turing.js`; rhythm fields in `js/state/rhythm.js`).
- Effect channels `p.fx[c]`: 0–7 tracks 1–8, 8 MASTER, 9 INPUT, 10–13 groups A–D (`GROUP_CH`), 14–21 tracks 9–16
  (`BANK_CH`). Never add numbers by hand: `chOf(track)`, `trackOf(channel)` in `js/state/fxdefs.js`.
- 16 tracks: `js/state/tracks.js` (`setTracks`, `swapTracks` moves everything a track owns, `bankFrom`, `bankTracks`: what the pages show).
  The player and the engine always have room for 16 (`TRACKS`, `PREVIEW_TRACK` = `LIVE` = 16: mini piano and pads).
- Lengths: `js/state/phrases.js` (`stepsOf`, `pagesOf`, `runsOn`, `chainBars`, `chainAt(p, chain, bar)`, `rowBars`, `setSteps`). A chain
  row lasts as many bars as its phrase has pages; `pos.crow` counts bars, `at.crow` is the chain row, `at.page` the page.
- Step ticks (TABLE): `st.tk = { spd, rows[6] }` → `js/screens/table.js` (`ticksOf`, `hasTicks`), played in `Player.playStep`.
- Migration of stored projects: `js/state/migrate.js` (`migrateProject`, `migrateInst`). Add every new field there.
- Storage: `js/state/storage.js` (localStorage autosave + IndexedDB `js/state/idb.js`), files: `js/state/transfer.js`.
- UI state: `initialUi()` in `js/main.js` (cursor per view, `ui.screen`, `ui.menu`, `ui.last`, `ui.perf`, `ui.rec` …).

## Boot and glue: `js/main.js` (largest file, section headers `/* ---------- … ---------- */`)

| Topic | Search string |
|---|---|
| Start project (autosave, else random demo) | `project: last session` |
| Old and new files mixed right after an update: fetch all again and reload | `rescue` in `index.html` |
| First-visit tour (14 speech bubbles, about 2 minutes, PROJECT > LEARN > TOUR, `?tour`; started by itself it asks first: `ASK`, phase `ask`, YES = bubble 1, NO = end; from PROJECT no question) | `js/ui/tour.js`: `TOUR` (per bubble: page, text in short lines (`\n`, at most four lines with a task, five without; `[KEY]` = key picture; `*WORD*` bold (`.tour-b`); `{...}` a block that stands out (`.tour-fact`, the key sentence on the last page); a function of `{ fromProject }` for the last one), `group` (a chapter: one shared place), `look` = what is lit while you read (areas only on their own page: `AREA_PAGE`), `setup` (`s.remember(key, fn)`: what to put back when the tour ends), `act` = your turn: say, result (a quiet check `✓` + `chime`; none where you see and hear it, e.g. PLAY; then NEXT fills up in `FILL_MS` = 10 s, `.tour-fill`, and goes on by itself), `spots` (keys, live, hands), `watch`, codes, allow/done, `page` (your SHIFT + arrow opened it: straight on to the next bubble, no check), `nav` (SHIFT + that arrow, `SHIFT_TO`: a small hand on the map slides from this page's letter to the next, `placeMapHand`, `.tour-maphand`), `play` (PLAY, the very first task), `gesture` 2 (undo: fingers tapped twice anywhere, the whole screen lit, big fingertips `.tour-taps` in its middle, `gxDown`/`gxUp`; or Ctrl+Z), `free` (piano: NEXT open, no fill); `edit` start/keep shares one empty step, put back after; before the instrument page the cursor stands on the first note's I, lit with the name above (`instcell`, `inshead`); `last`: the closing page with the recap, one button LET'S GO); one thread along `tourTrack(p)`; phases `look` → `act` → `done` (or `read` without a task); NEXT (or a tap in the dark or on the bubble, not with two fingers) opens only after your turn, never by itself; SKIP (quiet) always; `frame` (every frame: done?, the right page (`goTo`), the edit step, anything moved → `place` at once and again when drawn); lights (`setLights`: at once to a new page, 110 ms after the cursor, 300 ms between bubbles; when done after a page change: that page and the map); the input gate (`app.setInputGate`: nothing but your turn's input, once, re-armed after 400 ms); `type` (letter by letter, a tap shows all), `pieces` / `keyHtml`, `HANDS` / `handFor` (`.small` for the map); `sizeNow(vw)` (one bubble size for the whole tour: the narrowest of 230/270/300 px that keeps every line whole, the height of the tallest text with its tallest line under it; grid: text on top, the line under it just above the buttons, buttons at the bottom); `chapter` + `layoutNow(vw, vh, members)` (one place per chapter over every light of all its phases, each light once; small lights weigh more; keys and the map clear; `M` = 20 px from the window's edges, near a corner costs a lot, off the middle a little; the last place unless clearly worse; else one place per bubble; the bubble glides: `.is-placed`); `place` (soft rounded holes: SVG mask `#tour-mask`, invisible `.tour-hit` path for taps, blocks, hands, `placeTaps`, `placeMapHand`); styles `.tour` in `css/device.css`. `app.startTour(fromProject)` in main.js: runs on a demo (`useProject`), holds the autosave (`tourHold`), gives song, pages and undo back (from PROJECT); the first visit keeps the demo; seen flag `groovebox.tour` in localStorage. `onInput` asks `inputGate` first |
| Window fit, landscape zoom: the zoom is chosen so that a letter (and so a cell) is a whole number of device pixels, else text drifts off the grid of pictures and touch targets | `function fitWindow`, `zoomFor`, `snapCells`, `fitLetters` |
| `app` object (goView, togglePerf, toggleRec, skipBack, captureNotes, snapshot/undo …) | `const app = {` / method name |
| Live recording of notes | `live recording (piano and pads)` |
| Recording knob moves into curves, the knob in the hand (`touch`), live values for the screen | `curves: knob moves recorded` (`grab`, `curveWrite`, `letGo`, `recordTurned`, `app.liveKnob`, `app.knobMoves`, `app.setKnob`, `app.turnMacro`, `engine.knobHold`) |
| Drawing a curve with a finger | `function drawCurve` → `SCREENS.curves.draw` |
| REC pressed, held (JAM HISTORY), with EDIT (MARK), SHIFT, OPTION | `function recordKey`, `recordUp`, `takeEditBack`, `REC_HOLD`; `app.mark`, `app.openHistory`, `app.renderMoment` |
| Frame loop, blink, redraw | `function frame` ; the screen keeps 21 row elements + an `.overlay` layer and replaces only changed rows: `function paintScreen` (`Grid.lines()`, `Grid.overlayHtml()`; counters `app.redrawnRows`, `app.draws`) |
| PLAY / SHIFT+PLAY / cue / solo / mute | `function playKey` |
| Button events → screens (global keys first) | `function onInput` |
| Deck redraw keeping held keys | `function redrawDeck` |
| Computer keyboard (piano by e.code, R, Q, C/V, Esc), name window typing | `computer keyboard:` |
| Menu and help buttons (top bar) | `menuBtn.addEventListener` |
| Double-tap / pinch zoom guard | `No zoom by double tap` |
| Mini piano (which instrument, audition, step entry) | `function pianoInstrument`, `function pianoDown` (the note sounds first, then step entry, undo copy, autosave) |
| Undo/redo: stacks `undoStack`, `redoStack` (entry `{ redo, base }`; ended only by an edit since the undo: `editedSinceUndo` set by `snapshot()` and the song differing from base, so recorded motion moving values while playing keeps it); `restoreProject` keeps unchanged instruments' objects → `engine.restored(changed)` (no reload, no gap) | `function restoreProject`, `undo({ quiet })`, `redo()`, `redoCount()` |
| Undo/redo gestures: two (undo) / three (redo) fingers, double tap on the screen (touch only, not on pads); Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z | `undo and redo gestures:` → `GESTURE`, `gestureUp` ; keys: `Ctrl+Z undo` |
| SONG→CHAIN and CHAIN→PHRASE only from filled cells | `goView(` (`EMPTY CELL`, `EMPTY ROW`) |
| Export window (PROJECT > TRANSFER, EXPORT WAV MIX or WAV STEMS opens view `export` with `ui.export.as` 1 or 2; the groovebox file is saved right from TRANSFER; LOOPS 1–16, EXPERT: bit depth, sample rate, end) | `js/screens/export.js` (`exporter`, `exportRows`, `exportOptions`, `bitsFor`; state `ui.export` from `exportDefaults`; taps `data-exrow`, `data-exch`) → `app.exportProject` / `app.exportAudio(` in main.js → `js/audio/render.js` (`renderPlan(p, { loops, end })`, `renderAudio(p, { loops, end, stem, only, … })`: always the whole song, `songBlocks` one after another (Player `cue` at each block's last row), `songSteps`, `tracksInSong`, `heardTracks`; end 'seamless' renders one pass more and cuts it out; track levels set from the first sample; result `rendered` = seconds computed, `piece` = planning interval, `pl.lookahead`), `js/state/wav.js` (`encodeWav` 16 bit with TPDF dither / 24 bit / 32 bit float, `decodeWav`), downloads `function saveBlob` (tests: `app.downloads`) |
| Sampler ●REC (microphone into a new sample) | `toggleMicRec(` → `engine.startRecording(` |
| Touch on the screen: zones (`data-*`), encoders, drags | `touch on the screen:` → `screenEl.addEventListener('pointerdown'`, `function turn` |
| Screen off / background → stop, engine.sleep() (phones and tablets only; a computer plays on: `handheld`) | `function goToSleep`, `const handheld` |
| Screen stays on while playing (wake lock) | `function holdScreen` (called from `frame`) |
| Display LCD, VFD, CRT (belongs to the device, `groovebox.skin`; songs had it until 24.12.2026) | `app.skin`, `app.setSkin`, `applySkin` in main.js, colours in `css/tokens.css` |
| Key vibration (Android only, PROJECT > SYSTEM > VIBRATE, stored per device `groovebox.vibrate`) | `VIBRATE_KEY`, `app.setVibrate`, `navigator.vibrate(` |

## Input: `js/input/buttons.js`

`createInput(deckEl, onInput, onGesture, onMods)`: keys `a` (EDIT), `b` (OPT), `select` (SHIFT), `start` (PLAY), arrows,
`rec`, `reh`. Emits events `{type}`: `move`, `edit`, `opt`, `nav`, `a`, `aDouble`, `aUp`, `b`, `del`, `erase`, `clone`,
`play`, `playSong`, `cue`, … Pointer fingers are tracked in a Map (`fingers`), release on window, `remark()` after redraw.
`KEYMAP` = computer keys by `e.code`. `onMods(held, tapped)` on every press and release of SHIFT, EDIT, OPTION (`MODS`;
tapped = released without a combo).

`js/input/gamepad.js` polls the standard Gamepad API in the existing animation frame.
`buttons.js` tracks each source holding a key. The gamepad shares the deck's modifier,
repeat and release logic. Stick directions use EDIT or SHIFT. Device IDs only change legends in `js/ui/deck.js`.
On blur or disconnect, cancel holds without firing taps and wait for neutral.

Cursor shows the held keys (everywhere, not only in the tour): cursor cells have the style code `c` with `i` (`'i c'` in
the views, class `s-c`); main.js `showMods` sets `data-mods` (held SHIFT/EDIT/OPTION) and for 180 ms `data-tap` on
`#screen`; the looks in `css/screen.css` (`.s-c`: SHIFT tiny CSS arrows beside it, EDIT accent colour with a ring, OPTION
dashed frame; with SHIFT the map's letter of this page (`.s-m.s-i`) gets the same tiny arrows). States only, no fades:
quick taps in a row keep the state on (nothing piles up). Position highlights (the cursor `.s-c`, the current track
on the right `'i p'` → `.s-p`, this page's letter on the map `.s-i.s-m`) share one field: 2 px beside and below the
characters, 3 px above (padding 2 px each side and 1 px below, the gradient reaching 1 px past the cell; EDIT fills
the padding box, OPTION's dashed outline is its edge; the px are whole device pixels: `--d1`..`--d3`, `--arrow-top`).
Cells on fractional pixel ratios (Pixel 9: 2.625): main.js `snapCells` sets `--cw`/`--lh` to whole device pixels (and a
row height that puts the letters a whole pixel below the row's top), `alignScreen` moves the screen so its corner sits
just past a whole device pixel, each `.ln` has its own top (`--row`), overlays (grid.js `cellBox`) are placed in
`--cw`/`--lh` units; so every row draws the same. Tested with a real (not emulated) 2.625 ratio: run.py
`pixel_ratio_checks`. The bottom line draws its arrows ← → ↑ ↓ as pixel graphics (panel.js
`putArrows`, `ARROWS`; svg `.gfx.arrow` in screen.css, the text's colour and shadow). The hint line at the bottom (panel.js
`hints`): a key held for `HINT_HOLD_MS` (250 ms, main.js `hintLine` → panel.js `setHintMods`) turns it into what that
key does on the page: "SHIFT+ → CHAIN  ↑ PROJECT ...", from `js/ui/modhints.js` `heldPairs` (the page's own pairs that
use the key, for SHIFT the pages SHIFT + arrows reach, the view's entries in `VIEW`, then `EVERYWHERE`). A page may pass
more pairs than fit: the rest show only while the key is held. The ? menu's key lists stay as they are. A test renders
every page (no key, SHIFT, EDIT, OPTION held), every menu level and manual page and checks nothing overlaps on line 20.

## Views (screens): `js/screens/*`, registry `js/screens/index.js` (`SCREENS`)

Every view: `{ help:{about,keys}, render(app) → Grid, input(app, ev) → bool, pianoNote?, enter?, context? (on leave) }`.
Map (letters, positions, SHIFT+arrow neighbours, hidden views): `js/screens/map.js` (`VIEWS`, `PARENT`, `neighbour`, `mapViews`, `hiddenViews`). T, B: only in PHRASE's
column (`COLUMN`) or while the phrase uses them (`phraseUses` in `js/state/inuse.js`); R left of T, J left of B only on one of the two (`PAIRS`); U above P only without
a note under the cursor, else above N once you are on it, or while used; V, E: only on S, V, E (`UNDER`). Never more than two pages downwards from P. The menu's map (`mapViews(app, cursor)`) shows them all.

| Map | View id | File | Notes |
|---|---|---|---|
| P (above S) | `project` | `project.js` | the current song, 14 rows without scrolling (a `rowsPage`; full: new settings go behind a door); name window (`openName`, `nameType`, `nameRandom`, `nameKeyboard`), names pool `js/state/names.js` |
| (▸ on PROJECT) | `prec` RECORDING, `transfer`, `system`, `learn`, `demos`, `projects` LOAD, `export` | `projectpages.js`, `export.js` | `saveStatus`, `statusLine`: how saving is doing, in the info line of all these pages (`app.unsaved` in main.js); `SHOWN`: the songs LEARN points out; SYSTEM's BUFFER = `js/state/buffer.js` (`SoundBuffer`: AUTO/SHORT/LONG, level by song name on this device; `watchBuffer` in main.js counts dropouts, `Engine.wantBuffer`/`bufferDue`/`fitBuffer`, taken up in `Player.start`; tests `buffer-node.mjs`, `project.py`; on a phone: `songTest` in `tests/device.js`). Sound that is gone while the song plays: `js/audio/soundwatch.js` (`SoundWatch.look`: a clock that stands or runs at half speed, a known fault of Chrome after its output was stopped, is `gone`; with dropouts all the time it is only `busy`: never a new context then, that makes it worse), `strained` or busy → `lighten` in main.js: a singer's chords get 2 notes, then 1 (`Engine.lighten`, `mouths`; `Player.mouthsFor` caps a singer's voices per track, 4 without that), until another song is opened, `healSound` in main.js (new audio context, the song goes on from its row; also on `error` of the context and when the limiter meets values that are no numbers), `Engine.rest` (device given back after 5 minutes without a tap), the constant 1e-8 in `Engine.ensure` (never exact silence, or Chrome puts the device away after 30 s); tests `soundwatch-node.mjs`, `project.py` |
| S | `song` | `tracker.js` (`export const song`) | perform mode inside (`ui.perf`); the cursor reaches every cell (16 tracks: two banks, `bankFrom(ui.track)`; BANK A/B above TRACK LEVEL turns, `data-bank`, `app.otherBank`), SHIFT+→ only from a cell with a chain (`goView`) |
| C | `chain` | `tracker.js` | a phrase that is not 16 steps long says its bars or steps |
| N (above P, on a note) | `step` | `step.js` | NOTE: the notes of a step, their picture (`rollOf`), chords; see Sequencer details |
| U (above N, else above P) | `curves` | `curves.js` | CURVES: a knob over the steps (the cursor's page of a long phrase), RESET; see Sequencer details |
| P | `phrase`, `fxhelp` | `tracker.js` | columns `const COLS` (3-letter commands, step = one hex digit, playhead by its colour; `ui.phrase.row` is the step in the whole phrase, `pageOf` its page: ◂2/4▸ in line 0 turns, `tap`, `app.fitStep` keeps it inside; column 1 marks details of a step: + chord, ~ curve points, < > offset, · gate), step clear on `del`; COMMANDS list `fxhelp` (groups as accordion, scrolls; `openCommands(app, src, step, f, code)` for phrase or table, `listItems`, `targetFx`) |
| (OPT tap in phrase) | `phtools` | `tools.js` | `TOOLS`: LENGTH (1 to 128 steps, EDIT twice doubles; what is cut comes back while the page is open), PAGE (`deletePage`; `emptyPage`, `removePage` in `state/phrases.js`; only with several pages, `toolsOf`; OPT on an empty page opens here, SHIFT+OPT then EDIT on DUPLICATE), euclid, rotate, reverse, humanize, fit to key, to grid, duplicate; acts when EDIT is let go (`tapped`) |
| G (above C, on the map only while on CHAIN: `CHAIN_VIEWS` in `hiddenViews`) | `groove` | `groove.js` | groove tables `p.grooves[0..15].t` (ticks per step, 00 straight and fixed), track choice `p.tracks[t].groove`; helpers `js/state/groove.js` (`groovePos`, `trackGroove`, `defaultGrooves`); timing in `playStep` (per-track `t` and `sdT`, no swing) and `grooveLead()` (plans earlier); MIXER SW shows `G<n>` |
| T (below P) | `turing` | `turing.js` | knob left, beside it the notes as a piano roll (`rollSvg`), below LOOP (LEDs) and FLOW in the columns of the settings, LENGTH is the first of those; receiver `trackInst`/`nextReceiver`, mute `tmMuted` |
| R (left of T, only while on T or R: `PAIRS`) | `rhythm`, `rsteps` | `rhythm.js` | RHYTHM: where a machine's notes fall (PHRASE with the other sources to choose: `use(`; EUCLID, CUSTOM, LANES with FORM, SPAN, `hold(`, NEW). A page of the map: OPT does not leave it |
| (LANES on RHYTHM) | `lanes` | `lanes.js` | eight lanes: line 2 pad / source / condition / with / on, `laneSvg`, eight knobs `KNOBS` (the last: WANDER of the pad, FORM of a melody), `editLanes`, `startLanes`, zone `data-lanes`; state and playing: see Rhythm that develops |
| (PLAYER on BAND) | `plr`, `plrknobs`, `plrprof`, `plrkit` | `musician.js` | role, profile, AUTONOMY, FEEL; its five knobs; what the profile is made of; which pad plays which part |
| B (below T) | `band`, `blinks`, `bchords`, `bform`, `bcond` | `band.js` | the musicians: band sets, LISTENING, EVERY PASS, the doors to PLAYER and TAKE; one connection; chords per song row; form per song row; conductor |
| (CAST on BAND) | `bcast` | `cast.js` | every track with its role; EDIT+↑↓ swaps tracks, GIVE ROLES |
| J (left of B, only while on B or J: `PAIRS`) | `jam` | `jam.js` | eight sliders for the whole band, BREAK, SIZE, GLIDE, per song row; meaning: `js/ensemble/jam.js` |
| (TAKE on BAND) | `btake` | `take.js` | the last two whole bars: listen, lock, take one track or all |
| (REC held, on any page) | `hist`, `hopt`, `htracks`, `hev`, `takes` | `history.js` (`contextOf`: what a page opens it with; `aim`, `setKind`, `step`: the chosen piece; `take(`: USE AS; `listen(`), long lists `listpage.js` | what was just played and moved: pictures, options, every event, kept moments. Its parent is the page it was opened from (`PARENT.hist` is set then) |
| (PROJECT > RECORDING) | `perf` | `history.js` | the recorder for whole sessions |
| (EDIT+→ on a sample in SAMPLES) | `smpedit` | `smpedit.js` | sample editor: `openSampleEdit(app, id)`, `processSample(ch, sr, { from, to, fin, fout, norm, rev })` (always saved as a new sample via `samples.add`), listening via `engine.auditionChannels(ch, sr, note, root)` |
| (A on SLICES FREE in the sampler) | `cuts` | `cuts.js` | slice editor; hit detection `js/audio/onsets.js` (`detectHits`, `evenCuts`, `cutsOf(inst, lib)` → `inst.cuts`, `inst.cutsFor`) |
| (INST, view ENVELOPE; OPT tap, line of views) | `inst` (`ui.inst.view` 'env', on SINGER `ui.inst.area` 4) | `envelope.js`, drawn by `contourSvg` in `js/ui/controls.js` | `envelopesOf(app, obj)`: every envelope (amp, ENV modules, FM mod env, MODELS' DECAY and COLOR, drum pad AMP/FILTER/PITCH, MODS envelopes with `more` = AMOUNT) with `line(values)` (corners, those with a `k` are values), defs, values; the whole page: `planOf` (what the cursor stops at), `renderEnvelopes`, `envelopeInput`; at the foot of every page of knobs (row 5, lines 15 to 17) the main one: `renderStrip`, `stripInput`. `ui.env.k` = which envelope, `.col` = which value |
| I | `inst`, `presets`, `samples`, `cables`, `module` | `instrument.js` | types `TYPES` (six; SYNTH = one type with three `ENGINES`, stored as `type` synth / fm / macry; `typeOf`, `familyOf`; the engine comes with the preset, EMPTY has each one bare), param-list types `PARAM_TYPES` (`renderParamInst`), sampler `renderSampler`, presets `openPresets`/`FACTORY`; those of SYNTH and ACOUSTIC on shelves by sound (`shelfCat`, `shelves`, `shelfOf` where the list opens, `renderShelves`, `shelfMove`, data `SYNTH_SHELVES`, `ACOUSTIC_SHELVES` in presets.js: a new preset needs a place there), drums have a second tab (`altTab`; `presetList(cat, tab)`, ←→ or `data-ptab`; VOCAL (`choir` in the data, a solo voice is type `acoustic` with the model VOCAL: `isRecorded`) and VOCODER are only in older songs: the first plays on, the second becomes a SINGER (`fromVocoder` in spoken.js); every sound opens with its first view: `viewsOf`, `viewNow`, `setView`, the line KNOBS PARAMS ENVELOPE at row `VIEW_ROW` = 2.5 (`drawViews`, `data-instview`); a CLASSIC preset plays at its own `note` and loads as its own type); `c.row` is clamped to `rowCount(obj)` in render and input (the row stays when the instrument changes) |
| (I, CLASSIC instrument with knobs) | `inst` (view `ui.inst.view` 'knobs'/'params') | `instrument.js` (`renderKnobs`, `knobInput`, `turnKnob`, `toggleView`) | six knobs per CLASSIC preset: `js/state/macros.js` (`MACRO_SETS` by preset name; kinds bi/uni/val/vib; `setMacro`, `macroValue`, `macroText`, `initMacros` on loading a CLASSIC preset, `checkMacros` in `migrateInst`); state `inst.macros = { set, type, v, v0, base }` |
| (I, a SYNTH's front) | `inst` (view 'knobs' without CLASSIC knobs: `isFront`) | `front.js`, pictures in `js/ui/controls.js` | six controls of MODULAR (by the modules it has), FM (`bright`: a group of levels) and MODELS at the places of the six CLASSIC knobs (`PLACE`): `frontOf(app, obj, curveOn)`; one with `pic` chooses (`data-front="id"`: the next); `renderFront`, `frontInput`, `frontTap` |
| M (above I) | `mods` | `mods.js` | |
| (TABLE ▸ on INST, only for an instrument that has one: `hasTable`) | `table` | `table.js` | off the map since 22.12.2026, songs that use it still play it; the current instrument's table, drum kits included (`tableOf(inst, make)`: 16 rows `{ n, v, fx[3] }`, N signed hex); TABLE TIC = `inst.tic`, edited on the INST top row (`typeRow`, `c.tcol`) |
| S (below I, after skip back) | `skip` | `skipback.js` | blink flag `ui.skipNew` |
| K (right of I) | `macros` | `macros.js` | four macro sliders per track; above them where the track is in its phrase and which phrase comes next (`js/ui/where.js`: `phraseNow`, `phraseLine`, `stepsSvg`; tests `where-node.mjs`); `macro`: the knobs of one, LEARN, see Sequencer details |
| L / D (below I, kit only) | `pads` / `voice` | `drums.js` / `instrument.js` (`export const voice`) | DRUM SYNTH's picture: `drumgraph.js` (`VIEW` knob → picture, for simulated drums `realView` and `realPicture`; `drumPicture`, squares `grabHandle` / `pullHandle`, `idleKnob`; the picture stays the same while a finger is down, main.js stops a finger outside it: `OUTSIDE`) over the hit rendered by `js/audio/drumview.js` (`drumHit`: one offline render at a time with `playDrum`, simulated drums in a worker: `realHit`; `Hit.peaks`, `cycles`, `spectrum`), zone `data-drumgraph` in main.js; eight knobs `drumLayout(model)`, names and texts per model `drumParam(model, key)` in schema.js, the other pad settings on `env` (envelope.js); kit choice `padKitId` / `voiceKitId` (instId first, then `ui.voiceKit`); pad model SAMPLE: `setPadModel`, `setPadSample` (D row 0, `PAD_CELLS`: pad, sample, model, route, LOAD, SAVE) |
| V / E (below S) | `mixer` / `fx`, `fxlist` | `fx.js` | MIXER column SW = swing per track (`t.swing`, null follows the project; `ui.mixer.col`); row = track, then the doors GROUPS and FREEZE, then the master |
| (GROUPS, FREEZE on MIXER) | `groups`, `freeze` | `groups.js` | four buses (`js/state/groups.js`: `setGroup`, `groupByRole`); `app.freeze(tracks, name)`, `app.unfreeze(track)` in main.js, planning and cutting in `js/state/freeze.js` (`planFreeze`, `cutPart`, `applyFreeze`, `unfreeze`) |
| menu + help + manual | — | `menu.js` (`renderMenu`, `COLX` map columns, `GLOBAL` keys, `manualPages`: pages of 16 lines, whole sections per page; contents in two columns), `manual.js` (`MANUAL`; a paragraph starting `# ` is a subheading; `on`: the pages that belong to a chapter, `chapterOf` in menu.js opens MANUAL there) |

Shared helpers: `common.js` (wrap, STEP, new/clone ids; selection, clipboard, paste and move for SONG/CHAIN/PHRASE/TABLE: each view gives a spec `songSpec`/`chainSpec`/`phraseSpec` in tracker.js, `tableSpec` in table.js with fields and kinds; `gridEdit` (SHIFT+OPT green selection, OPT copy, EDIT+OPT cut, OPT+arrows move, SHIFT+EDIT paste) puts a waiting block in `ui.place`, drawn red with its values by `withPlacing` + `markOf`, placed by EDIT; `selLines`, `pasteHint`; the quick-second-EDIT guard `ui.placedAt` in main.js `onInput`), `js/ui/panel.js` (`title` line 0, `who` line 1: track, instrument, effects on, level; `rightPanel` with TRACK LEVEL and the
mini map, letters at `mx(c)`; `.s-m` in screen.css; `info` line 19, `hints` line 20), `js/ui/params.js` (`paramRows`, `editParam`), `js/ui/grid.js` (44×21 cells, origin `ox`/`oy`:
`put`, `zone`, `enc`, `gfx`, `screen`), `js/ui/knob.js`, `js/ui/graphs.js`, `js/ui/deck.js` (controls, piano, wide layout,
`PIANO_CODES`; portrait: D-pad left side and EDIT/PLAY right side halfway between the piano row (`PIANO_X0`) and the emulated display's edges, `frameEdges`), `js/ui/scope.js`.

## Sequencer: `js/sequencer/player.js` (`class Player`)

| Topic | Method / search |
|---|---|
| Start / stop (calls `engine.fxTransport`) | `start(`, `stop(` |
| Look-ahead loop | `schedule(`, `advance(`, `advanceLive(` (perform) |
| One step for all tracks (+ TABLE ticks, Turing, ARP; per-track swing `swingAt`) | `playStep(t0, sd, odd)` |
| Commands of a step: 3-letter codes in 4 groups (`COMMANDS`, `GROUPS`, `COMMAND_ORDER`, old letters `LEGACY`, `VOICE_COMMANDS`, `PHRASE_ONLY` in `js/sequencer/commands.js`) | `trigger(` (sequencer, mixer) and `voiceCommands(` (VOL PIT FIN CUT RES PAN VIB PUP PDN VSL KIL, MA1-4 → `modBank.setAmount`, MR1-4 → `modBank.restart`; pitch offset per track `this.bend` → `voice.setBend(cents, t)`) ; HOP `hopOff`/`hopDone`, per-track step `ev.steps` ; CHD `chordNotes(`, extra voices `engine.voice(track, instId, k)` |
| Instrument tables (every type; kits: RET hits the pad again, N tunes those hits, V = kit level) | `startTable(` (on a note; TIC 00 steps per note), `ticCommand(` (TIC in a step), `runTable(` (ticks of a step, `TICKS` = 6) → `tableTick(`, `nextRow(` (HOP), `tableRow(` (N, V, CHA, DEL, RET, TIC, TPO, FX, voice commands); state `this.tbl[tr]` |
| Live tables (mini piano, live pads) | slot `LIVE` = 8 in the player's arrays; `player.liveNote(instId, n, vel, time, voice, pad)` from `pianoDown` / `app.hitPad(..., live)`, `liveRelease(` from `pianoUp`; playing: `playStep` runs `runTable(LIVE, …)`, stopped: `startLiveClock` (25 ms interval) |
| Turing per step: machines of an instrument, and older ones of a track (receiver, mute, claim) | `machineStep(`, `turingStep(` |
| Arpeggio | `runArp(`, `ARP_SHAPES` |
| Clock worker | `js/sequencer/clock.js` (`startClock`) |

## Audio: `js/audio/*`

| What | File / search |
|---|---|
| Engine: context, graph, tracks, master, limiter, clipper, out gate | `engine.js` `build()`, `insertLimiter()` (`LIMIT_CEILING` -1 dBFS, `LIMIT_LOOKAHEAD` 3 ms; tests line renders up with `LAT`) |
| Unlock (gesture), restart, sleep on screen off | `unlock()`, `restart()`, `sleep()` |
| FX slots per channel, fade on stop; FXO/FXA/FXB and motion on the audio clock (`fx.set(i, v, at)`, `svAt`/`tNow()` in fx.js, `trigger(at)`) | `applySlot(c, i, at)`, `fxCommand(`, `motionValue(`, `fxTransport(` ; effect implementations `fx.js` (`createFx`, kit `k.selfNoise()` gates hiss/crackle), catalogue `js/state/fxdefs.js` |
| Song commands that need nodes (MA slots at 0%, kit filter for CUT/RES) | `refreshCmdUse()` → `engine.cmdUse` (called from `scheduleAutosave` in main.js and on first voice) |
| Voice per track × instrument (k > 0: chord voices of CHD, up to 4) | `voice(track, instId, k)` → `VOICE_OF` map (sampler, kit, macry, fm; else synth) |
| Silent voices sleep (AnalyserNode check, -80 dBFS; never in offline renders), wake on noteOn | `idle.js` (`planSleep`, `wake`) ; used in `voice.js`, `macry.js` |
| Modular synth | `voice.js` (`SynthVoice`), modules schema `js/state/schema.js` `MODULES` |
| Simulated drums (models from `DRUM_REAL` = 9 on) | `js/audio/drum/`: `makes.js` (which drums there are, generated numbers measured on recordings, `makeOf`, `makeInfo`, `makeNames`, `KINDS`), `struck.js` (`Struck`: partials, where and how it is hit, bend), `dense.js` (`Dense`: fourteen bands of energy, the squares of a machine's metal), `room.js`, `kit.js` (`Kit`: 16 places, choke, air, room, drive, `TRIM`), `processor.js` (worklet `gb-drums`), `packet.js` (`numbersOf` pad → numbers), `node.js` (`DrumNode`, owned by `KitVoice.real`), `README.md` (how, sources, how close). Sounds, kits (`REAL_KITS`, `MACHINE_KITS`), `realStart`, `takeMake` (knob DRUM), `isMachine`, `toReal` (old electric pad → drum), `cleaned` (pads from before the kicks were measured again): `js/state/realdrums.js`. When a make is fitted anew its own pitch, ring or bend may move: then pads in songs need the same shift (`MOVED` there, new `VERSION`). A new drum: measured with `tools/drums/` (README there), `makes.js` is written by its `export.py` |
| A drum's sound that moves by itself (WANDER, pad knob `wander`) | `js/state/wander.js` `wandered(`, used in `Engine.drum` |
| Drum kit / electric drum synthesis (models 0 to 7, only in older songs; `js/state/bakedkits.js`: the three old kits the built-in loops are rendered with) | `kitvoice.js` (bus filter from `inst.p.cutoff/reso`, INST row FILTER = row 3, pads from row 4), `drums.js` (`playDrum`, `noiseBuffer`; pad amp envelope ATTACK/HOLD `drumAttack`/`drumHold`, `body(` and `noisy(..., held)`; model SAMPLE `DRUM_SAMPLE` = 8, `pad.sample`, `padSemis`) |
| Sampler / sample library / skip back slot | `sampler.js` (SLICES FREE: `SLICE_FREE`, `sliceCountOf`, region from `cutsOf`), `samples.js` (`SKIP_ID`, `setSkip`) |
| MacrySyn (Plaits-like models) | `macry.js` (`buildModel`, `update`) ; params `MACRY_PARAMS` |
| FM SYNTH (4 ops, key sync, block-aligned note start) | `fmvoice.js` (`makeOps`; op 4 FEEDBACK via cached PeriodicWave `feedbackWave`, `fbBeta`) ; params `FM_PARAMS`, `FM_WIRING`, `FM_RATIOS` |
| ACOUSTIC engine (physical modelling; ACOUSTIC type with twenty instrumental models and VOCAL; retains phase-1 TEST for compatibility) | `pmvoice.js` (`PmVoice`: notes as AudioParams `trig` counter / `vel` / `gate`, pitch in cents from C-4 into `pitch`; PIT/VIB/MODS add into it; CUTOFF/RESO, pan, volume after it; `POOL` 6) → AudioWorklet `pm/processor.js` (`gb-pm`: slot pool + 2 spare, steal fades 5 ms, quiet slots sleep at -110 dB, knobs `m0..m7` and `pedal` k-rate), `pm/models.js` (`MODELS`, model interface alloc/control/start/pitch/release/render/busy; `test`; `pm/instruments.js`: nylon/steel plucked waveguides, piano/marimba/vibraphone modal banks, bowed violin/cello, closed-bore reed clarinet, lip-driven trumpet, jet flute, kalimba and gong. `pm/resonant.js` covers double bass, handpan, harp, saxophone, harmonica, celesta, sitar and duduk), `pm/dsp.js` (`setMode`, `modal`, `noise`, `hzOf`); loaded in `engine.loadWorklet` (`engine.pm`); params `ACOUSTIC_PARAMS`, `ACOUSTIC_KNOBS`, model-specific `acousticParams` in schema.js; `ACOUSTIC_PRESETS` in presets.js (60 factory sounds). |
| Acoustic input and editor | `js/state/acoustic.js` holds sounding ranges, TUNE compensation and preview notes. New presets use NATURAL. Old saves migrate to FREE. `js/main.js` shades unavailable keys. `tracker.js` bounds edits and `pmvoice.js` bounds note starts before bend. `macros.js` builds six direct controls per model. `envelope.js` plots approximate ringing or excitation. MODS adds body and pressure. |
| SPEECH on the sample list | `requestSpeech` in `js/main.js` → `js/audio/speechsample.js` (`speechSample`: a SINGER in mode SPEAK, rendered by `render.js`; `/` = ARPAbet). Test: `singer.py` |
| VOCAL singing (older songs only: not in TYPES since 27.12.2026; a module of its own, `pm/vocal-module.js`, fetched by `Engine.loadVocal` when `isRecorded` finds one, 10 MB) | `js/audio/pm/vocal.js` synthesizes changing cycles from the spectral profiles and pitch/level contours in `vocal-data.js` (derived VocalSet measurements, CC BY 4.0, credits in README). Air pressure, turbulence, pulse variation and vowel transitions run live. `pm/airway.js` solves the periodic fold source, oral tract and nasal side branch. Its first three oral modes shape the harmonic envelope and colour the breath noise. Check vowel contrast with `node tests/diction-node.mjs --full`. Controls in `pm/articulators.js` are shared by the worklet, parameter editor and MODS. Test with `node tests/airway-node.mjs`. DIRECT blends the recorded audio bank in `pm/vocal-grains.js` with the model using phase-aligned pulses. Run `node tests/grains-node.mjs`. CAST selects one of six lead pairs and section orders. EXPR shapes the line. Legato transfers the active singer and interpolator state to the new slot. See `tests/phrasing-node.mjs`. Ensembles stagger breaths and interpolate the mid/side bus at common output rates. In `processor.js`, voice is latched at note start and vowel is live. `pmvoice.js` requests stereo for VOCAL. `VOCAL_MODEL` is appended at 11. `VOICE_REGISTERS` in acoustic.js handles each range. `VOCAL_PRESETS` (25) is the bank older songs and the tests use; the list on the type VOCAL offers three of them. User presets stay in the acoustic storage category. Run `node tests/vocal-node.mjs [--soak]`. |
| SINGER (type `singer`: speaks, raps and sings a text) | Main thread: `js/audio/singer.js` (`SingerVoice`, the interface every voice has; notes and lines become commands), module loaded by `Engine.loadVox` only when a song has a singer. Everything else in `js/vox/`, see "The singer" below. |
| Acoustic tests | `node tests/acoustic-node.mjs [--soak]`, `acousticTest` and `acousticModelsTest` in suite.js, `acousticCost` and opt-in `acousticSoak` in device.js, editor checks in run.py. Check strums, damping and breath in `tests/acoustic-player-node.mjs`. |
| Modulators (env, LFO, trig) | `mods.js` (`ModBank`: `make(` wires a slot, VOLUME: `u.bias` (+ shapes, − ducks) and `volumeChain()` (volume modulators multiply); others add to the param; a slot at 0 % (amt 128) builds no nodes, so the MODS page rebuilds when an amount leaves or reaches 0 %) ; definitions, ranges `MOD_SCALE` in `js/state/mods.js` ; page `js/screens/mods.js` |
| Click-free envelopes | `smooth.js` (`EnvParam`, `LineParam`) |
| Worklets (crusher, tap, skip back ring buffer, master limiter `gb-limit`) | `worklet.js` |
| Listening: PLAY on the pages of a sound (`SOUND_PAGES`, `hearSound` in main.js), for as long as it is held | `engine.js` `preview(`, `audition(`, `auditionSample(`, `hearSinger(` (the text once, never again from the start); `hold(off)` keeps what ends it, `letGo()` (event `playUp` from buttons.js) ends it, a short tap sounds 0.35 s |

## The singer: `js/vox/*` (text to voice)

Version G: three networks learned from people, compiled arithmetic. How they were taught, from whom, licences: `tools/voice/g/README.md`.
What changed since F and how to put F beside it: `SINGER.md`. `node tests/vox-node.mjs` checks what the voice does, `voxsound-node.mjs` how it
sounds, in numbers.

In the order it happens. Nothing here knows the DOM or the project; only `processor.js` runs in the audio thread, and only
`prepare.js` knows that there is a worker. No recording is stored or played: the voice is made period by period.

| Step | File, search for |
| --- | --- |
| Text → words, numbers, dates, abbreviations, noises, stretched letters | `text.js` (`readText`) |
| Word → sounds: own list, noise, list, dictionary, parts of known words, learned guess; never spelled out unless it is an abbreviation | `g2p.js` (`sayWord`, `sayText`), the learned guesser's numbers `g2p-data.js`, dictionary `js/audio/english-words.js`. |
| Sounds and their marks (ARPAbet, `AX` for the weak vowel), IPA for the page SOUNDS | `phones.js` (`PHONES`, `phonesFrom`, `ipaOf`) |
| Sounds → syllables, stress, weak words, tapped T, linking | `syllables.js` (`layOut`) |
| How long each sound lasts; when a spoken sentence says what, and its melody | `lengths.js`, `speech.js` (`speak`) |
| Rap: syllables on the grid | `flow.js` (`flowOf`, `FLOWS`) |
| How the mouth moves: a learned network, its last hidden numbers every 5 ms | `mouth.js` (`Mouth.frames`), weights `mouth-data.js` (sung), `said-data.js` (spoken, only fetched for SPEAK and RHYTHM) |
| How long sung consonants last, share of the closure of a stop | `sung-data.js` (`SUNG`, `SHUT`) |
| Ways from syllable to syllable (`start`, `end`, `join`, `again`), a breath, how a held vowel goes on moving (`stay`) | `pieces.js` (`piecesOf`, `breathOf`, `stayOf`) |
| The six voices: which singer, colour on top (`db`, almost always 0: check with `tools/voice/g/colour.py`), loudness (`level`, written by `calibrate.py`; `even` by `even.mjs`) | `singers.js` (`SINGERS`) |
| The compiled arithmetic: both networks, pitch net, FFT, one period, hiss, playback | `tools/voice/g/vox.c` → `build.sh` → `wasm.js`; the door to it: `kernel.js` (`kernel`; `packed`: the weights stay whole numbers of 8 bits, laid out for `mq` in vox.c, in pairs of rows on x86, row by row on ARM; `weights`: as plain numbers, for tests and the mouth). What a voice costs: `node tools/voice/core-cost.mjs`. All voices share one memory; it grows with every few new ones, so `Voice.view()` comes first in every block |
| All of that together, in a worker, kept per text, voice and mode | `words.js` (`prepareWords`), `worker.js`, `prepare.js` (`prepareSinger`, `preparedWords`) |
| Moods and knobs → the controls of the voice. `controlsOf` by name: the way in for a player that sings by itself later | `express.js` (`MOODS`, `REACH`, `controlsInto`, `habitsOf`) |
| Notes → commands with times (consonant before the beat, joins, ends, breaths) | `perform.js` (`Performer`, `renderLine` for tests) |
| The voice, 200 frames a second: where the mouth is (`look`), the next value of pitch and effort (`sing`), knobs into tone and hiss (`frame`), playback (`process`) | `core.js` (`Voice`); `CONTROLS` and the commands in `controls.js` (light: the page may import that, never `core.js` or a `*-data.js`; `vox-node` watches it); weights `tone-data.js`, `tune-data.js`; the singers' own long tones `holds-data.js` |
| The worklet `gb-vox` | `processor.js` (everything arrives as AudioParams, so an export equals live; the words, 3 MB for a short line, come once for all nodes of an audio context: `told` in `js/audio/singer.js`, `WORDS`, and `need` if they are gone). A choir is one node with several voices: who, how late, where (`CHOIRS`, `castOf`, `homeOf` in `singers.js`; VOICE 6 to 8); every one gets the same orders a few ms later (`told`), in a chord two for each note (`many`) |

Which syllable a note sings: `js/sequencer/lyrics.js` (`Lyrics` while playing, `phraseWords` for the pages; `SYL` and `GLD`),
called in `player.js` `trigger(`. Own pronunciations: `project.say` (`{ word: 'Z AO1 R …' }`). Pages: `js/screens/singer.js`
(INST: TEXT, VOICE, EXPR, PERF, ENV; `vsounds` = SOUNDS). Text field of SINGER: `js/ui/textfield.js`.
Parameters `SINGER_PARAMS` in `js/state/schema.js`, presets `singerPresets` in `js/state/spoken.js`, level in `js/state/levels.js`.
Tests: `voxtext-node`, `lyrics-node`, `vox-node` (`--wav DIR` writes the test phrases), `voxsound-node` (balance, tone against
hiss, life of a held vowel, aliasing), `singer.py`. Two versions side by side: `tools/voice/g/listen.mjs`, `listen.py`. Overview: `SINGER.md`. A new character: a line in
`SINGERS` with another of the network's singers or a mix of them, then `calibrate.py`. Another language needs
its own steps one to three and a speaker that has its sounds; everything after `syllables.js` only sees sounds.

## The band: `js/ensemble/*`

What it does, in the order it happens. No file in here draws, reads files, keeps time or uses `Math.random` (but for the
one number of a FREE JAM run); `js/sequencer/player.js` calls it, so live, WAV and single tracks decide the same.

| Topic | Where |
|---|---|
| Once per beat, before any track plays: everybody's next four 16ths, by role, never by track (`ORDER`) | `band.js` `before(` → `newBar(`, `plan(`, `decide(`; what really sounded comes back through `heard(` |
| Numbers that never move: every question has its own (seed, player's `uid`, name, place) | `random.js` `roll(`, `version(` (REPEAT, EVOLVE, FREE JAM) |
| Choosing a figure for a beat: 16 rhythms scored, relations added, the same nudge with and without them | `choose.js` `figure(` |
| Who hears what: PLAY WITH, MAKE ROOM, ANSWER, FOLLOW LOUDNESS, AGAINST | `listen.js` `listen(`; calls: `band.js` `callOf(`; bars kept: `memory.js` |
| LISTENING (`p.band.play`): 0 OFF, 1 SIMPLE (beat by beat; songs from before, note for note as they were), 2 DEEP: the rows from here to TELL. Every branch asks `c.B` (null in SIMPLE) or `band.deep` | `band.js` `think(` (once per bar), `attend(` (once per beat) |
| DEEP, the picture of the piece: sections alike, rounds of 16 bars or the form, the long arc, who leads, who waits, where a repetition is broken, how an end is played. Pure functions | `story.js` `readSong(`, `sectionAt(`, `storyAt(`, `tensionAt(`, `frontOf(`, `restsOf(`, `breaksOf(`, `leadOver(`, `pushOf(` |
| DEEP, what is noticed without a connection: written, live and planned fills, who needs room, too much at once, one answer per question; `c.B` of a player | `ear.js` `chart(`, `DrumReader`, `follow(`, `answerer(`, `sense(` |
| DEEP, ideas: knowing one again, going on with it | `motifs.js` `Motifs`, `kin(`, `climbing(` …; used in `lead.js` `subject(`, `thought(`, `reply(`, `solo(` (keys, guitar and bass in front) |
| DEEP, a riff or comping figure remembered per kind of section | `memory.js` `recall(`, `keep(`, `firm(` |
| DEEP, TELL: what a player just did for a reason (at most 20 letters), shown on STORY | `band.js` `tell(`, `band.said`; page `js/screens/story.js` |
| Chords of a song row, chord tones, ways between them | `harmony.js` `chordsAt(`, `chordOn(` |
| Sections, breaks, fills, conductor (a Turing register) | `form.js` |
| Playing: drums and percussion, bass, chords, pads, arpeggios, lines | `drums.js`, `bass.js`, `keys.js` (`keys`, `pad`, `arp`), `lead.js` |
| Profiles (role, `grid`, timing, `from` and `refs` → tools/learn/SOURCES.md), learned ones | `profiles.js`, `learned.js` (written by `tools/learn/learn.mjs`, never by hand) |
| Band sets, putting one into a song, a new song with one | `styles.js` `STYLES`, `setup.js` `planBand(` / `applyBand(` / `bandSong(` |
| Take: what was heard becomes phrases; full slots; a copy | `take.js` `planTake(`, `applyTake(`, `roomyCopy(`; listening `js/sequencer/takeplay.js` |
| JAM: what ENERGY, DENSITY, TENSION, SPACE, COMPLEXITY, HUMAN, SURPRISE and COHESION do to choices, chords, time and filters; the BREAK by hand | `jam.js` (`JAM`, `levels(`, `lift(` … `turnOf(`), `band.js` `stopAll(`, `halting(`, `stopped(`; `p.band.jam` |
| TEXTURE: takes up the end of a phrase and holds it as grains in the chord (band set HAZE) | `cloud.js`, `band.js` `overhear(` |
| The song FIRST CALL (A/B, on LEARN) | `firstcall.js` |
| The song MOVING PARTS (lanes, simulated drums; on LEARN) | `moving.js` |
| Rhythm that develops (LANES: `machines[inst].src === 'LANES'`, `.lanes`, `.form`, `.span`, `.held`, `.dice`) | `js/state/lanes.js` (`LaneRun.bar(m, b)`: sources, `drift(`, FORM, conditions, bursts; `lanesForKit`), played by `Player.laneStep`, run per instrument in `Player.laneRuns`; the band hears them (`Band.expect`), without a band `Band.listen` keeps the bars for TAKE. A burst of a hit: `rep`, `up` on a step or its `notes` |
| Learning from recordings (offline, Node) | `tools/learn/` README.md, `import.mjs`, `estimate.mjs`, `interplay.mjs`, `learn.mjs`, own examples `sessions/` |

- A generated step is an ordinary phrase step with `gen: 1` and its own `len` in 1/16 steps; it never gets into `phrases`.
- AUTONOMY 0 leaves the input as it is; up to 33 only written notes get touch and timing; OFF is a rest that stays one.
- `ev.gen`/`band.view` carry added notes to PHRASE (dim, ○ in column 1, `tracker.js`). Pages never call anything that decides.
- Stems: `render.js` gives the band the mutes of the mix (`ears`), so each player hears what it hears there. `salt`: the FREE JAM run.
- `?bandlog` prints who answered whom, where and why (`app.bandLog`, `band.log` with `band.debug`).
- A setting page made of rows: `js/screens/rows.js` (`rowsPage`, `number`, `choice`, `door`). EDIT alone acts when it is let go
  (`tapped`, `willEdit`), so EDIT + arrows only changes the value; TURING does the same.

## JAM HISTORY: `js/tape/*` (what was played and moved, without REC)

It only watches: nothing in here plays (but `preview.js`), decides, draws or makes an undo step. Off (PROJECT > RECORDING) it keeps the
three bars TAKE needs and nothing else.

| Topic | Where |
|---|---|
| The tape: bars, steps as they were decided, knob moves with their corners, switches, notes by hand, states as texts that are shared while nothing changes | `tape.js` (`tick(`, `step(` called by `Player.playStep`; `place(`: a time of the audio clock as a place in steps; `move(`, `settle(`, `trim(`; `held`: whoever needs older bars). `band.windows` (TAKE) is a view of it |
| Which knob or switch was moved, on whatever page: the song compared with the last look, once per drawing | `watch.js` (`look(`; `accept…`: values the song set itself); a new kind of setting needs a line there, or it is not seen |
| Moments, performances, settings of the device, MARK | `recorder.js` (`Recorder`: `changed()` from `scheduleSession`, `frame()` from the frame loop) |
| A knob's line, SHAPE, points of a curve from it (`sub`: corners inside a step), REVERSE | `line.js` (`lineOf(`, `shaped(`, `pointsOf(`, `putPoints(`, `reversed(`) |
| A piece as phrase, chain or song: FREEZE, KEEP, HYBRID, levels and mutes as a curve of `mix.vol`, FXO, TPO, other sounds as copies of the instrument, rows of up to 16 bars, long phrases when 256 are not enough | `moment.js` (`cut(`, `prepare(`, `barOf(`, `songOf(`, `planPhrase(`, `planChain(`, `planHere(`, `applyPlan(`) |
| Every event as a line of text | `events.js` |
| Hearing it beside the song: a second engine on the same audio clock | `preview.js` |
| Stored beside the versions, with its samples | `store.js` (`pack(`, `unpack(`), `js/state/history.js` `addTake(` |
| Tests | `node tests/history-node.mjs` (what comes back, measured), `tests/history.py` (keys, pages, storage), `python3 tests/historyload.py [minutes]` (long runs with it on and off; not part of check.py) |

- Time on the tape: bar number × 16 + step. Bar numbers go on over STOP and never repeat; `bar.run` says which PLAY it was.
- A step of a musician or machine is kept as the object itself (its length can still be cut), a written one as a copy.
- A curve point can hold `sub: [tick, value, …]` (1/96 step). `curveValues` gives it on, `pieces(` / `valueAt(` in locks.js read it.

## State helpers: `js/state/*`

Migration `migrate.js` (`VERSION` 7: pads of the simulated drums from songs of version 6 go through `cleaned` in `realdrums.js`, because kicks and toms were measured again; saved kits and pads carry `v` since then. 6: `migrateFx` letters → 3-letter codes, step ticks dropped, `migrateTable`, `inst.tic`).

`schema.js` (all byte parameters + `conv`), `presets.js` (synth/kit/voice/sampler/macry/fm factory presets, `kit(`, `P(`, `fm(`; `CLASSIC_PRESETS`: guitars, strings, basses, woodwinds, brass on FM SYNTH or SYNTH, `orch(group, note, …)`, `vibrato(`, `blare(`; FM ratio rule against DC in the comment there),
`turing.js`, `scale.js` (keys, quantize, `rng`), `notes.js` (`hex`, `clamp`, `noteName`), `tides.js` (LONG TIDES: long phrases, grains, groups, bank B; on LEARN), `demos.js` (the four factory songs; with LONG TIDES they use every feature, checked by `demoCoverageTest` in tests/suite.js; numbered by track with `byTrack` (track n: chains, phrases, instruments n0–n9, shared ones by the leftmost track; `demoNumbersTest`), each with a through-running tour track; `endBeforeSilence`: a held sound gets OFF (or KIL on a last-step note) where its track falls silent, the loop back included; `createDemo` in demo.js is the old NIGHT BUS, kept as the `?test` fixture), `motion.js`.

## Rules that bite
- A view that throws while drawing: `safeDraw()` in main.js sends it to INST (or SONG when INST itself fails, cursor reset). A view must never trust a cursor row that was set for another instrument or phrase.
- Screen is 44×21 cells, the same frame on every page: line 0 page, line 1 track (both from col 0), the page in cols 1–29,
  lines 2–18, right panel cols 32–42 (col 43 stays free, as col 0 beside the page), info line 19, hints line 20. A page draws
  in its own coordinates: `title()` moves the origin (`g.ox = 1`; some set `g.oy = 1`), so its x = 0 is col 1 and x ≤ 28.
  Furniture draws inside `g.screen(() => …)`. Param labels ≤ 9 chars, values from x=9.
- Bold: page titles strike the letters twice (`t`), words in a page a little less (`b`, `--bold` in tokens.css).
- Pixel font `assets/fonts/unifont-subset.woff` has `±` (added), but no `»`, `☰`, umlauts (Ö/Ä fall back). Check new glyphs with fontTools.
- Instrument names ≤ 8 chars, project names ≤ 12.
- UI text and manual: English, upper case. Replies to the user: German.
- Every help, info line and message says what it does and what the reader can do with it, in plain English (rules at the top of `manual.js`). Room: info line 43 characters, `about` of the project pages 26, `about` of a help page three lines of 42, a key's text 27; the first four keys of a help page stand on its first page, so the most useful ones come first.
- Every new project field → `migrate.js`; every new view → `index.js`, `map.js` `VIEWS`, `menu.js` `LABEL`, manual `PAGES AND MENU` and the `on` of its chapter (a test names pages without one).
- Tests that change project state must restore it (later checks share the page).

## Tracker editing and playback checks

- `js/screens/common.js` plans matching-reference copies before placement. Check the three views with `node tests/duplicate-node.mjs`.
- `js/sequencer/player.js` marks a wrap in advance() and retires the previous pass at the next playStep(). The worklet uses the flush counter so a simultaneous downbeat can open a new note. Check with `node tests/song-pass-node.mjs`.
- Fixed output trims live in `js/state/levels.js`. Synth and FM patches retain their initial trim through a rename. Factory sample generation and the original fingerprint pass use the authored levels. The second pass renders through the calibrated mix.
- Acoustic knob moves recorded before 22.12.2026 use `project.motion[phraseId]` with a key per instrument, model and knob. The player schedules them on each sounding PmVoice. `js/state/motion.js` reads and writes these lanes, `adopt` in `js/state/curves.js` turns one into points. Run `node tests/acoustic-motion-node.mjs`, `node tests/levels-node.mjs` and `node tests/transport-node.mjs`.

## Foundation

- PROJECT → VERSIONS lives in js/screens/versions.js; `versionCount` (history.js) is the number on PROJECT. The version name draft uses the existing PROJECT keyboard. The active song name stays intact.
- js/state/history.js serializes checkpoints and archives the project JSON and immutable Float32 audio in one IndexedDB transaction. Database v3 adds versions, scores, recordings and the samples metadata index. js/audio/samples.js reads the index without loading every waveform. Restore uses insert-only transactions for a fresh project and any required sample slots.
- js/main.js keeps session saves separate from automatic versions. Keep the tour and test guards when adding edits. Project files retain the existing interchange format.
- Engine.loadCore handles the limiter, recorder and crusher. Engine.loadWorklet also prepares the physical models when needed. PmVoice requests them for first audition. Player.schedule uses compensated step boundaries shared by live and offline playback.
- Regression checks live in tests/foundation.py, tests/foundation-node.mjs and transportCheck in tests/device.js.

## Sequencer details

- View `step` = NOTE, N above PHRASE on the map, only while PHRASE's cursor is on a note (`onNote` in `map.js`,
  `hiddenViews`), opened with SHIFT+UP. One page, no tabs: areas `list`, `roll` (the picture, ←→ walks through the steps),
  `key`, `chords` in `ui.detail`. `js/state/chords.js` holds the chord list (`suggestions`, `voicing`, `chordOf`).
  Zones `data-step-cell`, `data-step-roll`, `data-step-key`, `data-step-chord`, `data-step-hear`.
- View `curves` (U, above N or right above P): rows KNOB, GRAPH, SHAPE, RESET in `ui.curves`; `reset(app, all)`. Zones
  `data-curve` (draw), `data-curve-pick`, `data-curve-shape`, `data-curve-reset`.
- CURVES: a point is `st.locks[] = { key, value, mode }`, modes LOCK, HOLD, SLIDE = ONLY HERE, STAYS, GLIDES on
  screen. Keys come from `targets(p, track, inst, pads)` in `js/state/steps.js`: `cutoff`, `pm.<name>`,
  `pad.<n>.<k>`, `fx.<slot>.<type>.<k>`, `mac.<k>`. A point belongs to the instrument in effect on its step
  (`instOn`, `scoped`), effects and macros to the track. `curveValues` in `js/sequencer/locks.js` is the one place
  that says what points mean. It depends on the phrase alone and feeds the player and the picture (`curveOf` in
  `js/state/curves.js`), so both always agree. `ev.auto[track]` carries the values of a step to the screen.
  Editing: `setPoint`, `dropPoint`, `dropCurve`, `recordPoint`.
- No clicks from curves: class `Line` in `js/sequencer/locks.js` moves an audio parameter from step to step. Wide jumps
  leave a few ms early and glide (`JUMP`, `LEAD`), small ones go on. Effects start `FX_LEAD` earlier and smooth
  themselves; what cannot glide (delay time in sync, reverb size, slicer pattern) fades over to a second copy
  (`k.pair`, `k.jumpDelay`, `k.verb` in fx.js). The pitch shifter reads its delay from a looped buffer.
- MACROS (view `macros`, K right of I, and its setup `macro`): `js/screens/macros.js`, state `js/state/morph.js` (`morphable`,
  `watch`, `turned`, `learn`, `followKnobs`). Presets (view `macropre`): `js/state/macropresets.js` (`MACRO_PRESETS`, `plan` without
  side effects, `loadPreset`, `clearMacro`, `trimEffects`; their effects are slots C and D, shared by type among the macros
  of a track, gone when no macro moves them: engine `addSlots`, `trimSlots`; levels were measured, 0% equals the sound without it). LEARN: `app.startLearn` / `endLearn` in main.js, state `ui.learn`, shown by
  `rightPanel` on every page. By hand `app.turnMacro` sets the real knobs. A `mac.<k>` curve is spread over its knobs in `Locks.begin`.
- The optional
  fields on phrase rows are `notes`, `len`, `micro` and `locks`. Which step of its phrase a track plays:
  `Player.placeIn(tr, at)` and `placeAfter(x, row)` (HOP; a phrase of whole bars begins with its chain row's bar, any other
  length runs on while the track plays it, `endPass` starts it again). The band asks the same two (`Band.ahead`). Recording uses `rec.strength` with legacy
  `rec.quant` fallback. Validation and the knobs curves can move live in `js/state/steps.js`.
- `Player.playStep` leaves the straight place of each track's step in `ev.grid[tr]` (for recording).
  Live playback and WAV rendering share the same scheduler. `timedNote`
  allocates slots after CHD and marks its voice with `voice.gatedNote`, so
  tables (`T.gated`), ARP (`A.gate`) and glides (`lastGate`) see when a slot
  goes to another note. (`voice.gate` is an audio parameter, do not reuse it.)
  `js/sequencer/locks.js` owns per-track state and schedules overrides
  independently of saved patch data. `firstTime` is the earliest note time of
  a run. `countInEnd` also moves while playing (REC twice).
- `writeNote` in `js/state/steps.js` is the one place where live recording and
  capture write into a step. Tools that change notes must also handle `st.notes`.
- `js/sequencer/audition.js` plays one step while stopped (`app.hearStep` in main.js, EDIT and every change
  on NOTE): a second `Player` without a clock worker on the real track, short look-ahead. `stop` takes
  curves on effects back, `clear` also drops its voices (`player.onStart`).
- Where am I: `title()` sets the page in bold behind its path, `tabs()` the open tab (bold, no line under it), the cursor's row and column labels are
  `'h b'` (class `s-b`, letters struck twice). The dark field is the cursor's alone (and this page on the map). A page inside another
  has ◂ and its path before its name (`title`, a tap goes back) and OPT BACK at the end of the hint line (`hints`, so the
  pages' own lists leave it out). `▸` stands on what opens a page. The map stays plain: no bold, nothing above it (REC, CLIP and NOT SAVED take the line
  TRACK LEVEL). Levels, map and the notes of the phrase (`js/ui/roll.js`, `tests/roll-node.mjs`) stand centred under each other with the same
  room between them: `MAP_Y`, `rollY` in panel.js; the map's letters half a line lower by the style `v`, except where it is five rows high (`tallMap`).
  While a macro learns, LEARN stands in place of the roll. In PHRASE the steps 0, 4, 8, C have bold numbers and darker empty cells (style `q`).
  `ways` in tests/sequencer.py checks it on every page. Grey: `--dim` for text (3:1 at least), `--faint` for empty cells.
- OPT alone never leaves a page that stands on the map. SHIFT + arrows do.
- `step.edits` tells main.js which events need an undo snapshot: only an EDIT
  pressed on this page counts as a tap.
- `restoreDisplay` invalidates cached text and graphics on tab restore.
  The viewport is measured after visibility returns.
