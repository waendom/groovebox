# Learning tool

Turns time-aligned events into small profiles that the musicians of the groovebox play from. It runs
offline with Node 22 and no packages; the groovebox itself never analyses anything.

    node tools/learn/learn.mjs                    report on the own examples
    node tools/learn/learn.mjs --write            and write js/ensemble/learned.js
    node tools/learn/learn.mjs --own my-songs     a folder of .groovebox.json, .mid, .txt or .json events
    node tests/learn-node.mjs                     tests with a truth that is known

**From a jam to a profile:** save a few TAKES in one or more songs, export them as files (PROJECT, EXPORT) into a
folder that is named like the style, and give the folder to `--own`. Every file counts as one recording; at
least three recordings and 16 bars are needed.

## Events

`events.mjs` describes the format: role, bar, place (16ths), what is left over (1/96 of a 16th), note or drum,
length, loudness, and chords per bar. `sync: true` only when all players come from one performance on one clock.
`group` names what must never be split between training and test. JSON files in this form can be read directly.
Own examples can be written as text, see `sessions/`.

## What is estimated

Per role and context: chance of an onset per place (16 or 32), timing per place, swing with its tempo, accents,
looseness, length, range, intervals, root and way into a new chord, phrases and pauses, after how many bars it
repeats. All chances are pulled towards the general value of the role; how strongly is chosen by leaving
training recordings out. Under 16 bars or three recordings, or when the profile does not predict a recording it
has not seen better than the general role does, nothing is exported.

Between two players of one performance: ANSWER, PLAY WITH, AGAINST, MAKE ROOM, FOLLOW LOUDNESS and whether an
answer takes up the rhythm. ANSWER compares with how often the listener begins something at the same place of the
bar with the same density when nobody has called. Every number is then compared with the same bars of the listener
in another order (200 times): a common pulse survives that, a reaction does not.

## Limits

- Two players who follow the same plan look like two who listen. The numbers do not tell who began.
- Five questions for every pair of players: at p under .02 one in fifty may be chance. Small effects are dropped.
- Shuffling whole bars breaks a common form too (a quiet verse, a loud chorus). `relation(..., { block: 4 })`
  shuffles blocks of four bars where a recording is long enough.
- Only 4/4. Free time, rubato and triplets inside a 16th are not described.
- Loudness is only compared inside a recording. Voicings, fills and the plan of a line are not learned.
