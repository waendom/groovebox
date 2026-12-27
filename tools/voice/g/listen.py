"""listen.py F_DIR G_DIR V6_DIR F_SONG.wav G_SONG.wav OUT: the listening files. Every slot at one loudness, dry, nothing added but gain and 8 ms at the cuts. Order and times: OUT/Hoerplan.txt"""
import sys,os,glob,subprocess,numpy as np; from scipy.io import wavfile; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE)); from loud import lufs; from balance import held,S,NM,rd
F,G,V6,SF,SG,OUT=sys.argv[1:7]; os.makedirs(OUT,exist_ok=True); SR=48000; T=-23.; plan=[]
def fade(x,ms=8): n=int(ms*48); x=x.copy(); w=np.linspace(0,1,n)[:,None] if x.ndim>1 else np.linspace(0,1,n); x[:n]*=w; x[-n:]*=w[::-1]; return x
def level(x): m=x if x.ndim==1 else x.mean(1); y=x*10**((T-lufs(m))/20); p=np.abs(y).max(); return y if p<.98 else y*.98/p
def trim(x,pre=.06,post=.12): e=np.convolve(np.abs(x),np.ones(480)/480,'same'); on=np.flatnonzero(e>e.max()*.02); return x[max(0,on[0]-int(pre*SR)):on[-1]+int(post*SR)]
def write(name,slots,note): # slots: [(what, sound, silence after)]
    o=[];t=0; plan.append(f'\n{name}\n{note}'); 
    for w,x,g in slots: x=fade(level(x)); plan.append(f'  {int(t//60)}:{t%60:04.1f}  {w}'); o+=[x,np.zeros((int(g*SR),)+x.shape[1:])]; t+=len(x)/SR+g
    y=np.concatenate(o); wavfile.write(f'{OUT}/{name}',SR,np.round(np.clip(y,-1,1)*32767).astype('<i2')); print(name,round(t,1),'s')
# 1 the singer's own note, then F, then G
sl=[]; VN=dict(a='A',e='E',i='I',o='O',u='U'); NN=lambda n:'C C# D D# E F F# G G# A A# B'.split()[n%12]+str(n//12-1)
for i,s in enumerate(S):
    H=[(v,n,x) for v in 'aiuoe' for n,x in held(s,v) if len(x)>SR*.95]; pick=[]; 
    for n in ((60,72,77) if s[0]=='f' else (48,60,65)):
        c=[h for h in H if h[1]==n and h[0] not in [p[0] for p in pick]] or [h for h in H if h[1]==n]
        if c: pick.append(c[0])
    for v,n,x in pick:
        L=min(len(x),int(1.5*SR)); a=(len(x)-L)//2; mid=lambda y:(lambda t:t[int(.5*SR):int(.5*SR)+L])(trim(y)); sl+=[(f'{NM[i]}, {VN[v]} auf {NN(n)}: Mensch',x[a:a+L],.12),('F',mid(rd(f'{F}/{i}_vowel_{v}_{n}.f32')),.12),('G',mid(rd(f'{G}/{i}_vowel_{v}_{n}.f32')),.6)]
write('SINGER-G-1-Mensch-F-G.wav',sl,'Gehaltene Vokale: der echte Sänger aus VocalSet, dann F, dann G, gleicher Ton')
# 2 the sentence, 3 new lines, 4 held notes
ab=lambda i,f,g1=.35,g2=.9:[(f'{NM[i]} F',trim(rd(f'{F}/{i}_{f}.f32')),g1),('G',trim(rd(f'{G}/{i}_{f}.f32')),g2)]
write('SINGER-G-2-Satz-F-G.wav',[x for i in range(6) for x in ab(i,'line_sentence')],'„Take me somewhere I have never been.“ Jede Stimme erst F, dann G')
LN=dict(clusters='Cold streets twist through the frost, and strangers drift past.',diphthongs='My mind is open wide, no doubt, no noise outside.',nasals='Moonlight is humming along in an empty morning.',fast='Quick as a spark I am running and jumping and catching the beat.')
write('SINGER-G-3-Neue-Zeilen-F-G.wav',[(f'„{LN[k]}“ {w}' if w.endswith(' F') else w,x,g) for k,vs in (('clusters',(0,2,5)),('diphthongs',(1,3,4)),('nasals',(0,4,5)),('fast',(1,2,3))) for i in vs for w,x,g in ab(i,'line_'+k)],'Neue Zeilen, für keine Version angepasst')
write('SINGER-G-4-Lange-Toene-F-G.wav',[x for i in range(6) for x in ab(i,'held_'+'aoiaoi'[i],.3,.8)],'Gehaltene Vokale, 9 Sekunden, erst F, dann G')
# 5 the same song
def st(f): r,x=wavfile.read(f); return x.astype(float)/32768
write('SINGER-G-5-Im-Song-F-G.wav',[('F: derselbe Song',st(SF),.8),('G',st(SG),.2)],'Dasselbe Stück aus der App, nur die Stimme ist anders (mit den Effekten des Songs)')
# 6 what each architecture keeps
v=lambda n:np.load(f'{V6}/{n}.npy').astype(float); h=[x for n,x in held('f8','a') if n==72][0][:int(3*SR)]
mid3=lambda y:trim(y)[int(.45*SR):int(.45*SR)+len(h)]
write('SINGER-G-6-Rekonstruktion.wav',[('Satz: 1 Aufnahme (Kathleen, CC0)',v('sentence_1human'),.4),('2 dieselben Messwerte durch den Klangkern von F',v('sentence_2F'),.4),('3 durch den Klangkern von G',v('sentence_3G'),.4),('4a F spricht dieselben Laute zu denselben Zeiten und Tonhöhen',v('sentence_4F'),.4),('4b G',v('sentence_4G'),1.),('Gesungenes A, C5: 1 Aufnahme (VocalSet f8)',v('vowel_1human'),.3),('2 Klangkern F',v('vowel_2F'),.3),('3 Klangkern G',v('vowel_3G'),.3),('4a F singt es selbst',mid3(rd(f'{F}/1_vowel_a_72.f32')),.3),('4b G singt es selbst',mid3(rd(f'{G}/1_vowel_a_72.f32')),.5)],'Was bleibt vom Menschen übrig, wenn man ihn misst und wieder aufbaut?')
os.makedirs(OUT+'/einzeln',exist_ok=True)
for d,k in ((F,'F'),(G,'G')):
    for i in range(6):
        for f in ['line_'+x for x in ('sentence','clusters','diphthongs','nasals','fast')]+['held_'+'aoiaoi'[i]]:
            y=level(trim(rd(f'{d}/{i}_{f}.f32'))); subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar','48000','-ac','1','-i','-','-c:a','flac','-sample_fmt','s32','-bits_per_raw_sample','24',f"{OUT}/einzeln/{NM[i].replace(' ','-')}_{f.split('_')[1] if f[0]=='l' else 'gehalten'}_{k}.flac"],input=y.astype('<f8').tobytes())
open(OUT+'/Hoerplan.txt','w').write('SINGER, Version F gegen Version G. Alles trocken und gleich laut (-23 LUFS), nur Datei 5 enthält die Effekte des Songs.\n'+'\n'.join(plan)+'\n\nAufnahmen echter Stimmen: VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0, geschnitten und in der Lautstärke angeglichen. Kathleen (rhasspy/dataset-voice-kathleen), CC0.\n')
