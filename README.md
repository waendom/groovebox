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

## Acoustic instruments

Choose ACOUSTIC on INST, then LOAD. Ten sample-free models have three sounds each.
EDIT on TYPE switches between six knobs and detailed parameters. Use RANGE FREE
for unrestricted keys. Existing songs keep their original note numbers and default to FREE.
The sound models themselves are updated when an older song is played.

### Playing NYLON and STEEL in a phrase

Choose either model in INST → ACOUSTIC. Enter the instrument number of
your guitar in place of 01. The other numbers in the tracker are hex.

| Row | Note | Vol | Inst | FX 1 | FX 2 | FX 3 |
| --- | --- | --- | --- | --- | --- | --- |
| 00 | E-3 | 68 | 01 | CHD50 | STR03 | DEL02 |
| 03 | --- | -- | -- | DMPD0 | | |
| 04 | E-3 | 53 | 01 | CHD50 | STR83 | DMP60 |
| 07 | OFF | | | | | |
| 08 | A-2 | 71 | 01 | | | |
| 09 | --- | -- | -- | PUP02 | | |
| 0A | --- | -- | -- | PDN02 | | |
| 0B | C-3 | 64 | 01 | GLD18 | | |
| 0C | --- | -- | -- | PIT02 | FIN19 | |
| 0E | OFF | | | | | |

* DEL02 delays the whole chord by 2/16 of a step. STR03 spreads its notes
  low to high by 3/32 of a step each. Add 80 for high to low. STR00 and
  STR80 play together. The delay shrinks to fit the step and any earlier
  cut, retrigger or active table tick. STR works on the two to four notes
  in CHD and keeps your inversion. A sweep picks each string again.
* Velocity sets both release energy and pick brightness. DMP00 leaves the
  strings open. DMPFF damps them quickly. DMP works in any FX column, even
  during a sounding note or in a table. The next phrase note resets DMP.
  Removing pressure cannot restore energy already lost.
* PUP and PDN ramp over one step. GLD18 slides into a new fret in about
  96 ms without another pick if the string still rings. PIT02 plus FIN19
  shifts the pitch by 225 cents until the next note.

The models are sample-free. The guitars use a finite-width pick, a
lossy string loop and resonant body. Piano unisons beat and decay at
different rates. Bar impacts and tube resonances are separate. Bow and
wind gestures are seeded so live scheduling and export can repeat them.
These changes affect the sound of existing acoustic parts.

### Singing

In ACOUSTIC → LOAD, tap VOCAL or move right. Each solo voice has an A, E,
I, O and U preset. Hold a key or use a tracker note followed later by OFF.
VOWEL moves between sustained German vowels during a note. VOICE selects
the next solo voice. Select TYPE → CHOIR for ensembles.
The mixed choir uses four male voices at the played pitch and four female
voices one octave above. Use CHD or more tracks for harmonies.

In PARAMS, CAST chooses the performers for the next note. Each setting
has its own male and female lead, also heard in the corresponding choirs.

| CAST | Solo profiles | Performance |
| --- | --- | --- |
| SOUL | m1, f1 | Rounded onset, wide swell, late vibrato |
| VELVET | m5, f3 | Softer closure sound, airy entrance, intimate tone |
| EDGE | m8, f8 | Faster attack and more upper harmonics |
| AMBER | m3, f2 | Pronounced pitch approach |
| CLEAR | m6, f4 | Steady pitch with restrained vibrato |
| SMOKE | m11, f7 | More breath and pitch variation |

Solo pitch, intensity and upper spectral balance follow the same recorded
time position as the pulse reader, sampled every 10 ms. At full DIRECT the
audio already contains the brightness changes. In hybrid mode the measured
colour also drives the tract. A separate contour takes over at release.

#### Recorded and synthesized voices

DIRECT on the VOCAL knob page controls how much recorded voice enters
the sound. Listen at 100% first. The twelve soloists use pitch-synchronous
overlap-add of 180 VocalSet excerpts. The performance model controls
pitch, phrasing, gain and timing. At normal pitches a fully direct lead
bypasses harmonic resynthesis and synthesized breath. The other four
section singers use spectral synthesis at all settings.

The default 70% is a hybrid. The model contributes extra definition for
high notes and responds to live tract gestures. Use this setting to edit
the mouth, or set DIRECT to zero for the modeled source alone. AIRWAY
sets the source balance inside that model. At extreme pitches the direct
signal fades towards the band-limited model. The same rules apply to
offline export. Articulation is limited to sustained vowels.

The audio bank adds about 14 MB of JavaScript to the worklet import
and decodes once into approximately 10 MB of shared Int16 samples per
worklet scope. No per-note file requests or sample decoding. The normal
tracker filter, inserts and sends still apply after voice generation.

EXPR controls the dynamic arc, change in brightness, emphasis at note
changes and strength of vibrato variation. Assign a slow envelope in MODS
or turn it during a held note. Use POWER for a direct change in breath
support. Start with EXPR near 75% and vary velocity across a melody.

