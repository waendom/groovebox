import {PHRASES as A} from './phrases.mjs'; import {PHRASES as B} from './harvard.mjs'; import {sayText} from '../../js/vox/g2p.js'; import {layOut} from '../../js/vox/syllables.js'; import {writeFileSync} from 'node:fs';
const C=`I was walking down the street when I saw the light.
Tell me what you want, and I will give it to you.
We are the ones who never sleep at night.
Is this the end, or is it just the beginning?
Put your hands up in the air and feel the sound.
She told me that the summer would be over soon.
There is a fire burning in my soul tonight.
Where do we go when the music stops?
I can see the stars above the city.
You and I were never meant to be alone.
If you want to dance, then come along with me.
Everybody knows that nothing lasts forever.
He was looking for a reason to believe.
Why did you leave without saying goodbye?
The river runs between the mountains and the sea.
They were singing all the way back home.
It was a beautiful day in the middle of July.
Can you hear the thunder rolling in?
My father used to tell us stories about the war.
Slow down, take a breath, and look at me.
We could be heroes if we only tried.
Nobody told me it would be this hard.
The doctor said he would be fine in the morning.
Turn the volume up and let the bass drop.
Some people say that money makes the world go round.
What are you waiting for?
I have been waiting for a girl like you.
The old man sat on a wooden chair and smiled.
Do you remember the first time we met?
After the storm, the children went outside to play.
This is the story of a boy who could fly.
Dreams are made of silver and gold.
Open your eyes and look at the sky.
A long time ago, there was a king who had no crown.
How many roads must we walk before we rest?
The lights are low and the night is young.
Never give up on the things that you love.
I will follow you into the dark.
Could you please close the window behind you?
Every step I take is a step towards you.`.split('\n');
const all=[...A.filter((_,i)=>![7,8,9,10,11,12].includes(i)),...B,...C]; writeFileSync('texts.json',JSON.stringify(all.map(t=>{const{words}=sayText(t);const syl=layOut(words); const ph=words.map(()=>[]); const st=x=>x.core==='AX'?'AH0':x.core+(x.stress>=1?'1':x.stress?'2':'0'); syl.forEach(x=>ph[x.word].push(...x.on,/^[AEIOU]/.test(x.core)?st(x):x.core,...x.off)); return {t,words:words.map((w,i)=>({w:w.w,phones:ph[i].map(p=>p==='DX'?'T':p),punct:w.punct})),syl};})));
console.log(all.length);
