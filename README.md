# groovebox

A mobile web groovebox: a tracker with 8 or 16 tracks in the spirit of the Dirtywave M8, a modular synth,
a drum synth, live pads and SP-404-style effects. Portrait, touch first, all on one LCD-style screen.

Runs entirely in the browser. Nothing is sent to a server: songs and samples stay in the browser
of whoever uses it (localStorage and IndexedDB of this site's origin).

## Open

- Live: GitHub Pages of this repository
- Locally: `python3 -m http.server` in this folder, then open http://localhost:8000
  (ES modules need a web server, `file://` does not work)
- `?demo` loads the demo song, `?test` opens the app without loading or saving projects

## The band

Instruments can have a player. Players hear the notes you wrote, the piano, and each other, and play the next
beat by what they heard: the bass goes with the kick, the keys make room for a melody, a horn takes up the end
of a phrase, the drummer answers the bass. Your notes and OFF stay as they are.

The quick way: BAND, the B on the map (PHRASE, then SHIFT + down three times). EDIT + right picks a band set, EDIT puts it into the song, NEW SONG starts
fresh. PLAY. To keep what you just heard: TAKE on the same page, then TAKE THIS (one track) or TAKE ALL. The last
two whole bars become ordinary phrases with their rests, loudness, lengths and timing; one undo takes them back.

- LISTENING: with OFF nobody reacts, SIMPLE is from beat to beat, DEEP keeps the whole piece in mind. New bands are DEEP;
  songs from before stay on SIMPLE and play as they always did, until you choose DEEP.
- DEEP: the band remembers ideas (yours first) and goes on with them, one player leads and the others leave room, a question gets one
  answer, the tension rises over 16 bars and over four rounds of them, a section that comes back is played as it was, and a riff
  is broken where four bars end, not anywhere. The bass hears the drummer's fill, also a written one or one you play, and holds,
  catches the accents or walks on. STORY on BAND shows the plan and what everybody just did, and why.
- PROJECT, LEARN opens FIRST CALL, 16 bars to compare LISTENING OFF and SIMPLE (BAND page).
- AUTONOMY 0 plays exactly what is written, up to 33 only touch and timing change, above that players add notes. They show
  dim with a ○ in PHRASE and are never written by themselves.
- EVERY PASS: EVOLVE goes on from pass to pass, REPEAT is the same each time round, FREE JAM is always new.
- PLAYER on BAND: one musician, for the instrument of the track you are on.
- RHYTHM, the R on the map left of TURING (while you are there), gives a Turing machine its own places: the phrase, EUCLID (hits, cycle, rotate), CUSTOM steps or LANES (below).
  Machines belong to an instrument now; machines of older songs go on as they were.
- `?bandlog` prints who answered whom in the browser console.

Everything runs in the browser. There is no AI service, and nothing is trained or sent. How the players play is
in small profiles. Most are designed or follow rules from interviews and studies; the register of sources, and what in each
profile comes from where, is [tools/learn/SOURCES.md](tools/learn/SOURCES.md). No profile is a copy of a real player.
[tools/learn](tools/learn/README.md) can estimate profiles from recorded events, such as your own takes or published data
sets. The two learned bands in the app, OWN SHUFFLE and OWN BROKEN, come from ten short example sessions written for
this repository. Nobody played those, so they show that the way works, not how a real band plays.

### JAM: the band as one instrument

J on the map, left of BAND (while you are there). Eight sliders every player reads for its own role: ENERGY, DENSITY, TENSION, SPACE, COMPLEXITY,
HUMAN, SURPRISE, COHESION. In the middle they change nothing. With ENERGY up the hats get busier, filters open and fills
grow; TENSION adds colours to the chords; SPACE takes phrases out. BREAK stops everybody and brings them back together.
GLIDE makes a slider arrive slowly, SONG ROW keeps a setting for one row of the song. Exports sound the same.

CAST (on BAND) lists every track with its role. EDIT + left/right gives another one, EDIT + up/down moves the whole track.

## JAM HISTORY: what you played though REC was off

While a song plays, the last 64 bars stay on a tape: notes, chance and musicians as they decided, every knob, macro, fader, mute
and launch. Nothing has to be switched on, and STOP does not erase it. **Hold REC** on any page to see it. The page decides what
is chosen first: the macro on MACROS, the knob on TRACK FX, the track on PHRASE, everything on SONG, BAND and JAM.

- **Left and right** go to the pass, move or piece before and after. **PLAY** lets you hear it with the sounds it had; a song
  that is playing goes on silently and comes back.
- **USE AS**, EDIT: a new phrase (up to 8 bars), the phrase you are on, a chain with one phrase per different bar, a song of
  its own, a sample or a WAV. What it came from stays as it was, and it is one undo step.
- **OPTIONS**: the move as you made it, smooth, in steps or turning on the steps; notes, moves or both; FREEZE what the musicians played
  or let them go on; straight into the chain, for this spot only.
- **EDIT + REC** (M on a keyboard, minus on a gamepad) keeps the last four bars, this one and the next two as a MOMENT without leaving the
  page. Moments are stored in this browser.
- **PROJECT, RECORDING, PERFORMANCE** records a whole session of up to 1024 bars, to trim, hear, export or turn into a song you can edit.

A curve of 16 values per bar would not bring a hand's movement back, so a point of a curve can hold what happened inside its
step (96 parts). Knobs that rebuild a sound (waveforms, envelopes, models) have no curves; a new song gives them a copy of the
instrument from that bar on, a phrase leaves them out. Another effect in a slot, group levels, master settings and swing have no place in a song
either: the page says so when it happens. The history belongs to this device; it can be shorter, longer or off.

## PROJECT

The page above SONG holds what belongs to the current song and fits on the screen without scrolling. EDIT opens the rows with ▸,
OPTION goes back to the same row. Each of them says in short what is inside.

- **RECORDING**: click, count-in, quantize, how much JAM HISTORY remembers, PERFORMANCE and MOMENTS.
- **LOAD**, **SAVE**, **VERSIONS**: your songs in this browser.
- **TRANSFER**: a song file in or out, a WAV of the mix, WAV stems.
- **SYSTEM**: display, vibration, storage, audio, self test. These belong to the device and stay when you open another song.
- **LEARN**: the tour, the manual and all demo songs.

The right end of the info line tells how saving is doing: AUTOSAVED with the time, UNSAVED CHANGES for the moment until it is written,
STORAGE AT RISK when the browser may clear this site's data, SAVE FAILED. A failed autosave also shows as NOT SAVED! on every page.

## Long phrases and sixteen tracks

A phrase has 16 steps unless you change it: tap OPTION in PHRASE, LENGTH, 1 to 128 steps. EDIT twice doubles it with its
notes; PAGE deletes the page you are on, and is only there when the phrase has several. Long
ones are shown in pages of 16 (OPTION + up/down, or a tap on 2/4 in the first line) and take a bar per page in a chain.
A length that is no whole bar, 12 or 20 steps, runs on over the bars against the other tracks for as long as the track plays
it, and begins again with the song's loop.

PROJECT, TRACKS switches to 16 tracks in two banks. The pages look as before; BANK A over the track levels turns to tracks
9 to 16. PROJECT, LEARN opens LONG TIDES, a song made of long phrases, grains and both banks.

More tracks need more power. On the machine these numbers come from, one that renders the sound without a page, 16 modular
synth tracks took about 40 % of real time, with four-note chords on each about 100 %. A phone is slower: PROJECT, SYSTEM, SELF TEST,
STRESS TEST measures yours. FREEZE saves the most.

PROJECT, SYSTEM, BUFFER is how far ahead the sound is worked out on this device. AUTO starts short, so keys and pads answer at
once; a song that drops out gets a longer buffer (40, then 80 ms) from its next PLAY on, and keeps it on this device. SHORT
and LONG set it by hand. The stress test also plays the fullest row of LONG TIDES with the short and the long buffer.

## Grains, groups, freeze

- **GRAIN** (a type on INST) plays a sample in small pieces, over the whole keyboard: POSITION, SIZE, DENSITY, SPRAY, JITTER, SPREAD,
  FREEZE, REVERSE. With SOURCE on a track it plays what that track has just played.
- Four effects made of grains: GRAIN CLOUD, GRAIN FREEZE (holds the moment it is switched on), GRAIN BEAT, GRAIN DELAY.
- **GROUPS** (on MIXER): up to four, each with a level, a mute and two effects. BY ROLE sorts the tracks into them. SAMPLES can record one.
- **FREEZE** (on MIXER) renders a track, or a group into one track, and plays it from samples; instruments, effects and
  musicians rest. EDIT again brings everything back. A frozen part keeps the tempo it was made at.

## Lanes: a rhythm that keeps developing

RHYTHM (R on the map, below TURING), LANES, then LANES again. Up to eight lanes make one rhythm, patched together as on a modular
system. A lane plays one pad of a kit, or one part of a melody (the Turing machine's line, root, third, fifth, octave), beside
what is written in the phrase. PROJECT, LEARN opens MOVING PARTS, a song that is mostly lanes.

- Where its steps come from: EUCLID, PLACES (where such a drum is usually hit), COINS (thrown once, then kept), DIVIDE
  (every so many steps) or LANE (an echo of another lane). Beside it a condition with another lane: AND, NOT, OR, XOR.
- Eight knobs: HITS, CYCLE (1 to 32 steps, its own for each lane), SHIFT, CHANCE, BURST (a hit rolls 2 to 4 times inside the
  step), PUNCH, DRIFT and WANDER.
- DRIFT moves some hits every time the cycle comes round, and the farther a pattern has gone, the stronger it is pulled
  home. Hits in the accent colour have moved. At 0 the lane is a loop, at 100 nothing pulls.
- WANDER belongs to the pad (also under ENV on INST): its sound changes from hit to hit and drifts over the bars, where it
  is struck, how hard, its pitch and ring. It works for written hits and for the band as well.
- On RHYTHM: FORM and SPAN let the lanes get fuller and emptier over some bars, HOLD keeps the pattern as it plays now,
  NEW throws other dice. TAKE (on BAND) writes the last bars as ordinary phrases.

Everything is worked out from the song's seed: the same song develops the same way again, live, in an export and as stems.

## Bluetooth gamepad

Pair a controller in your device settings, open Groovebox over HTTPS or
localhost and press a button. Tap the screen once for audio. The first
controller with the browser's standard Gamepad mapping controls the deck.
The [standard layout](https://www.w3.org/TR/gamepad/#remapping) uses the
physical positions of the face buttons. See the [Nintendo diagram](https://en-americas-support.nintendo.com/app/answers/detail/a_id/27538)
and [Xbox positions](https://wiki.libsdl.org/SDL3/SDL_GamepadButton).

| Deck | Switch Pro | Xbox | PlayStation |
| --- | --- | --- | --- |
| Arrows | D-pad | D-pad | D-pad |
| EDIT | Y or ZR | X or RT | Square or R2 |
| OPTION | X or R | Y or RB | Triangle or R1 |
| SHIFT | B or ZL | A or LT | Cross or L2 |
| PLAY | A or L | B or LB | Circle or L1 |

Move the left stick for EDIT + direction or the right stick for SHIFT +
direction. Centre it to release. Only the eight deck keys are mapped.
Plus (Start, Options) opens JAM HISTORY and minus (Back, Share) keeps a moment.
Stick clicks and system buttons are free. Use the screen for
the piano, REC, REH and menus. The deck replaces keyboard legends with the
controller labels. Arrows in a face button legend denote its physical
position on an unidentified pad. Release the controls after reconnecting.
See **? → MANUAL → GAMEPAD**.

## The screen

44 x 21 character cells. Line 1 names the page, line 2 the track, the
instrument the page works on, the effects that are on (A to D) and the level.
A page draws in columns 1 to 29, from line 2 on, one cell from the frame. The
right column (32 to 42) is the same everywhere: transport, TRACK LEVEL with
the note and level of each track, the map, and the notes of the phrase on a
small piano roll (after the one of DOOM OS): a dot per step on the rows of the
black keys, the step that plays as a dark column. On PHRASE it is the phrase
you edit, elsewhere what the track plays. The strip above the screen shows the wave of the track and its peak in dB.

The map shows what matters where you are: V and E below S while you are there; on P, T and B below it and N (on a
note) or U above it. R stands left of T and J left of B once you are on them. If the phrase uses curves, a Turing
machine or the band, U, T or B stays on every page. The menu always shows all pages.

TABLE left the map on 22.12.2026. Instruments of older songs that bring a
table still play it. TABLE on the first row of INST opens it there.

## A sound: knobs first, everything behind them

INST opens with what matters most, and the line under PRESET leads on: KNOBS, then PARAMS (MODULES on a modular sound) with every
value, and ENVELOPE. The arrows go through that line, or tap it.

- KNOBS are the front of an instrument: six controls in the same places for every sound. A modular sound has its wave, what
  makes it wide, and the filter; FM its wiring, RATIO, FEEDBACK and BRIGHT (all tones that bend others, each by its share);
  MODELS the model and the three knobs that mean something else in each. A picture instead of a knob is a choice: a tap takes the next.
- Below them stands the envelope, nothing but a line whose corners one drags. ENVELOPE shows it larger with its values, also those
  for the filter, the pitch, each drum pad and page M (an OPT tap goes there and back). The line is a plan: every stretch is as
  long as its value is high, not as long as it lasts.
- PLAY listens on every page of a sound, for as long as you hold it. EDIT only changes things. While a song plays, PLAY stops it;
  EDIT+PLAY listens even then.

## Drum synth

Page D shapes one pad of a kit. A pad is a simulated drum or a sample; EDIT +
left/right on its model goes through them.

### Drums and drum machines

KICK, SNARE, TOM, HAT, CYMBL, CLAP, SKIN, WOOD, METAL and SHAKE are simulated:
no samples, but the numbers of real ones. Each has a list of drums (kits by
DRSDrums, Tama, Szpaderski and others, percussion) and of drum machines (808,
909, 707, 606, CR-78, LinnDrum, DMX, Simmons and others), measured on
recordings. How, on which, and how close each comes:
[js/audio/drum/README.md](js/audio/drum/README.md). A hard hit on
a tom or a crash is brighter, not only louder, a second hit meets a drum that
still rings, and no two hits are the same. Eight knobs each:

| Knob | Picture |
| --- | --- |
| DRUM | All drums of this kind on a line, machines lower down. Another one brings its own pitch, ring, spot and bend; what was turned stays turned |
| TUNE (SIZE) | Its strongest low tone in the spectrum |
| SPOT, HARD | The drum from above: where it is struck, and by what |
| RING, LEVEL | Loudness over time |
| OPEN (hat) | The two plates from the side: one knob is the pedal |
| CLICK, WIRES, STICK, WASH, HANDS, SLAP, BEANS, ROOM | The sound with a slider |

HARD in the middle, and so CLICK, STICK, SLAP, WASH and BEANS, WIRES at 60%,
leave a drum as it was measured. ENV on the INST page of the kit has the rest:
ATTACK, HOLD, DRIVE, ACCENT, PAN, the filter, BEND, SHELL (LOOSE, RIVETS, APART) and
WANDER. New songs start with the kit STUDIO. In LOAD the drum machines, and
kits put together from them, have a tab of their own.

### Electric pads of older songs

The electric models of the first versions (E.KIK, E.SNR ...) are in no list any
more, but songs that use them sound as before. ACOUST on the PRESET line of
such a kit turns its pads into the drums they stand for (one undo takes it
back). Their page D:

The picture on top is the hit itself, rendered offline with the code that plays
it, and in front of it what the knob under the cursor does:

| Knob | Picture | Its squares pull |
| --- | --- | --- |
| TUNE, PITCH | Pitch over time | PITCH, TUNE and P.TIME |
| DECAY, LEVEL | Loudness over time | LEVEL, DECAY |
| CUTOFF | The filter over the spectrum | CUTOFF and RESO |
| DRIVE | Three cycles, close up | DRIVE |
| NOISE, TONE | The noise over the spectrum | TONE and NOISE |

A finger that leaves the picture stops pulling until it is back. A tap plays
the pad. Loudness is drawn on a square root scale so that tails stay visible.
Grey knobs have no effect on this model.

The page has the eight knobs that shape a drum most. The others are still
there: ACCENT, PAN, ATTACK, HOLD, RESO, ENVMOD, FDECAY, P.TIME and WAVE stand
with the pad's envelopes (ENV on the INST page of the kit), CHOKE and the
route are columns of the pad list on INST.

## Step details

Put the cursor on a note in PHRASE. N appears above P on the map, and U
(CURVES) above N. SHIFT + up walks there, SHIFT + down back. On an empty step
U stands right above P. The cursor moves through all of a page with the arrow
keys alone. EDIT + arrows changes a field. Tap EDIT on a plus row to add an
entry. OPTION + EDIT clears a field or deletes the entry at its first column.

NOTE shows the notes of the step with volume, length and start, below them all
notes of the phrase as a picture, and the chords. In the picture left/right
goes to another step. Length is in local steps plus sixteenths; AUTO (6) means
the note rings six steps, up to the next one. START moves the whole step from
-48 to +48 ticks (96 per step), shown in milliseconds.

- **NOTE** holds up to eight notes sharing an instrument and step offset.
  Velocity is hexadecimal. AUTO keeps the original tracker behaviour. Adding a second pitch gives both
  notes a gate up to the next note, as long as AUTO rang. The chord list
  writes real notes. With a song key the chords made of its notes come
  first. EDIT + left/right inverts, EDIT + up/down moves an octave. ONE
  goes back to a single note. The CHD command is separate: it builds up
  to four notes while playing, uses an FX column, and CHD70 follows the
  song key. Both follow the chain's transpose. For a held chord try C4, E4, G4 with gates 4, 4,
  2 and a new note on the next step. OFF cuts all voices. Sixteen timed
  slots per track overlap before the oldest is reused. Original CHD rows
  retain their mono and chord slots. Drums are one-shots with their own
  decay controls. The instrument's table acts on every gated note of the
  step, ARP on the first one, and both end with the gate. GLD slides a
  single gated note from the last one. The instrument's own GLIDE does so
  only where the last single note ends, so a held chord keeps ringing
  under a melody. STR needs CHD with an AUTO gate.
- **CURVES** shows how one knob moves over the steps of the phrase.
  Points sit on the steps without using command columns, up to 16 knobs
  per step. Draw with a finger, set points with EDIT + arrows, or record a
  knob. The top line chooses the knob: of the instruments and drum pads in
  the phrase, of the track's effects, or a macro. Only controls that
  can change during playback are listed. RESET takes the curve of this knob,
  or of all knobs that move in the phrase, away again.
  - ONLY HERE (saved as LOCK) counts on its step and lies over the rest.
  - STAYS (HOLD) counts up to the next point or the end of the phrase.
    Every pass starts from the knob's own value.
  - GLIDES (SLIDE) moves in a line to the next point, across the loop too.
    Without a second point it stays.

  A curve belongs to one instrument, and on a kit to one pad: a held KICK
  DECAY leaves the snare alone. What the page draws depends on the phrase
  alone and is computed by the same code that plays it. Pad controls are
  read at the strike. Discrete controls move in their own steps. Commands
  run first, then curves. A knob in your hand wins over its curve. Presets
  and effect settings stay unchanged by curves.

  A value that jumps between two steps is smoothed: the knob leaves a few
  milliseconds before the step and glides (time constant 2 to 7 ms, longer
  for wider jumps), so it has arrived when the note starts and nothing
  clicks. Delay times, reverb sizes, slicer patterns and pitch directions
  cannot glide. There a second copy with the new value fades in.
A phrase always has 16 steps.

EDIT plays the step as the song does, with its curves, commands, table and
the track's effects, up to the next note. Every change plays it again. On
CURVES a tap of OPTION plays it without them. On START a click marks the
grid. Chance, HOP, tempo and effect commands are left
out. PLAY loops the phrase with everything. QUANTIZE (PROJECT, RECORDING) controls
the recording strength from 0% (free) to 100% (grid). TO GRID in PHRASE
TOOLS pulls a recorded phrase to the grid afterwards.

Live recording and capture (OPTION + REC) write chords and gates. Keys
played together on one step share it, and the same key twice in one step
only updates its velocity. A single note replaces what the step held.

Run `node tests/sequencer-node.mjs`, `python3 tests/sequencer.py` and
`python3 tests/gamepad.py`. The two browser tests use Playwright and
accept `CHROME=/path/to/chrome`. Controller tests simulate the Gamepad API.

## Acoustic instruments

Choose ACOUSTIC on INST, then LOAD. Twenty sample-free models have three sounds each.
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

### Other acoustic instruments

- UPRIGHT, HARP and SITAR support STR with CHD, DMP on held notes and
  GLD between notes. Try CHD40 STR04 on harp, DMP90 after a bass pluck
  or a glide on sitar. JAWARI controls contact with the curved bridge.
- On SAX, HARMONICA and DUDUK try D-4 with BRH40 on row 00, then BRHCF
  on an empty row 02. BRH00 closes the air. A new phrase note restores
  the instrument's BREATH value. Tables also accept BRH.
- HANDPAN uses paired resonances of the steel shell. CELESTA responds to
  the pedal. Lift it to damp bars left ringing after OFF.
- On a held acoustic note VOL and VSL set or slide the level relative to
  the original strike. The next note uses its own velocity.

### Record knobs

Page E (FX): CURVES must say REC ON. Arm REC, play the phrase and turn a
knob: an effect on E, CUTOFF, RESO, LEVEL or PAN and the six knobs of an
acoustic sound on I, a drum pad on D or a macro on K. Every step that
passes gets a point, so the move comes back as a line and can be changed on
CURVES (U). The sound itself keeps its values. A ~ marks knobs that move
in the phrase, and they show where the curve has them while it plays.
EDIT + OPTION on a knob erases its curve. A pick or hammer setting changes
the next attack. Body and breath can change while a note sounds.

Moves recorded before 22.12.2026 (motion lanes) play as they did. They show
up on CURVES and turn into points when you edit or record that knob.

### Macros

Page K (MACROS, right of INST) has four sliders per track. Each turns several
knobs of the sound and of the track's effects at once, for example filter
down, resonance up and delay in for a breakdown.

EDIT opens a macro. LEARN leads to the sound: turn knobs there, on E or on
D to where they should be at 100 %, then go back to K. The turned knobs now
belong to the slider, from the sound as it was (0 %) to the learnt one. The
list shows both values of every knob. + ADD KNOB picks one knob by name. LEARN on a macro with knobs starts at
100 % and adds to it. At 0 % and 100 % a knob changed by hand moves that end
along.

PRESET lists classic filter moves by what they are for: LOW PASS, BREAKDOWN,
BUILD UP, BASS KILL, ACID, UNDERWATER, RADIO, DUB ECHO, WASH OUT, LO-FI,
FADE OUT and, for drum kits, TIGHT. They use the sound's own filter where it
has one. The effects they need are their own: slots C and D of the track,
behind the player's A and B, which stay untouched. C and D exist only while a
macro uses them. FX (E) shows them below B. Macros of one track share an
effect of the same type. With both slots taken a preset comes without that
part and says so. Clearing a macro (EDIT + OPTION) takes its effects out.

Level, pan, filter, acoustic knobs, pad knobs and effects can move. Waves,
envelopes, models and modulators cannot. Turning a slider while recording
writes a curve for the macro. In playback it moves its knobs only while the
curve lasts. A knob with a curve of its own follows that one.

On any empty FX command field, EDIT + UP opens the list. DMP, BRH,
PAN, VOL and pitch commands can shape a ringing note. GLD on an empty
row arms a slide to the next note. Stop fades out scheduled voices.
Source levels use fixed trims before the FX slots. Saved volume settings
stay editable. Old mixes may sound different at the same fader positions.

### Duplicate a reference

Open PHRASE from a chain. Press SHIFT+OPTION, then EDIT (or tap OPTION and choose DUPLICATE), and EDIT once more.
The copy opens in the first empty chain row below the source. It has
its own notes, FX and curves. The instrument numbers stay linked.

Use SHIFT+OPTION to select, then OPTION to copy. Press SHIFT+EDIT on
the same number. The red preview shows the next available ID, starting
above the original and wrapping after FF. Confirm with EDIT or cancel
with OPTION. On an empty cell or a different number, EDIT keeps the ID.
Press SHIFT+EDIT again during the red preview to force a new copy.

| Where | What the copy contains |
| --- | --- |
| SONG | A new chain with its own transposes and links to the original phrases |
| CHAIN | A new phrase including its notes, FX and curves |
| PHRASE, column I | A new instrument including its modulators and table |

For independent phrases within a chain, use the existing deep clone.
Matching cells with the same ID in a block share a single duplicate.
If space runs out, the entire paste waits. Cut and move keep the IDs.

At a song wrap, old sources fade over 5 ms. The track effects keep their
tails. Consecutive song rows, live launches and chain or phrase playback
can still sustain notes. NTH keeps counting passes.

### Singing

(Since 27.12.2026 only in older songs: SINGER took its place.) VOCAL holds the voices CHOIR, SOLO MALE and SOLO FEMALE;
vowel, voice, cast, breath and the rest are knobs (KNOBS) and sliders (PARAMS)
once a voice is loaded. Hold a key or use a tracker note followed later by OFF.
VOWEL moves between sustained German vowels during a note. VOICE switches a
solo voice between male and female.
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

## SINGER: your own text, spoken, rapped or sung

INST → TYPE → SINGER. Five areas under the preset line, each with only what belongs to it (PLAY says or sings the
text once, for as long as you hold it):

| Area | What is there |
| --- | --- |
| TEXT | The text (English, a new line is a new verse line), SOUNDS (every word as sounds, to correct one). |
| VOICE | Six voices: SOUL F, EDGE F, SOUL M, VELVET M, CLEAR M, SMOKE M. Breath, tension, brightness, power, grit, size, chest to head. |
| EXPR | Six moods, two of them can be mixed: NEUTRAL, SOULFUL, MELANCHOLIC, INTIMATE, AGGRESSIVE, EUPHORIC. Scoop, fall, glide, vibrato and when it begins. |
| PERF | How text and notes come together: SPEAK, RHYTHM or SING. |
| ENV | How a note starts, holds and fades. |

* **SPEAK**: a note says a line the way people speak it, from the pitch of the note.
* **RHYTHM**: a note says a line on the grid. FLOW puts the stressed syllables on the beat, between the beats, in threes,
  in fast runs, as three-three-two or a little late; with FLOW on NOTES every note you write says one syllable.
* **SING**: every note sings the next syllable. `SYL 00` or `GLD` on a note holds the syllable before (a melisma),
  `SYL 01` to `7F` picks a syllable, `SYL 80` and up a line. Consonants begin before the beat, the vowel is on it.
  Played live, a key pressed while another is held keeps the syllable; a recording writes that as `SYL 00`.

A word nobody has written down before is guessed from its spelling, never spelled out letter by letter. The page SOUNDS shows
which words were guessed; what you write there (`zor-a-VEL-ian` or real sounds, `Z AO1 R AH0 V EH1 L Y AH0 N`) is kept in the song.

### The voice

No recording is stored or played, and nothing leaves the browser. Three networks have learned from people what happens between
the letters and the sound, and work it out on the device. The first knows how a mouth goes from sound to sound: every five
milliseconds it says what the tone and the hiss are like up to 18 kHz, from the sounds before and after, how long they last and
who sings. The second makes the sound from that, period by period, at any pitch. The third draws how a voice gets to a written
note, how exactly it stays there and how the loudness swells through a phrase, never twice the same; DRIFT says how much of it
is let through. Tone, length and expression stay free, and a held vowel goes on living for as long as the note lasts.

* The mouth that sings learned from four hours of people singing English:
  [ACV-001](https://github.com/Archivoice/ACV-001) (YiChen “Jonathan” Huang, CC BY-SA 4.0) and the
  [Project AI❤dol Public English Dataset](https://github.com/lottev1991/project-aidol-public-english-dataset) (Lotte V,
  @lottev1991, CC BY-SA 4.0). Neither of these two voices is in the app: they taught the others how English is sung.
* The six voices are named after six singers of [VocalSet](https://doi.org/10.5281/zenodo.1442513) (Wilkins, Seetharaman, Wahl,
  Pardo, CC BY 4.0) and learned from their held notes.
* The mouth that speaks also learned from people who read: [Kathleen](https://github.com/rhasspy/dataset-voice-kathleen) (CC0) and
  two speakers of the [VCTK corpus](https://datashare.ed.ac.uk/handle/10283/3443) (Yamagishi, Veaux, MacDonald, University of
  Edinburgh, CC BY 4.0).
* Pronunciations: [CMUdict](https://github.com/cmusphinx/cmudict). The guesser for unknown words was trained on it; on words
  it had not seen it gets 7 of 100 sounds wrong.
* How it is built and how to compare it with earlier versions: `SINGER.md`. How it was taught and measured: `tools/voice/g/README.md`. All measuring was done with programs, not by ear.

## Choir, and the voices of older songs

* SINGER has three choirs under VOICE (CHOIR, CHOIR F, CHOIR M; presets of the same names): four of its six singers at once,
  each a little later, higher or lower and at another place, with the same text. In CHOIR the played key is the men's note and
  the women sing an octave higher. In a chord every note has two singers. No other data is fetched than for one singer.
* VOCAL (a choir and two solo voices on vowels, made from recordings) is not offered any more. Songs that have it play it as
  before; only such a song fetches its 10 MB (`js/audio/pm/vocal-module.js`). Before, every ACOUSTIC instrument did.
* VOCODER is gone, with its diphone voice (3 MB). In older songs it becomes a SINGER in mode SPEAK with the same text and mix;
  its robot sound (TONE CARRIER) and the change of speed with the key are gone.

## English speech samples

Open INST → SAMPLER → SAMPLE. Tap SPEECH beside IMPORT FILE, or move to
the first row, press RIGHT and EDIT. Enter English text or start with
a slash for ARPAbet, for example `/AY1 | OW1 | Y UW1.`. A vertical bar
separates words. Vowels take 0, 1 or 2 for unstressed, primary or secondary
stress. The SINGER says it (voice CLEAR M, mode SPEAK), up to 72 syllables;
the mono sample can be trimmed, sliced and sequenced. Generating another
line creates a new sample. Text does not leave the browser
(`js/audio/speechsample.js`).

## Tests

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
- `python3 tests/front.py` draws every sound of the app in every view, turns every control and holds PLAY.
- `node tests/voxtext-node.mjs`, `lyrics-node.mjs`, `vox-node.mjs` and `voxsound-node.mjs` check the SINGER: words and sounds,
  which syllable a note sings, what the voice does (`--wav DIR` writes the test phrases) and how it sounds, in numbers. `tests/singer.py` checks its pages, export and live playing.
  `node tools/voice/testsong.mjs FILE` writes a song that shows every voice, mood and mode, for listening.
- `node tests/vocal-node.mjs` checks all 25 voices and vowels. Add `--soak` for
  30 minutes of accelerated continuous singing.
- `node tests/acoustic-player-node.mjs` checks plucked strings, reed pressure and levels at both sample rates.
- `node tests/acoustic-motion-node.mjs` checks recording of acoustic knobs, old lanes, isolation and erase.
- `node tests/levels-node.mjs` checks source trims across the sound banks.
- `node tests/transport-node.mjs` checks eight tracks, both slots, stop and restart.
- `node tests/duplicate-node.mjs` checks the preview, copies, cancellation and full banks.
- `node tests/song-pass-node.mjs` checks loop timing, held notes and downbeat retriggers.
- `node tests/acoustic-node.mjs` checks the processor, registers, controls, presets and editor.
  Add `--soak` for an accelerated 60 minutes at 48 kHz across twenty models.
- On the phone, PROJECT → SYSTEM → SELF TEST → ACOUSTIC 30 min starts an optional live playback test.
  Keep the tab visible. The device may omit output dropout counts or JS heap readings.
- In the browser: PROJECT → SYSTEM → SELF TEST, or open `tests/index.html`
- Before a push: `python3 tests/check.py` (Playwright + Chrome, Node). It runs every test file here, side by side, but only
  the parts the change since `origin/main` can have touched; `--all` runs everything, `--list` says what and why
  (`--update-baseline` stores new reference renders after an intended change of the sound)

Drums and lanes: `node tests/drums-node.mjs`, `node tests/lanes-node.mjs`, `python3 tests/drums.py` (with
`--wav FOLDER` it writes MOVING PARTS).

The band: `node tests/ensemble-node.mjs`, `node tests/story-node.mjs` (the whole piece: motifs, room, answers, tension, roles, sections,
breaks, measured over all bands), `node tests/learn-node.mjs`, `python3 tests/band.py` and
`python3 tests/bandaudio.py --wav FOLDER` (the same events live, as WAV and as single tracks; writes FIRST CALL as A and B).

JAM HISTORY: `node tests/history-node.mjs` (moves, sweeps, performances and improvising bands taken and played again), `python3 tests/history.py`
through `check.py`, and `python3 tests/historyload.py 30` for a session of half an hour with and without it.

## Structure

- `index.html`, `css/`: the device and its screen
- `js/audio/`: engine, synth voices, drum synth, sampler, effects
- `js/vox/`: the singer, from text to voice
- `js/sequencer/`: player and clock
- `js/tape/`: JAM HISTORY, moments, performances
- `js/screens/`: the views (song, chain, phrase, instrument, pads, mixer, project, menu)
- `js/state/`: project data, demo song, presets, migration of old saves
- `js/ui/`, `js/input/`: screen grid, controls, keys
- `assets/fonts/`: GNU Unifont subset, see `UNIFONT-NOTICE.txt`

### Acoustic playing help and reference check

Choose ? → THIS PAGE on INST or on a plucked string or reed row in PHRASE. MORE shows the remaining shortcuts. See MANUAL → COMMANDS for the strum and damping values and MANUAL → ACOUSTIC and VOICES for the playing controls. Run `node tests/acoustic-help-node.mjs` to check the rendered help.

KALIMBA and GONG use synthetic inharmonic modes. The former models a tine and wooden box. The latter uses split modes and an attack-dependent pitch glide. Neither is included in the recording comparison.

The ten original acoustic models were tuned using six recorded notes per instrument from nbrosowsky/tonejs-instruments, sfzinstruments/Terkelsen.Marimba and peastman/sso. The comparison used onset-aligned spectral centroids, partial levels and decay. The recordings are external references only. The measurements describe the calibration notes.

For the additional instruments, six notes each from peastman/sso (pizzicato bass section),
nbrosowsky/tonejs-instruments (harp and saxophone) and michael02022/basic-harmonica
(free reeds) informed attack, sustain and partial balance. The handpan, celesta, sitar
and duduk use model-based voicing. No instrument recordings are bundled.

## Project versions and recovery

Open PROJECT and press EDIT on VERSIONS. The row says how many there are.
Choose SAVE NAMED VERSION and enter a label on the same keyboard used
for song names. OK saves the point. OPTION cancels the draft.
Use left/right to switch between the current project name and all songs,
including earlier names. Select a timestamp with up/down. EDIT saves and
opens a separate numbered copy, also available under LOAD. The original
project stays in place. Press EDIT+OPTION twice to delete a version.

The last-session autosave runs after 1.5 seconds of inactivity and at
least every eight seconds during continuous edits while the page is
active. Pending changes are flushed on hide. Changed versions are normally
captured at most once per minute, also on SAVE and before switching away
with pending changes. The ten newest automatic points per project name
are kept alongside named versions. If the last session is unreadable,
the app offers the version list. Very recent edits can still be lost
when a browser is killed before a write finishes.

Versions include the notes, motion, effects and user audio in samplers
and kits. Audio shared across versions is stored once. A reused sample
slot is remapped on recovery. Deleting a project or a sample leaves its
saved versions available until they are deleted separately. Browser
storage is local to this site, device and browser profile. Clearing site
data removes the history too. Export project files for external backups.
Close older tabs on the first update so the database can upgrade.
Use HTTPS or localhost for audio worklets and version fingerprints.

### Foundation checks

- Run `node tests/foundation-node.mjs` for accelerated 30-minute clock
  checks at 44.1 and 48 kHz, stalled clocks and count-in cancellation.
- Run `python3 tests/foundation.py` with Playwright and the CHROME
  environment variable pointing to Chromium. It starts an isolated
  browser profile and tests recovery, rollback and live vs. WAV timing.
- PROJECT → SYSTEM → SELF TEST → Nur Gerät checks eight tracks with both FX slots,
  a recorded motion value, loop boundaries, immediate replay and silence
  after stop. For a sustained hardware check run ACOUSTIC 30 min with
  the page visible. Browser emulation cannot measure a phone's audio output.
