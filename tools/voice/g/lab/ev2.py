"""sound makers on measured data and on what the mouth model says; mouths with one sound maker"""
from evalvoc import *; from evalac import predict; import sys
R={}; m,o=load_(sys.argv[1]); V_=sys.argv[2:]
for i,(d,a,b) in enumerate(tests()):
    E,N,V=predict(m,o['S'],d,a,b,seed=i); g=d['g'][a:b]; put(R,'plain',i,through(None,None,E,N,V,g))
    for f in V_: p,q=load_(f); put(R,'mouth>'+f,i,through(p,q['S'],E,N,V,g)); put(R,'measured>'+f,i,through(p,q['S'],d['E'][a:b],d['N'][a:b],d['V'][a:b],g))
table(R)
