// The voices of older songs (VOCAL: the choir and the solo voices made from recordings) for the ACOUSTIC engine. A module of its
// own, because its recordings are 10 MB and no guitar needs them: Engine.loadVocal fetches it when a song has such a voice.
import { MODELS } from './models.js';
import { vocal } from './vocal.js';

MODELS.vocal = vocal;
