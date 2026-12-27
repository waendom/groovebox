// What can be turned while the SINGER sounds, 0 to 1, by name. Nothing heavy here: pages draw with it.
/** Centre or rest value of each. express.js feeds them from the singer's habits, the mood and the knobs. */
export const CONTROLS = { tension: 0.42, breath: 0.25, power: 0.6, rough: 0, bright: 0.5, size: 0.5, register: 0, vib: 0.35, vibrate: 0.5, vibdelay: 0.35, drift: 0.4, scoop: 0.2, fall: 0, port: 0.35 };
export const CONTROL_KEYS = Object.keys(CONTROLS);
/** What a voice can be told (core.js `command`). Here and not there, because the page sends them and must not fetch the voice for that. */
export const START = 1, JOIN = 2, END = 3, AGAIN = 4, TIED = 5;
