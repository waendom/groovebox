// phase.mjs ROOT → lf.json, the loudness and phase of the model pulse, for phase.py. ROOT: a checkout of 33d8585 or before; later
// states take the phase of a mouth's minimum phase answer out of the table (js/vox/tract.js, `pulses`).
import { writeFileSync } from 'node:fs'; const { pulses, RD } = await import(`${process.argv[2]}/js/vox/tract.js`), p = pulses(); writeFileSync('lf.json', JSON.stringify({ rd: Array.from(RD), mag: Array.from(p.mag), pha: Array.from(p.pha) }));
