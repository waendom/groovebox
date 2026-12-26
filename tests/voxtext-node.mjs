// From text to syllables: every input gets sounds, no word is skipped or spelled, the known hard cases come out right.
import assert from 'node:assert/strict';
import { readText } from '../js/vox/text.js';
import { guess, lookup, sayText, sayWord } from '../js/vox/g2p.js';
import { layOut, syllablesOf } from '../js/vox/syllables.js';
import { PHONES, bare, ipaOf, isVowel, phonesFrom } from '../js/vox/phones.js';
import { phoneCodes } from '../js/audio/english-words.js';

const words = (t) => readText(t).words.map((w) => w.w).join(' ');
const phones = (t, own) => sayText(t, own).words.map((w) => w.phones.join(' ')).join(' | ');
const flat = (t) => phones(t).replace(/[012]/g, '');

// the format covers every sound of the dictionary
for (const id of new Set(Object.values(phoneCodes).map(bare))) assert.ok(PHONES[id], id);
for (const p of Object.values(PHONES)) { assert.ok(p.min <= p.ms && p.ms <= p.max, p.id + ' length'); assert.equal(typeof p.voiced, 'boolean'); assert.ok(p.noise >= 0 && p.noise <= 1); if (isVowel(p.id)) assert.equal(p.f.length, 3); }
assert.equal(ipaOf(['HH', 'AH0', 'L', 'OW1']), 'həlˈoʊ');

// numbers, years, money, times, short forms, slang
assert.equal(words("It's 24/7 in 1999"), "it's twenty four seven in nineteen ninety nine");
assert.equal(words('808 and 303 at 174bpm'), 'eight oh eight and three oh three at one hundred and seventy four bpm');
assert.equal(words('$3.50, 1st, 22nd, 90s, 3.14, 7:30, 50%'), 'three dollars and fifty cents first twenty second nineties three point one four seven thirty fifty percent');
assert.equal(words('1,250,000 people'), 'one million two hundred and fifty thousand people');
assert.equal(words('gr8 2 c u 2nite, thx'), 'great two c you tonight thanks');
assert.equal(words('Dr. Strange feat. Zoë'), 'doctor strange featuring zoe');
assert.equal(words("don’t rock'n'roll rollin' 'til"), "don't rock'n'roll rollin' till");
assert.deepEqual(readText('Hello, you! Why? Yes').words.map((w) => w.punct), [',', '!', '?', '']);
assert.deepEqual(readText('one line\nnext / third').words.map((w) => w.punct), ['', '/', '/', '']);
assert.equal(readText('I ♥ you 🎉').lost.join(), '🎉');                  // what nobody can say is reported, not swallowed

// known words, contractions, stretched and made up ones
assert.equal(phones('hello'), 'HH AH0 L OW1');
assert.equal(flat("can't won't I'm y'all"), 'K AE N T | W OW N T | AY M | Y AO L');
assert.equal(flat('moonshimmer'), 'M UW N SH IH M ER');
assert.equal(flat('starfall nightcrawler glimmerwood'), 'S T AA R F AO L | N AY T K R AO L ER | G L IH M ER W UH D');
assert.equal(flat('sha-ba-da-doo'), 'SH AA | B AA | D AA | D UW');
assert.equal(flat('aaaaah ooooh mmmm shhh'), 'AA | UW | M | SH');
assert.deepEqual([sayWord('soooo').phones.join(' '), sayWord('soooo').hold], ['S OW1', 3]);
assert.equal(flat('beautifuuuul').split(' ').at(-1), 'L');
assert.ok(sayWord('looooove').hold >= 4 && flat('looooove') === 'L AH V');
assert.equal(flat('Zoravellian'), 'Z AO R AH V EH L IY AH N');
assert.equal(sayText('Zoravellian').unsure.join(), 'zoravellian');
assert.equal(flat('supercalifragilisticexpialidocious'), 'S UW P ER K AE L AH F R AE JH AH L IH S T IH K EH K S P IY AE L AH D OW SH AH S');
// letters are spelled only where people do
assert.equal(sayText('The DJ of the USA').words.filter((w) => w.how === 'letters').length, 5);
assert.ok(sayText('NEVER EVER').words.every((w) => w.how !== 'letters'));
assert.equal(readText('I NEVER said it').words[1].loud, true);

