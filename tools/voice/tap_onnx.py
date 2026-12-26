"""adds an inner value of the graph as an output, without the onnx package (plain protobuf wire format)"""
import sys
def varint(b,i):
    r=s=0
    while True:
        c=b[i]; i+=1; r|=(c&127)<<s; s+=7
        if c<128: return r,i
def enc(n):
    o=bytearray()
    while True:
        c=n&127; n>>=7; o.append(c|(128 if n else 0))
        if not n: return bytes(o)
def fields(b,a,z):
    i=a
    while i<z:
        s=i; k,i=varint(b,i); f,w=k>>3,k&7
        if w==0: v,i=varint(b,i); yield f,w,v,None,s,i
        elif w==2: n,i=varint(b,i); yield f,w,i,i+n,s,i+n; i+=n
        elif w==5: yield f,w,i,i+4,s,i+4; i+=4
        elif w==1: yield f,w,i,i+8,s,i+8; i+=8
src,dst=sys.argv[1:3]; b=open(src,'rb').read()
for f,w,a,z,s,e in fields(b,0,len(b)):
    if f==7: G=(a,z,s,e)
nodes=[]
for f,w,a,z,s,e in fields(b,G[0],G[1]):
    if f==1:
        o=[];t='';i=[]
        for f2,w2,a2,z2,_,_ in fields(b,a,z):
            if f2==1: i.append(b[a2:z2].decode())
            if f2==2: o.append(b[a2:z2].decode())
            if f2==4: t=b[a2:z2].decode()
        nodes.append((t,i,o))
c=[n for n in nodes if n[0]=='Ceil']; print(c)
want=[c[0][2][0]]
def ld(f,x): return enc(f<<3|2)+enc(len(x))+x
def vi(name): # ValueInfoProto {name, type{tensor_type{elem_type=1}}}
    return ld(1,name.encode())+ld(2,ld(1,enc(1<<3|0)+enc(1)))
extra=b''.join(ld(12,vi(n)) for n in want)
g=b[G[0]:G[1]]+extra
open(dst,'wb').write(b[:G[2]]+ld(7,g)+b[G[3]:]); print('ok',want)