Try MIXED O on E-3 for twelve seconds. Switch to A and back without retriggering.
Each singer keeps a characteristic spectrum, phrasing and stereo position.
HUMANIZE varies entrances, intonation and staggered breaths. BREATH sets the
audible air noise. POWER controls pressure and TRACT shifts the resonances.
Soloists sustain continuously until OFF.

For a connected line, play two different notes up to an octave apart
without an intervening OFF. With HUMANIZE on, after at least 90 ms of
voicing and enough breath pressure, the new note inherits the running
singers. Their waveforms, breath cycles and vibrato continue through a
short glide and pitch correction. Repeated notes restart the onset. Insert
OFF for a new entrance, or turn HUMANIZE down to zero to disable linking.
GLIDE still controls continuous pitch slides on an already sounding note.

#### Live articulation

On the VOCAL knob panel hold a note and vary POWER, DIRECT, LIPS, BREATH or
VIBRATO. PARAMS adds TONGUE X (back to front), TONGUE Y (low to high),
THROAT, NASAL, CLOSURE and AIRWAY. The centered shape controls offset the
vowel's own posture. Try opening JAW slightly on A, rounding LIPS on O
or raising TONGUE Y while singing E. A lower POWER adds an airy onset.
Use MODS to send a slow envelope to JAW or POWER. All ten continuous controls
are also modulation destinations. The raw presets remain editable and save
in the existing acoustic category.

AIRWAY blends the measured spectrum with a physical estimate. At maximum,
the harmonic source and filter come from the physical calculation. Measured
gestures still guide the performance. A pitch-locked lower fold drives a
compliant upper edge. Airflow through the changing gap couples to the input
impedance of a 12-section throat and mouth with an eight-section nasal branch.
The tract response is evaluated at the current harmonics and interpolated
between control updates. This is a reduced model with normalized pressure,
an effective tract geometry and fundamental-only acoustic feedback.

