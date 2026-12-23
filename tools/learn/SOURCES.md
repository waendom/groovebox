# Source register of the musicians

What the profiles in `js/ensemble/profiles.js` (refs), `js/ensemble/styles.js` and `js/ensemble/learned.js`
are based on. Looked up on 22 and 23 December 2026 on the pages named here and in search excerpts of them;
books, theses and articles behind a paywall were **not** read in full. No recording, transcription or solo
is in this repository, and no profile is "the" player that a source is about: a source gives a rule in
words, the numbers that make it playable are ours.

Three kinds of origin, for every feature:

- **measured**: estimated from events by `learn.mjs`
- **from sources**: a rule that a source states; its strength in numbers is designed
- **designed**: made for this band and checked by ear and test, no claim about anybody

## Data sets

None of them could be loaded where this was made (the network of the workspace does not reach them), so
**nothing in the repository was learned from recorded musicians yet.** The importers are written after the
published descriptions and tested with small files in those formats.

| id | what, who | year | material, size | terms | what it is good for | uncertain |
| --- | --- | --- | --- | --- | --- | --- |
| GMD | [Groove MIDI Dataset](https://magenta.tensorflow.org/datasets/groove), Google Magenta; 10 drummers on a Roland TD-11 | 2019 | measured MIDI with audio: 13.6 h, 1,150 files, over 22,000 bars | data CC BY 4.0: attribution needed also for numbers made from it | timing, loudness, places of the drums by style | one player against a click: **no interplay**. An electronic kit; styles are unevenly covered |
| JTD | [Jazz Trio Database](https://github.com/HuwCheston/Jazz-Trio-Database), Cheston, Schlichting, Cross, Harrison, TISMIR 7(1), [doi 10.5334/tismir.186](https://doi.org/10.5334/tismir.186); piano, bass, drums of many trios | 2024 | automatic annotation: about 45 h of onsets and beats, piano as MIDI | code MIT; annotations and metadata open; audio only on request and not for passing on | swing, who is ahead of whom, answers, room | onsets come from source separation: which drum and which bass note is not known. File names were taken from the [mirdata loader](https://mirdata.readthedocs.io/en/latest/_modules/mirdata/datasets/jtd.html), partly inferred: check at the first real import |
| WJD | [Weimar Jazz Database](https://jazzomat.hfm-weimar.de/), Jazzomat project, HfM Franz Liszt Weimar; one soloist each | 1925 to 2009 | transcriptions by hand, 456 solos, SQLite ([format](https://jazzomat.hfm-weimar.de/dbformat/dbformat.html)) | ODbL: a database made from it stays under the ODbL. MeloSpySuite is GPL and not used here | length of phrases, pauses, intervals, late beats | the band is not transcribed (only beats, chords, an estimated bass): **no interplay** |
| OWN | `tools/learn/sessions`: ten sessions of eight bars, drums, bass, keys, lead, in two contexts (OWN SHUFFLE, OWN BROKEN) | 2026 | own example, written for this tool | part of this repository | test of the whole way, two learned bands | **nobody played them.** Notes, loudness and timing were set by hand, so the learned timing is that of a score. 40 bars per context |

## Sources in words

| id | musician, band, line-up | phase | source | kind | what was taken | certainty |
| --- | --- | --- | --- | --- | --- | --- |
| SWING | ride players and soloists on well-known jazz recordings | 1950s to 1990s | Friberg, Sundström: Swing Ratios and Ensemble Timing in Jazz Performance, Music Perception 19(3), 2002, [doi 10.1525/mp.2002.19.3.333](https://doi.org/10.1525/mp.2002.19.3.333) | analysis with measurements | long to short eighth about 3.5:1 when slow, near even when fast, 2:1 only in between; soloists swing less than the ride | good for the direction; our line through it is a simplification (`swingRatio`) |
| DOWNBEAT | soloists of the Weimar Jazz Database, listening test | 2022 | Nelias and others: [Downbeat delays are a key component of swing in jazz](https://www.nature.com/articles/s42005-022-00995-z), Communications Physics 5 | analysis, experiment | beats a little late, off-beats together with the rhythm section | good; the amount in our profiles (9 to 12/96 of a 16th) is chosen |
| BASIE | Count Basie Orchestra: Freddie Green guitar, Walter Page bass, Jo Jones drums | from 1937 | freddiegreen.org and the Buttermann thesis (2009) on Green's chords; WBGO on Page | analysis, history | short small chords on all four beats, walking bass, sparse piano | good in words, no numbers |
| EVANSTRIO | Bill Evans piano, Scott LaFaro bass, Paul Motian drums | 1959 to 1961 | Helsley, dissertation, University of North Texas 2016, and other academic work on the trio | analysis | time that is not always stated, three voices that speak | good in words. Which event answers which: not taken from there |
| LAFARO | Scott LaFaro in that trio | 1959 to 1961 | as above | analysis | high counter-lines, broken time | good in words |
| MILESQ | Miles Davis, Wayne Shorter, Herbie Hancock, Ron Carter, Tony Williams | 1965 to 1968 | Keith Waters: The Studio Recordings of the Miles Davis Quintet, Oxford 2011; Garrett Michaelsen on the Plugged Nickel recordings, Music Theory Online | analysis | short motifs that return and change, comping with long rests, drums that react | good in words; the books were not read in full |
| BOOTSY | Bootsy Collins bass, Catfish Collins guitar with James Brown; later Parliament-Funkadelic | 1970 to 1971, later 1970s | interviews: [Guitar World](https://guitarworld.com/features/bootsy-collins-james-brown-said-son-just-slow-down-and-give-me-the-one), [Rolling Stone](https://www.rollingstone.com/music/music-features/bootsy-collins-on-what-james-brown-taught-him-why-he-quit-drugs-204108/), [Tidal](https://tidal.com/magazine/article/qa-bootsy-collins/1-75635) | interview | the first beat is given every time; what else happens is free | the rule is told the same way in several interviews. The guitar, clavinet, horn and riff profiles with this id are our idea of what fits it. The later, freer band is RUBBER ONE: the same rule with more slides, longer notes and rests; how much is designed |
| FUNKBROS | James Jamerson, Funk Brothers | 1960s | Guitar World, a thesis of the University of Colorado, Wikipedia | analysis, overview | chromatic ways, syncopation, ghost notes under the voice | good in words |
| MGS | Booker T. Jones, Steve Cropper, Donald Dunn, Al Jackson | 1962 to 1971 | [interview with Booker T. Jones](https://bestclassicbands.com/booker-t-jones-interview-7-30-19/), [How we made Green Onions](https://www.pressreader.com/usa/the-guardian-usa/20190312/281822875116511) | interview | keep it simple, watch each other not to play too much | good for the attitude; where the notes stand is designed |
| ARETHA | Aretha Franklin voice and piano, Muscle Shoals players, backing voices | from 1967 | [PopMatters](https://popmatters.com/aretha-franklin-heart-and-soul-2650377486.html) on the bass part built from her left hand, [American Routes](https://www.wwno.org/post/american-routes-shortcuts-remembering-aretha-franklin) on her arrangements | history, interview | the voice calls, voices and keys answer, the piano leads the band | good in words. Gospel line-ups themselves were not studied: CHURCH SHUFFLE is designed |
| DILLA | J Dilla (production, not a live band) | about 1995 to 2006 | Dan Charnas: Dilla Time, 2022, through reviews and interviews; Ethan Hein's blog | book, analysis | straight and swung at once, an early snare, hats that stay put | the direction is well described; the amounts are chosen |
| SLYROBBIE | Sly Dunbar, Robbie Shakespeare | from 1970s | [One drop rhythm](https://en.wikipedia.org/wiki/One_drop_rhythm), interviews with Dunbar | overview, interview | beat one empty, kick and rim on three, the bass has the tune | good for the one drop, thin for the duo itself |
| TALLEN | Tony Allen with Fela Kuti, Africa 70 | about 1968 to 1979 | interviews in The Quietus, Modern Drummer, Songlines | interview | four limbs with patterns of their own | good in words, no numbers |
| SON | Cuban son: bass, piano or tres, clave | from 1920s | Sarah Lahasky: [The Downbeat Bites the Dust](https://ojbr.com/11-3.asp), Online Journal of Bass Research 11, 2019; [Tumbao](https://en.wikipedia.org/wiki/Tumbao), [Guajeo](https://en.wikipedia.org/wiki/Guajeo) | analysis, overview | the bass avoids beat one, plays the "and" of two and four; layers that interlock with the clave | good. Brazilian ensembles were **not** studied |
| UR | Underground Resistance and Detroit techno (production) | from about 1989 | [Splice: Detroit techno of the 90s](https://splice.com/blog/the-sound-detroit-techno-90s/), [Attack Magazine on Drexciya](https://www.attackmagazine.com/technique/deconstructed/drexciya-black-sea/) | analysis | a steady kick, syncopated stabs, layers that come and go, small changes over many bars | good for production; nothing about live interplay |
| REPRAZENT | Roni Size, Krust, Die, Suv, Si John bass, Clive Deamer drums | 1997 to 2000 | [Native Instruments: Roni Size on New Forms](https://blog.native-instruments.com/roni-size-on-new-forms/), [Wikipedia](https://en.wikipedia.org/wiki/Roni_Size_%26_Reprazent) | interview, overview | played breaks and double bass under programmed music | only that; the drum patterns are designed |

Asked for and **not** covered: The Roots, D'Angelo's live bands, Brazilian ensembles. There is no profile that claims to be them.

## Origin of every feature

| feature (key in the profile) | built-in profiles with SOURCES | built-in profiles with DESIGNED | learned profiles (MEASURED) |
| --- | --- | --- | --- |
| where notes stand (`grid`, `k s g h o r p c`) | idea from the source, chances designed | designed | measured, pulled to the role |
| swing (`sw8`, `ratio`) | from SWING, line simplified | designed | measured with its tempo |
| late or early (`lag`, `late`, `down`) | direction from DILLA and DOWNBEAT, amount designed | designed | measured per place (`mic`) and part |
| delayed 16ths (`sw16`) | designed | designed | in `mic` |
| accents (`acc`, `vel`) | designed | designed | `acc` and the drums against each other measured |
| looseness (`human`) | designed | designed | measured, if the events have any |
| intervals (`iv`, `steps`), ways into a chord (`appr`, `root`) | direction from BASIE, FUNKBROS, SON, rest designed | designed | measured |
| rests and phrases (`rest`, `notes`, `span`, `breath`) | direction from MILESQ, BASIE, rest designed | designed | measured |
| repeats (`loop`) | designed | designed | measured |
| plans of a line, voicings, fills, `count`, `glide`, `dead`, `strum` | designed | designed | **not** measured: from the closest built-in profile |
| who listens to whom (links of a band) | direction from the sources above, strength designed | designed | measured from synchronous sessions; the step from effect to strength is designed |
| delay of an answer | the next beat, designed | designed | measured and reported, **not** used by the player |

## To learn from the real data later

1. Download the data yourself and read its terms. Keep it outside this repository.
2. `node tools/learn/learn.mjs --gmd DIR --wjd FILE --jtd DIR --report /tmp/report.txt` shows what was read and
   how the profiles do on recordings that were kept back. Add `--max 40` for a first quick look.
3. `--write` puts the profiles into `js/ensemble/learned.js`. They show up under PROFILE (MEASURED) and, with
   synchronous material for three roles or more, as a band under BAND SET.
4. Name the data set, its version and its licence here and in the README before publishing.
