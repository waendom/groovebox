# report.json + README_template.md -> js/audio/drum/README.md
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import json,statistics as S
R=json.load(open(HERE+'/report.json')); K=['kick','snare','tom','hat','cymbal','clap','skin','wood','metal','shaker']
f=lambda v:'-' if v is None else '%.1f'%v
rows=['| Kind | Real drums: name, distance (two takes of the same drum) | Machines |','| --- | --- | --- |']
for k in K:
    c=[]
    for m in (False,True):
        q=[r for r in R if r['kind']==k and r['mach']==m]; names=[]; 
        for r in q:
            if r['name'] not in names: names.append(r['name'])
        t=[]
        for n in names:
            w=[r for r in q if r['name']==n]; d=S.mean(r['d'] for r in w); z=[r['d0'] for r in w if r['d0'] is not None]
            t.append('%s %s%s'%(n,f(d),' (%s)'%f(S.mean(z)) if z and not m else ''))
        c.append(', '.join(t) or '-')
    rows.append('| %s | %s | %s |'%(k.upper(),c[0],c[1]))
md=lambda v:S.median(v)
real=[r for r in R if not r['mach']]; ma=[r for r in R if r['mach']]
num=dict(real=f(md([r['d'] for r in real])),takes=f(md([r['d0'] for r in real if r['d0'] is not None])),ma=f(md([r['d'] for r in ma])),n=len(R))
s=open(HERE+'/README_template.md').read()
for k,v in num.items(): s=s.replace('{%s}'%k,str(v))
s=s.replace('{table}','\n'.join(rows)); open(HERE+'/../../js/audio/drum/README.md','w').write(s); print(num)
