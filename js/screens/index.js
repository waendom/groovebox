import { step } from './step.js';
import { macros, macro, macropre } from './macros.js';
import { song, chain, phrase, fxhelp } from './tracker.js';
import { inst, cables, module, voice, presets, samples } from './instrument.js';
import { pads } from './drums.js';
import { fx, fxlist, mixer } from './fx.js';
import { project, projects } from './project.js';
import { exporter } from './export.js';
import { mods } from './mods.js';
import { phtools } from './tools.js';
import { turing } from './turing.js';
import { skip } from './skipback.js';

import { table } from './table.js';
import { env } from './envelope.js';
import { cuts } from './cuts.js';
import { smpedit } from './smpedit.js';
import { groove } from './groove.js';
export const SCREENS = { step, macros, macro, macropre, cuts, smpedit, groove, env, pads, song, chain, phrase, fxhelp, inst, cables, module, voice, presets, samples, mods, fx, fxlist, mixer, project, projects, export: exporter, phtools, turing, skip, table };
