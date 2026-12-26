import json, sys
from PIL import Image, ImageDraw, ImageFont
d=json.load(open(sys.argv[1])); out=sys.argv[2]; per=int(sys.argv[3]) if len(sys.argv)>3 else 16
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',11)
col={'DRUMS':(60,60,60),'PERC':(110,90,60),'BASS':(20,80,170),'KEYS':(190,90,20),'GUITAR':(150,130,20),'LEAD':(190,20,60),'WINDS':(130,30,160),'PAD':(90,150,120),'STRINGS':(90,150,120),'ARP':(60,150,190),'TEXTURE':(120,120,170)}
W=1700; X0=70; sw=(W-X0-10)/(per*16)
order=['LEAD','WINDS','KEYS','GUITAR','ARP','PAD','STRINGS','TEXTURE','BASS','PERC','DRUMS']
roles=[r for r in order if r in d['roles']]
lh={r:(70 if r in('DRUMS','PERC') else 62) for r in roles}
H1=sum(lh.values())+34
rows=(d['bars']+per-1)//per
im=Image.new('RGB',(W,H1*rows+6),'white'); g=ImageDraw.Draw(im)
rng={}
for n in d['notes']:
    r=n[1]; a=rng.setdefault(r,[999,0]); a[0]=min(a[0],n[3]); a[1]=max(a[1],n[3])
for row in range(rows):
    y=row*H1+20; tops={}
    for r in roles: tops[r]=y; y+=lh[r]
    for b in range(per):
        bar=row*per+b; x=X0+b*16*sw
        if bar<len(d['st']) and d['st'][bar]:
            s=d['st'][bar]
            g.rectangle([x,row*H1+18-14*s['t'],x+16*sw-1,row*H1+18],fill=(255,int(230-150*s['t']),int(190-170*s['t'])))
            g.text((x+3,row*H1+4),f"{bar+1} {s['letter']}{s['nth']+1} {(s['front'] or '-')}",fill=(0,0,0),font=F)
            if s['fill']:
                fx=x+s['fill'][1]*sw; g.rectangle([fx,row*H1+20,x+16*sw,row*H1+H1-14],fill=(238,238,250))
            for t in s['turns']:
                g.rectangle([x+t[2]*sw,tops[t[0]],x+16*sw,tops[t[0]]+lh[t[0]]-3],fill=(255,243,190))
            for o in s['out']:
                if o in tops: g.rectangle([x,tops[o],x+16*sw,tops[o]+lh[o]-3],fill=(235,235,235))
        g.line([x,row*H1+18,x,row*H1+H1-14],fill=(150,150,150) if bar%4==0 else (215,215,215))
    for r in roles:
        g.text((2,tops[r]+20),r,fill=col[r],font=F); g.line([X0,tops[r]+lh[r]-1,W,tops[r]+lh[r]-1],fill=(230,230,230))
    names={}
    for at,r,_,n,v,ln,kit,nm,why in d['notes']:
        if at//(16*per)!=row: continue
        x=X0+(at-row*per*16)*sw; a,b=rng[r]; h=lh[r]-8
        yy=tops[r]+h-(n-a)/max(1,b-a)*(h-4)
        c=tuple(int(255-(255-k)*(.35+.65*min(1,v))) for k in col[r])
        if kit: g.rectangle([x,yy,x+max(2,sw*.7),yy+3],fill=c)
        else: g.rectangle([x,yy,x+max(2,sw*min(ln,16*per)-1),yy+3],fill=c)
im.save(out)