The first three oral resonances are also solved between harmonics from
the changing cross sections. In this calculation the glottis is closed
and the lips are a pressure node. Three damped resonators colour the
turbulent flow. The sung spectrum follows those moving resonances, with
broader peaks at high pitches and a roll-off for narrow lip openings.
The E gesture lowers the tongue and opens the jaw slightly. I lifts
the tongue and spreads the lips. Vowel transitions interpolate areas
logarithmically with different time constants for throat, tongue and lips.
These are approximations. The resonances do not model every tissue or
predict how a listener will identify a particular note.
The live articulation concept was inspired by
[Chimera Vocal Synth](https://github.com/jamesondh/chimera-vocal-synth).
The groovebox uses its own implementation.

VOCAL synthesizes a changing spectrum for each singer using measured
harmonic levels and phases from three registers. The twelve soloists
also sing in the choirs. Each of their vowels has 64 frames per register.
The first and last eight describe the onset and release. A held note moves
back and forth within the remaining 48. Pitch, level and aspiration cues
share the same time position. Pitch, power and changes in spectral tilt have 253 time points
per vowel and register. The other four singers use eight spectra per
register and a distinct phase reference per register and vowel.
Air pressure, turbulent breath, pulse-to-pulse variation,
articulation and vibrato are generated live. The oscillator and recorded grains are bundled for offline use. At 44.1 or 48 kHz the choirs run at half rate and interpolate
the stereo sum. Soloists run at full rate. The worklet assembles each new
cycle with a 128-point inverse FFT using preallocated scratch space.
The individual frame data and six casts are shared by all notes.

#### Vocal data credits

The measurements in `js/audio/pm/vocal-data.js` and audio excerpts in
`js/audio/pm/vocal-grains.js` are adapted from Julia Wilkins,
Prem Seetharaman, Alison Wahl and Bryan Pardo (2018),
[VocalSet: A Singing Voice Dataset](https://doi.org/10.5281/zenodo.1442513),
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The original [long straight recordings](https://github.com/mblackman/vocalset-vowel-voicebanks/tree/main/source/vocalset)
used here are m8, m2, m10, m1, m5, f8, f1, f3, f5, f6, m3, m6, m11, f2, f4 and f7, each singing five vowels.
Changes include pitch tracking, analysis of harmonics and phase, relative pitch
and level contours, normalization, a closer E vowel and compact quantization.
The embedded audio uses m1, m5, m8, m3, m6, m11, f1, f3, f8, f2, f4 and f7. Changes include
trimming, band limiting, phase registration, gain compensation, resampling
and 16-bit linear PCM encoding. Keep this attribution with the data.

The grain renderer uses an independent implementation informed by
[Praat's overlap-add method](https://praat.org/manual/overlap-add.html)
and the [OpenUtau resampler workflow](https://github.com/openutau/OpenUtau/wiki/Resamplers-and-Wavtools).
Each output cycle overlaps two neighboring waveforms with complementary
raised-cosine weights. The incoming weight rises from zero to one over
one period. The pulse reader uses a 12-tap fractional-delay kernel. Output
gain and phase increments ramp across each render span. The closest recorded register is selected with
hysteresis. A separate 55 ms crossfade handles vowel and register changes.
The model follows the phase of the captured harmonics in the hybrid mix.

#### Reconstructing the four reference notes

The optional Node driver uses measured time and level contours for the
same low-register m1 and f1 A and I excerpts. These contours are derived
from the credited VocalSet data above. Each clip lasts 1.45 seconds.
Run `node tests/reference-node.mjs reference.f32` to write mono Float32
at 48 kHz on a little-endian host. The order is m1 A, f1 A, m1 I, f1 I.
For each clip the first pass renders phase-aware harmonic tables with
the synth's inverse transform. The second pass follows the measured
clock through the 16-bit pulse bank, retaining nonperiodic components.
Both passes use the same source as the target. This checks reconstruction,
not generalisation to unseen notes. The score is test data only. Ordinary
tracker playback uses the live pitch, phrasing, gain and vowel controls.

## Choir and vocoder instruments

On INST, select TYPE with EDIT + LEFT/RIGHT. CHOIR and VOCODER follow ACOUSTIC.
Each has its own page, presets, six KNOBS and an envelope. Projects with an
older ACOUSTIC choir retain their saved voices and settings.

* CHOIR plays in Direct mode. Drag VOICE or tap FEMALE, MIXED or MALE.
  Tap A, E, I, O or U to change the vowel while holding a note.
* VOCODER stores a line of English per instrument. PRESET → LOAD offers
  SPEECH (spoken) and CARRIER (16-band vocoder). Tap the TONE value
  to switch between the two while keeping your text.
  Tap TEXT or confirm it with EDIT to open the device keyboard. Done or
  Enter applies the line. Escape cancels. SPEAK and STOP control the preview.
* Each tracker note starts the line again. C-4 plays at original speed,
  C-3 at half speed and C-5 at double speed. OFF releases the voice.
  Separate slots can play different lines or individual words.
  The text is synthesized locally and cached in memory. It travels with
  the preset and song. WAV export prepares the lines before rendering.
  Run `node tests/vocal-pages-node.mjs` to check the integration.

## English speech samples

Open INST → SAMPLER → SAMPLE. Tap SPEECH beside IMPORT FILE, or move to
the first row, press RIGHT and EDIT. Enter English text or start with
a slash for ARPAbet, for example `/AY1 | OW1 | Y UW1.`. A vertical bar
separates words. Vowels take 0, 1 or 2 for unstressed, primary or secondary
stress. The resulting mono sample can be trimmed, sliced and sequenced.
Generating another line creates a new sample. The original remains in the
sample library. Text does not leave the browser. The speech modules load
on demand (about 7.3 MB) and do not run on the audio thread.

`js/audio/english.js` schedules half-phones with a variable excitation
period and a 16-pole LPC filter. It supports 39 North American English
phonemes, unstressed schwa, accents, punctuation and the first listed
pronunciation of 124,926 entries. Digits are spoken one by one. Unknown
words are spelled out. Use manual phones for names and homographs.
Text is limited to 220 characters and output to 29.5 seconds. Speech
uses a single separate English voice, independent of singing CAST.
The optional bright register shifts the pitch and resonances of this
same voice. Singing still uses the five existing vowels.

Speech data and licences are embedded in `js/audio/english-data.js`.
The diphone bank is a repackaged CMU US KAL16 voice from
[Flite](https://github.com/festvox/flite), Alan W Black, Kevin A. Lenzo
and contributors, Carnegie Mellon University. Pronunciations are adapted
from [CMUdict](https://github.com/cmusphinx/cmudict). Keep both notices.
The JS renderer and prosody rules are written for this project.

## Tests

- `node tests/english-node.mjs` checks text and phoneme synthesis and sampler routing.

- `node tests/reference-node.mjs` checks pulse seams and both resynthesis paths.

- `node tests/grains-node.mjs` checks the bank, switching, pitch sweeps and release.
- `node tests/phrasing-node.mjs` checks casts, voice continuity, EXPR and note changes.
- `node tests/diction-node.mjs --full` checks the tube solver and all 1,350
  pairs of vowel spectra across the five profiles and their playable pitches
  for each cast (8,100 comparisons).
  It reports the mean of the shortest pairwise distances at each pitch and
  profile using normalized ERB-band amplitudes. Use listening tests to assess
  intelligibility and naturalness.
- `node tests/airway-node.mjs` checks resonances, articulation, ranges and gesture automation.
- `node tests/vocal-node.mjs` checks all 25 voices and vowels. Add `--soak` for
  30 minutes of accelerated continuous singing.
- `node tests/acoustic-player-node.mjs` checks guitar phrases through the player and processor at both sample rates.
- `node tests/acoustic-node.mjs` checks the processor, registers, controls, presets and editor.
  Add `--soak` for an accelerated 30 minutes at 48 kHz across ten models.
- On the phone, PROJECT → SELF TEST → ACOUSTIC 30 min starts an optional live playback test.
  Keep the tab visible. The device may omit output dropout counts or JS heap readings.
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