// whatever is typed gets something that can sound
for (const t of ['xyz', 'qwrtz', 'pfft', 'krk', 'zzz', 'b', 'hmmmm', 'grrrr', 'Krzysztof', 'Nguyễn', 'Björk', 'привет', 'brzęczyszczykiewicz', 'aeiou', 'thththth', "'''a", 'x9z', 'llanfairpwllgwyngyll', 'ß', 'ooo', 'A', "o'clock", 'skrrrrrt', 'yeeeeeeah', 'nooooooo', 'pneumonoultramicroscopicsilicovolcanoconiosis']) {
  const { words: w } = sayText(t); assert.ok(w.length, t);
  for (const x of w) { assert.ok(x.phones.length, t); for (const p of x.phones) assert.ok(PHONES[bare(p)], `${t}: ${p}`); const s = syllablesOf(x.phones); assert.ok(s.every((y) => PHONES[y.core].hold > 0 || PHONES[y.core].type === 'stop'), t); assert.equal(s.flatMap((y) => [...y.on, y.core, ...y.off]).length, x.phones.length, t); }
}
// random letters never throw and never come out empty
let seed = 7; const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
for (let i = 0; i < 400; i++) { const w = Array.from({ length: 1 + rnd(14) }, () => 'abcdefghijklmnopqrstuvwxyz'[rnd(26)]).join(''); assert.ok(layOut(sayText(w).words).length, w); }

// the learned guess, on words it was not trained on (held-out part of the dictionary is measured in tools/voice)
for (const [w, p] of [['blorping', 'B L AO R P IH NG'], ['flimsy', 'F L IH M Z IY'], ['strandful', 'S T R AE N D F AH L']]) assert.equal(guess(w).map(bare).join(' '), p, w);
assert.ok(lookup('the') && !lookup('zoravellian'));

// one's own pronunciation wins, everywhere the word stands; nonsense is refused
const own = { zoravellian: 'Z OW1 R AH0 V EH2 L Y AH0 N' };
assert.equal(phones('Oh Zoravellian, ZORAVELLIAN', own), 'OW1 | Z OW1 R AH0 V EH2 L Y AH0 N | Z OW1 R AH0 V EH2 L Y AH0 N');
assert.equal(phonesFrom('HH QX'), null); assert.deepEqual(phonesFrom('hh ow'), ['HH', 'OW1']);
assert.equal(phones('[HH AY1] there'), 'HH AY1 | DH EH1 R');

// syllables: as many as people count, a stress in every full word, onsets English allows
const count = (t) => layOut(sayText(t).words).length;
for (const [t, n] of [['Hello, how are you today?', 7], ['I feel alive.', 4], ['Under the midnight sky.', 6], ['Let the rhythm carry me.', 7], ['Take me somewhere I have never been.', 9], ['Through the rain and through the fire.', 8], ['Supercalifragilisticexpialidocious.', 14], ['Zoravellian.', 5], ['Moonshimmer.', 3], ['Aaaaaah.', 1], ['Sha-ba-da-doo.', 4], ['extraordinary', 6]]) assert.equal(count(t), n, t);
const syl = (t, o) => layOut(sayText(t).words, o).map((s) => [...s.on, s.core, ...s.off].join('') + (s.stress >= 1 ? "'" : '')).join(' ');
assert.equal(syl('extra strong'), "EHKS' TRAX STRAONG'");
assert.equal(syl('water, get it'), "WAO' DXER GEHDX' IHT'");                 // tapped T, inside a word and across
assert.equal(syl('feel alive', { sung: true }), "FIY' LAX LAYV'");            // sung: the L moves over
assert.equal(syl('the end of the song'), "DHIY EHND' AXV DHAX SAONG'");
assert.equal(layOut(sayText('I said NEVER').words)[2].stress, 1.4);
console.log('Text, numbers, slang, unknown words, own pronunciations, syllables and stress passed');
