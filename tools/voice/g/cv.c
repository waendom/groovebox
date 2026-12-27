// 2-d convolution for the judges, channels last, without unfolding the picture: x [H][W][C] padded, w [kh][kw*C][D]
#include <string.h>
#include <stdlib.h>
#define V 16
typedef float v __attribute__((vector_size(64),aligned(4)));
#define NP 4
static inline v set(float a){return a-(v){};}
#define CORE(ND) static void f##ND(const float*x,const float*w,const float*b,float*y,int H,int Wd,int C,int kh,int kw,int sh,int sw,int oh,int ow){ const int n=kw*C,D=ND*V; \
 for(int i=0;i<oh;i++) for(int j=0;j<ow;){ int m=ow-j<NP?ow-j:NP; v a[NP][ND]; for(int p=0;p<m;p++) for(int d=0;d<ND;d++) a[p][d]=*(v*)(b+d*V); \
  if(m==NP){ v a0[ND],a1[ND],a2[ND],a3[ND]; for(int d=0;d<ND;d++) a0[d]=a1[d]=a2[d]=a3[d]=a[0][d]; \
   for(int r=0;r<kh;r++){ const float*q=x+((size_t)(i*sh+r)*Wd+j*sw)*C,*W=w+(size_t)r*n*D; const int s=sw*C; for(int k=0;k<n;k++,W+=D){ v A=set(q[k]),B=set(q[k+s]),E=set(q[k+2*s]),F=set(q[k+3*s]); for(int d=0;d<ND;d++){ v z=*(v*)(W+d*V); a0[d]+=A*z; a1[d]+=B*z; a2[d]+=E*z; a3[d]+=F*z; } } } \
   for(int d=0;d<ND;d++){ float*o=y+((size_t)i*ow+j)*D+d*V; *(v*)o=a0[d]; *(v*)(o+D)=a1[d]; *(v*)(o+2*D)=a2[d]; *(v*)(o+3*D)=a3[d]; } } \
  else for(int p=0;p<m;p++){ for(int r=0;r<kh;r++){ const float*q=x+((size_t)(i*sh+r)*Wd+(j+p)*sw)*C,*W=w+(size_t)r*n*D; for(int k=0;k<n;k++,W+=D){ v A=set(q[k]); for(int d=0;d<ND;d++) a[p][d]+=A**(v*)(W+d*V); } } for(int d=0;d<ND;d++) *(v*)(y+((size_t)i*ow+j+p)*D+d*V)=a[p][d]; } \
  j+=m; } } \
 static void g##ND(const float*x,const float*g,float*gw,int H,int Wd,int C,int kh,int kw,int sh,int sw,int oh,int ow){ const int n=kw*C,D=ND*V; \
 for(int i=0;i<oh;i++) for(int j=0;j<ow;){ int m=ow-j<NP?1:NP; const float*G=g+((size_t)i*ow+j)*D; for(int r=0;r<kh;r++){ const float*q=x+((size_t)(i*sh+r)*Wd+j*sw)*C; float*W=gw+(size_t)r*n*D; const int s=sw*C; \
   if(m==NP) for(int k=0;k<n;k++,W+=D){ v A=set(q[k]),B=set(q[k+s]),E=set(q[k+2*s]),F=set(q[k+3*s]); for(int d=0;d<ND;d++) *(v*)(W+d*V)+=A**(v*)(G+d*V)+B**(v*)(G+D+d*V)+E**(v*)(G+2*D+d*V)+F**(v*)(G+3*D+d*V); } \
   else for(int k=0;k<n;k++,W+=D){ v A=set(q[k]); for(int d=0;d<ND;d++) *(v*)(W+d*V)+=A**(v*)(G+d*V); } } j+=m; } }
CORE(1) CORE(2) CORE(3) CORE(4)
void fwd(const float*x,const float*w,const float*b,float*y,int B,int H,int Wd,int C,int kh,int kw,int sh,int sw,int oh,int ow,int D){ for(int q=0;q<B;q++){ const float*X=x+(size_t)q*H*Wd*C; float*Y=y+(size_t)q*oh*ow*D; (D==16?f1:D==32?f2:D==48?f3:f4)(X,w,b,Y,H,Wd,C,kh,kw,sh,sw,oh,ow);} }
void gw(const float*x,const float*g,float*G,int B,int H,int Wd,int C,int kh,int kw,int sh,int sw,int oh,int ow,int D){ for(int q=0;q<B;q++) (D==16?g1:D==32?g2:D==48?g3:g4)(x+(size_t)q*H*Wd*C,g+(size_t)q*oh*ow*D,G,H,Wd,C,kh,kw,sh,sw,oh,ow); }
void gx(float*x,const float*g,const float*w,int B,int H,int Wd,int C,int kh,int kw,int sh,int sw,int oh,int ow,int D){ // the weights turned round, so that the inner loop runs along the picture
  const int n=kw*C; float*T=aligned_alloc(64,(sizeof(float)*kh*D*n+63)/64*64); for(int r=0;r<kh;r++) for(int k=0;k<n;k++) for(int d=0;d<D;d++) T[((size_t)r*D+d)*n+k]=w[((size_t)r*n+k)*D+d];
  for(int q=0;q<B;q++) for(int i=0;i<oh;i++) for(int j=0;j<ow;j++){ const float*G=g+(((size_t)q*oh+i)*ow+j)*D; for(int r=0;r<kh;r++){ float*restrict X=x+(((size_t)q*H+i*sh+r)*Wd+j*sw)*C; const float*W=T+(size_t)r*D*n;
    for(int d=0;d<D;d+=8,W+=8*n){ const float a=G[d],b=G[d+1],c=G[d+2],e=G[d+3],f=G[d+4],h=G[d+5],l=G[d+6],m=G[d+7]; for(int k=0;k<n;k++) X[k]+=a*W[k]+b*W[k+n]+c*W[k+2*n]+e*W[k+3*n]+f*W[k+4*n]+h*W[k+5*n]+l*W[k+6*n]+m*W[k+7*n]; } } }
  free(T); }
