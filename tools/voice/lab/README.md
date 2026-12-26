# Tried on the way

Scripts from the making of SINGER that no step needs any more, kept so that every result can be looked into. As they were written,
short and without checks; only the paths are new. Run them in the folder of the training (`tools/voice/README.md`, with `dl/`,
`dia/`, `out/`). None of them writes into `js/`.

| Scripts | What for |
| --- | --- |
| `speakers`, `rhotic`, `pick` | Which of the 109 speakers of the model are clear and speak an r: 103 and 27 |
| `extract`, `analyse_s`, `choose`, `units`, `pack`, `pack_hi`, `run.sh`, `peek`, `dbg` | The first voice, joined from recorded pairs of sounds. Given up: 14.5 % wrong letters against 5.2 % for the network |
| `copy`, `vcopy`, `swap`, `swapc`, `swapflat`, `swapdrift` | Where clarity gets lost: the voice of `core.js` with the shapes, pitch or lengths of the original, one at a time |
| `prosody`, `fitdur`, `fitdur2`, `natlen` | How long sounds last (became `fit_lengths.py`) |
| `cmp`, `cmpd`, `cmpp`, `cmpnet`, `labels`, `spec` | Shapes of the voice beside those of the original, in numbers and as pictures |
| `score`, `sscore`, `vscore`, `hfit`, `refh`, `base_speech`, `page` | The recogniser on test phrases, sung lines, Harvard sentences, the original, VOCODER, the app |
| `abl2`, `abl.sh`, `absw.sh`, `all6.sh`, `sweep.sh`, `sw1.sh` | One setting after the other. `clarity.sh` uses `abl2`, `hfit`, `all6.sh` and `vscore` |
