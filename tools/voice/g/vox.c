// The arithmetic of the SINGER's two networks and of the sound itself, for WebAssembly (build.sh makes js/vox/wasm.js).
// No library: a bump allocator, vectors of four, one FFT. The same file is compiled with and without SIMD.
typedef unsigned int u32; typedef unsigned char u8;
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif
#define EXPORT(n) __attribute__((export_name(#n))) n
#define VEC 4
typedef float v4 __attribute__((vector_size(16))); typedef float v4u __attribute__((vector_size(16), aligned(4)));
extern u8 __heap_base; static u32 top = 0;
u32 EXPORT(alloc)(u32 bytes) { if (!top) top = ((u32)&__heap_base + 63) & ~63u; u32 p = top; top = (top + bytes + 63) & ~63u; u32 have = __builtin_wasm_memory_size(0) << 16; if (top > have) if ((int)__builtin_wasm_memory_grow(0, ((top - have) >> 16) + 4) < 0) return 0; return p; }
u32 EXPORT(mark)(void) { return top; }
void EXPORT(back)(u32 p) { top = p; }
static float expo(float x) { if (x < -80.f) return 0.f; if (x > 40.f) x = 40.f; float y = x * 1.44269504f; int i = (int)(y < 0 ? y - 1.f : y); float f = (y - i) * 0.69314718f; union { int i; float f; } u = { (i + 127) << 23 }; return u.f * (1.f + f * (1.f + f * (0.5f + f * (0.16666667f + f * (0.04166667f + f * (0.00833333f + f * 0.00138889f)))))); }
static float sq(float x) { return __builtin_sqrtf(x); }
/* out = b + x · W, W by rows (one row for each input) */
static void mv(const float *x, const float *W, const float *b, float *o, int ni, int no) {
  for (int j = 0; j < no; j++) o[j] = b[j]; int i = 0;
  for (; i + 4 <= ni; i += 4) { const float *p = W + i * no, *q = p + no, *r = q + no, *s = r + no; const float A = x[i], B = x[i + 1], C = x[i + 2], D = x[i + 3]; if (A == 0.f && B == 0.f && C == 0.f && D == 0.f) continue; v4 a = { A, A, A, A }, c = { B, B, B, B }, d = { C, C, C, C }, e = { D, D, D, D }; int j = 0;
    for (; j + 4 <= no; j += 4) *(v4u *)(o + j) += a * *(v4u *)(p + j) + c * *(v4u *)(q + j) + d * *(v4u *)(r + j) + e * *(v4u *)(s + j);
    for (; j < no; j++) o[j] += A * p[j] + B * q[j] + C * r[j] + D * s[j]; }
  for (; i < ni; i++) for (int j = 0; j < no; j++) o[j] += x[i] * W[i * no + j];
}
/* The weights are whole numbers of 8 bits, as the training wrote them, with a scale for each column: a quarter of the memory
   of floats to walk through for every frame, which is what a phone waits for. kernel.js `packed` lays them out one after the
   other: scales [nc], rows [ni] of nc bytes, offsets [nc]; nc: columns, filled up to a multiple of 8. x is brought to 16 bits.
   Sums of whole numbers: the same on every device. Two ways of laying the rows, by what the processor does best (intel):
   0: row by row, sums of long products (ARM); 1: the rows in pairs, a0 b0 a1 b1 .., one instruction for two of them (x86). */
static int PAIRS = 0;
void EXPORT(layout)(int pairs) { PAIRS = pairs; }
/* NaN out of nothing has its sign set on x86 only */
int __attribute__((optnone)) EXPORT(intel)(volatile float zero) { volatile union { float f; int i; } u; u.f = zero / zero; return u.i < 0; }
/* o [nc] = offsets + x · W; returns what lies behind these weights */
static const float *__attribute__((noinline)) mq(const float *x, const float *w, float *o, int ni, int no) {
  static short xi[264] __attribute__((aligned(16))); static float xs[264] __attribute__((aligned(16))); static int acc[704] __attribute__((aligned(16))); const int nc = (no + 7) & ~7, n2 = (ni + 1) & ~1; const float *sc = w; const signed char *q = (const signed char *)(w + nc); const float *b = (const float *)(q + n2 * nc);
  const int n8 = (ni + 7) & ~7; for (int i = 0; i < ni; i++) xs[i] = x[i]; for (int i = ni; i < n8; i++) xs[i] = 0; float top = 0;
#ifdef __wasm_simd128__
  { v128_t t = wasm_f32x4_splat(0.f); for (int i = 0; i < n8; i += 4) t = wasm_f32x4_pmax(t, wasm_f32x4_abs(wasm_v128_load(xs + i))); float v[4]; wasm_v128_store(v, t); for (int i = 0; i < 4; i++) if (v[i] > top) top = v[i]; }
#else
  for (int i = 0; i < ni; i++) { float a = xs[i] < 0 ? -xs[i] : xs[i]; if (a > top) top = a; }
#endif
  if (!(top > 1e-20f)) { for (int j = 0; j < nc; j++) o[j] = b[j]; return b + nc; }
  const float up = 32767.f / top, down = top / 32767.f;
#ifdef __wasm_simd128__
  { const v128_t u = wasm_f32x4_splat(up); for (int i = 0; i < n8; i += 8) wasm_v128_store(xi + i, wasm_i16x8_narrow_i32x4(wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(xs + i), u))), wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(xs + i + 4), u))))); }
#else
  for (int i = 0; i < n8; i++) xi[i] = (short)__builtin_rintf(xs[i] * up);
#endif
  for (int j = 0; j < nc; j++) acc[j] = 0; int i = 0;
#ifdef __wasm_simd128__
  if (PAIRS) {
#define DOT(R, X) wasm_i32x4_dot_i16x8(wasm_i16x8_load8x8(R + 2 * j), X)
    for (; i + 8 <= n2; i += 8) { v128_t p[4]; for (int k = 0; k < 4; k++) p[k] = wasm_i32x4_splat((xi[i + 2 * k] & 0xffff) | (xi[i + 2 * k + 1] << 16)); const v128_t A = p[0], B = p[1], C = p[2], D = p[3];
      const signed char *r0 = q + i * nc, *r1 = r0 + 2 * nc, *r2 = r1 + 2 * nc, *r3 = r2 + 2 * nc;
      for (int j = 0; j < nc; j += 4) wasm_v128_store(acc + j, wasm_i32x4_add(wasm_v128_load(acc + j), wasm_i32x4_add(wasm_i32x4_add(DOT(r0, A), DOT(r1, B)), wasm_i32x4_add(DOT(r2, C), DOT(r3, D))))); }
    for (; i < n2; i += 2) { const v128_t A = wasm_i32x4_splat((xi[i] & 0xffff) | (xi[i + 1] << 16)); const signed char *r0 = q + i * nc; for (int j = 0; j < nc; j += 4) wasm_v128_store(acc + j, wasm_i32x4_add(wasm_v128_load(acc + j), DOT(r0, A))); }
  } else {
#define LO(Y, X) wasm_i32x4_extmul_low_i16x8(Y, X)
#define HI(Y, X) wasm_i32x4_extmul_high_i16x8(Y, X)
    for (; i + 4 <= n2; i += 4) { const v128_t A = wasm_i16x8_splat(xi[i]), B = wasm_i16x8_splat(xi[i + 1]), C = wasm_i16x8_splat(xi[i + 2]), D = wasm_i16x8_splat(xi[i + 3]); const signed char *r0 = q + i * nc, *r1 = r0 + nc, *r2 = r1 + nc, *r3 = r2 + nc;
      for (int j = 0; j < nc; j += 8) { const v128_t a = wasm_i16x8_load8x8(r0 + j), b = wasm_i16x8_load8x8(r1 + j), c = wasm_i16x8_load8x8(r2 + j), d = wasm_i16x8_load8x8(r3 + j);
        wasm_v128_store(acc + j, wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_add(wasm_v128_load(acc + j), LO(a, A)), LO(b, B)), LO(c, C)), LO(d, D)));
        wasm_v128_store(acc + j + 4, wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_add(wasm_v128_load(acc + j + 4), HI(a, A)), HI(b, B)), HI(c, C)), HI(d, D))); } }
    for (; i < n2; i++) { const v128_t A = wasm_i16x8_splat(xi[i]); const signed char *r0 = q + i * nc; for (int j = 0; j < nc; j += 8) { const v128_t a = wasm_i16x8_load8x8(r0 + j); wasm_v128_store(acc + j, wasm_i32x4_add(wasm_v128_load(acc + j), LO(a, A))); wasm_v128_store(acc + j + 4, wasm_i32x4_add(wasm_v128_load(acc + j + 4), HI(a, A))); } }
  }
  { v128_t d = wasm_f32x4_splat(down); for (int j = 0; j < nc; j += 4) wasm_v128_store(o + j, wasm_f32x4_add(wasm_v128_load(b + j), wasm_f32x4_mul(wasm_f32x4_mul(wasm_f32x4_convert_i32x4(wasm_v128_load(acc + j)), d), wasm_v128_load(sc + j)))); }
#else
  for (; i < n2; i++) { const int X = xi[i]; if (X) for (int j = 0; j < nc; j++) acc[j] += X * (PAIRS ? q[(i & ~1) * nc + 2 * j + (i & 1)] : q[i * nc + j]); }
  for (int j = 0; j < nc; j++) o[j] = b[j] + (float)acc[j] * down * sc[j];
#endif
  return b + nc;
}
/* four exponentials at once, the same as expo */
#ifdef __wasm_simd128__
static v128_t expo4(v128_t x) {
  const v128_t in = wasm_f32x4_ge(x, wasm_f32x4_splat(-80.f)), y = wasm_f32x4_mul(wasm_f32x4_pmin(wasm_f32x4_splat(40.f), wasm_f32x4_pmax(wasm_f32x4_splat(-80.f), x)), wasm_f32x4_splat(1.44269504f)), n = wasm_f32x4_floor(y), f = wasm_f32x4_mul(wasm_f32x4_sub(y, n), wasm_f32x4_splat(0.69314718f));
  static const float C[6] = { 0.00833333f, 0.04166667f, 0.16666667f, 0.5f, 1.f, 1.f }; v128_t e = wasm_f32x4_splat(0.00138889f); for (int k = 0; k < 6; k++) e = wasm_f32x4_add(wasm_f32x4_splat(C[k]), wasm_f32x4_mul(f, e));
  return wasm_v128_and(in, wasm_f32x4_mul(e, wasm_i32x4_shl(wasm_i32x4_add(wasm_i32x4_trunc_sat_f32x4(n), wasm_i32x4_splat(127)), 23)));
}
#endif
static void norm(float *x, const float *g, const float *c, int n) { float m = 0; for (int i = 0; i < n; i++) m += x[i]; m /= n; float v = 0; for (int i = 0; i < n; i++) { x[i] -= m; v += x[i] * x[i]; } v = 1.f / sq(v / n + 1e-5f); for (int i = 0; i < n; i++) x[i] = x[i] * v * g[i] + c[i]; }
/* x → exp(x), n numbers (room for a multiple of 4) */
static void expos(float *x, int n) {
#ifdef __wasm_simd128__
  for (int j = 0; j < n; j += 4) wasm_v128_store(x + j, expo4(wasm_v128_load(x + j)));
#else
  for (int j = 0; j < n; j++) x[j] = expo(x[j]);
#endif
}
/* tanh of n numbers (a multiple of 4) */
static void squash(float *y, int n) {
#ifdef __wasm_simd128__
  const v128_t one = wasm_f32x4_splat(1.f); for (int j = 0; j < n; j += 4) { v128_t e = expo4(wasm_f32x4_mul(wasm_v128_load(y + j), wasm_f32x4_splat(2.f))), big = wasm_f32x4_gt(e, wasm_f32x4_splat(1e8f)); wasm_v128_store(y + j, wasm_v128_bitselect(one, wasm_f32x4_div(wasm_f32x4_sub(e, one), wasm_f32x4_add(e, one)), big)); }
#else
  for (int j = 0; j < n; j++) { float e = expo(2.f * y[j]); y[j] = e > 1e8f ? 1.f : (e - 1.f) / (e + 1.f); }
#endif
}
static void leak(float *x, int n) { for (int i = 0; i < n; i++) x[i] = x[i] < 0 ? x[i] * 0.1f : x[i]; }

/* ---------- the mouth: whole passages at once, in a worker. w: weights one after the other in the order of ac.py ---------- */
void EXPORT(mouth)(int n, int nin, int W, int H, int nb, int se, const int *dil, const float *w, float *in, const float *sp, float *out, float *t) { // in [n][nin], out [n][W], t: scratch, n*W*2 + H
  float *h = t, *q = t + n * W, *u = q + n * W; const float *i = w, *ib = i + nin * W; w = ib + W;
  for (int f = 0; f < n; f++) mv(in + f * nin, i, ib, h + f * W, nin, W);
  for (int k = 0; k < nb; k++) {
    const float *d = w, *g = d + 7 * W, *c = g + W, *U = c + W, *ub = U + (W + se) * H, *V = ub + H, *vb = V + H * W; w = vb + W; const int D = dil[k];
    for (int f = 0; f < n; f++) { float *y = q + f * W; for (int j = 0; j < W; j++) y[j] = 0; for (int a = 0; a < 7; a++) { int s = f + (a - 3) * D; if (s < 0 || s >= n) continue; const float *x = h + s * W, *z = d + a * W; for (int j = 0; j < W; j += 4) *(v4u *)(y + j) += *(v4u *)(x + j) * *(v4u *)(z + j); } norm(y, g, c, W); }
    for (int f = 0; f < n; f++) { float *y = q + f * W; mv(sp, U + W * H, ub, u, se, H); mv(y, U, u, u + H, W, H); leak(u + H, H); mv(u + H, V, vb, u, H, W); float *x = h + f * W; for (int j = 0; j < W; j++) x[j] += u[j]; }
  }
  const float *g = w, *c = g + W; for (int f = 0; f < n; f++) { norm(h + f * W, g, c, W); float *x = h + f * W, *y = out + f * W; for (int j = 0; j < W; j++) y[j] = x[j]; }
}

/* ---------- FFT, real, N a power of two ---------- */
typedef struct { int n; float *c, *s, *r, *i, *tc, *ts; int *rev; } Fft; // tc, ts: the turns of the stage with m butterflies in a row, from m on
static void cfft(Fft *F, float *re, float *im, int inv) { int n = F->n; for (int i = 0; i < n; i++) { int j = F->rev[i]; if (j > i) { float a = re[i]; re[i] = re[j]; re[j] = a; a = im[i]; im[i] = im[j]; im[j] = a; } }
  int m = 1, st = n; for (; m < n && m < 4; m <<= 1, st >>= 1) for (int b = 0; b < n; b += 2 * m) for (int k = 0; k < m; k++) { float c = F->c[k * st], s = inv ? F->s[k * st] : -F->s[k * st]; int p = b + k, q = p + m; float x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
  const float g = inv ? 1.f : -1.f; const v4 sg = { g, g, g, g };
  for (; m < n; m <<= 1) for (int b = 0; b < n; b += 2 * m) { const float *tc = F->tc + m, *ts = F->ts + m; float *rp = re + b, *ip = im + b, *rq = rp + m, *iq = ip + m; for (int k = 0; k < m; k += 4) { const v4 c = *(v4u *)(tc + k), s = *(v4u *)(ts + k) * sg, a = *(v4u *)(rq + k), d = *(v4u *)(iq + k), x = a * c - d * s, y = a * s + d * c, e = *(v4u *)(rp + k), h = *(v4u *)(ip + k); *(v4u *)(rq + k) = e - x; *(v4u *)(iq + k) = h - y; *(v4u *)(rp + k) = e + x; *(v4u *)(ip + k) = h + y; } }
}
static void irfft(Fft *F, const float *a, const float *b, float *o) { int h = F->n; float *re = F->r, *im = F->i; for (int k = 0; k < h; k++) { float ar = a[k], ai = b[k], br = a[h - k], bi = -b[h - k]; if (!k) ai = 0, bi = 0; float er = ar + br, ei = ai + bi, dr = ar - br, di = ai - bi, c = F->c[k], s = F->s[k]; re[k] = 0.5f * (er - (dr * s + di * c)); im[k] = 0.5f * (ei + (dr * c - di * s)); } cfft(F, re, im, 1); float z = 1.f / h; for (int k = 0; k < h; k++) { o[2 * k] = re[k] * z; o[2 * k + 1] = im[k] * z; } }
static void rfft(Fft *F, const float *x, float *a, float *b) { int h = F->n; float *re = F->r, *im = F->i; for (int k = 0; k < h; k++) { re[k] = x[2 * k]; im[k] = x[2 * k + 1]; } cfft(F, re, im, 0); for (int k = 0; k <= h; k++) { int p = k == h ? 0 : k, q = k ? h - k : 0; float er = 0.5f * (re[p] + re[q]), ei = 0.5f * (im[p] - im[q]), dr = 0.5f * (im[p] + im[q]), di = -0.5f * (re[p] - re[q]), c = F->c[k], s = -F->s[k]; a[k] = er + dr * c - di * s; b[k] = ei + dr * s + di * c; } }
/* f: n = N/2; memory for tables: 2(n+1) + 4n floats, n ints */
static void mk(Fft *F, int n, float *m, int *rev, const float *cs) { F->n = n; F->c = m; F->s = m + n + 1; F->r = F->s + n + 1; F->i = F->r + n; F->tc = F->i + n; F->ts = F->tc + n; F->rev = rev; for (int k = 0; k <= n; k++) { F->c[k] = cs[2 * k]; F->s[k] = cs[2 * k + 1]; } for (int t = 4, st = n / 4; t < n; t <<= 1, st >>= 1) for (int k = 0; k < t; k++) { F->tc[t + k] = F->c[k * st]; F->ts[t + k] = F->s[k * st]; } int bits = 0; while ((1 << bits) < n) bits++; for (int i = 0; i < n; i++) { int r = 0; for (int b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; } }

/* ---------- the voice: one frame of 5 ms ---------- */
enum { K = 80, NVX = 165, VZ = 4, W = 128, VH = 256, NB = 4, OUT = 244, LT = 1024, HIST = 32 };
static const int VD[NB] = { 1, 2, 4, 1 }, VL[NB] = { 1, 1, 0, 0 };
typedef struct { const float *w, *min, *cs1024; float *kx, *ku; Fft t, z; const float *win; int nf, hop, *kn; float top, sr, zk; } Model; static Model M;
typedef struct { float h[NB + 1][HIST][W]; int at; } Net;
void EXPORT(setup)(const float *w, const float *minph, const float *cosT, const float *cosN, const float *win, int nf, int hop, float sr, const float *xn, float top) {
  M.w = w; M.min = minph; M.win = win; M.nf = nf; M.hop = hop; M.sr = sr; M.top = top; M.ku = (float *)xn; mk(&M.t, LT / 2, (float *)alloc(4 * (3 * LT + 8)), (int *)alloc(4 * LT / 2), cosT); mk(&M.z, nf / 2, (float *)alloc(4 * (3 * nf + 8)), (int *)alloc(4 * nf / 2), cosN); float s = 0; for (int i = 0; i < nf; i++) s += win[i] * win[i] * win[i] * win[i]; M.zk = sq(hop / s); /* each stretch has noise of its own: their powers add up, not their waves */
}
u32 EXPORT(netsize)(void) { return sizeof(Net); }
void EXPORT(netclear)(Net *n) { for (u32 i = 0; i < sizeof(Net) / 4; i++) ((float *)n)[i] = 0; }
/* x: NVX + VZ numbers of the newest frame; out: what belongs to the frame two before it */
void EXPORT(net)(Net *n, const float *x, float *out) {
  static float a[VH], b[VH], y[W], e[OUT + 4]; const int now = n->at = (n->at + 1) & (HIST - 1); const float *w = mq(x, M.w, n->h[0][now], NVX + VZ, W);
  for (int k = 0; k < NB; k++) { const float *d = w, *g = d + 7 * W, *c = g + W; w = c + W; for (int j = 0; j < W; j++) y[j] = 0;
    for (int q = 0; q < 7; q++) { const float *z = n->h[k][(now - (6 - q) * VD[k]) & (HIST - 1)], *t = d + q * W; for (int j = 0; j < W; j += 4) *(v4u *)(y + j) += *(v4u *)(z + j) * *(v4u *)(t + j); }
    norm(y, g, c, W); w = mq(y, w, a, W, VH); leak(a, VH); w = mq(a, w, b, VH, W); const float *r = n->h[k][(now - VL[k]) & (HIST - 1)]; float *o = n->h[k + 1][now]; for (int j = 0; j < W; j++) o[j] = r[j] + b[j]; }
  const float *g = w, *c = g + W; for (int j = 0; j < W; j++) y[j] = n->h[NB][now][j]; norm(y, g, c, W); mq(y, c + W, e, W, OUT); for (int j = 0; j < OUT; j++) out[j] = e[j];
}
/* one period of the tone as a table: E and its corrections (dE, phase) at 80 points, f0 → tab[LT+1]; amp: how much of it sounds */
void EXPORT(period)(const float *E, const float *o, float f0, float amp, float *tab) {
  static float A[LT / 2 + 1], B[LT / 2 + 1], L[K], P[K]; for (int j = 0; j < K; j++) { L[j] = E[j] + o[j]; P[j] = 2.f * o[K + j]; }
  static float mp[K]; for (int j = 0; j < K; j++) mp[j] = 0; for (int i = 0; i < K; i += 4) { const float *p = M.min + i * K, *q = p + K, *r = q + K, *s = r + K; const float a = E[i], b = E[i + 1], c = E[i + 2], d = E[i + 3]; for (int j = 0; j < K; j++) mp[j] += a * p[j] + b * q[j] + c * r[j] + d * s[j]; } for (int j = 0; j < K; j++) P[j] += mp[j];
  for (int h = 0; h <= LT / 2; h++) A[h] = B[h] = 0; const float lim = M.sr * 0.48f; const float un = 80 / 3700.f; (void)un;
  for (int h = 1; h < 241; h++) { float f = h * f0; if (f >= lim) break; float x = M.top * (f < 18000.f ? f : 18000.f); /* place on the grid: a table over frequency */ int q = (int)x; float v = x - q, g = M.ku[q] + (M.ku[q + 1] - M.ku[q]) * v; int k = (int)g; float u = g - k, l = L[k] + (L[k + 1] - L[k]) * u, ph = P[k] + (P[k + 1] - P[k]) * u, m = expo(l > 4.f ? 4.f : l) * amp * (LT / 2); 
    float c = ph * 0.15915494f; c -= __builtin_floorf(c); float t = c * LT; int a = (int)t; float e = t - a; a &= LT - 1; int half = LT / 2; int s1 = a > half ? LT - a : a, s2 = ((a + 1) & (LT - 1)) > half ? LT - ((a + 1) & (LT - 1)) : ((a + 1) & (LT - 1)); float co = M.t.c[s1] + (M.t.c[s2] - M.t.c[s1]) * e, si = (a > half ? -M.t.s[s1] : M.t.s[s1]); float sn = ((a + 1) & (LT - 1)) > half ? -M.t.s[s2] : M.t.s[s2]; si += (sn - si) * e; A[h] = m * co; B[h] = m * si; }
  irfft(&M.t, A, B, tab); tab[LT] = tab[0];
}
/* one stretch of coloured hiss, windowed, added into a ring; N + dN at 80 points → nf samples */
void EXPORT(hiss)(const float *N, const float *o, float amp, u32 *seed, float *ring, int mask, int at, const float *bins) { // bins: place of every bin on the grid
  static float x[4096], A[2049], B[2049], G[2052]; const int n = M.nf; u32 s = *seed; for (int i = 0; i < n; i++) { float g = 0; for (int q = 0; q < 2; q++) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; g += (float)(int)s; } x[i] = g * 4.6566129e-10f * 1.22474487f * M.win[i]; } *seed = s;
  rfft(&M.z, x, A, B); for (int k = 0; k <= n / 2; k++) { int q = (int)bins[k]; float u = bins[k] - q, a = N[q] + o[q], b = N[q + 1] + o[q + 1], l = a + (b - a) * u; G[k] = l > 4.f ? 4.f : l; }
  expos(G, n / 2 + 1); for (int k = 0; k <= n / 2; k++) { A[k] *= G[k]; B[k] *= G[k]; }
  irfft(&M.z, A, B, x); const float z = M.zk * amp; for (int i = 0; i < n; i++) ring[(at + i) & mask] += x[i] * M.win[i] * z;
}
/* n samples of the tone between two tables, plus the hiss that follows the folds. st: phase, step from, step to, mix from, mix to, cos from, cos to, sin from, sin to */
void EXPORT(play)(const float *a, const float *b, double *phase, float f0, float f1, float m0, float m1, const float *md, const float *ring, int mask, int at, float *out, int n, const float *wave) {
  double p = *phase; const float df = (f1 - f0) / n, dm = (m1 - m0) / n, c0 = md[0], s0 = md[1], dc = (md[2] - c0) / n, ds = (md[3] - s0) / n;
  for (int i = 0; i < n; i++) { float t = (float)(p * LT); int k = (int)t; if (k >= LT) k = LT - 1; float u = t - k, m = m0 + dm * i, x = a[k] + (a[k + 1] - a[k]) * u, y = b[k] + (b[k + 1] - b[k]) * u, z = (c0 + dc * i) * wave[k + LT / 4] + (s0 + ds * i) * wave[k]; out[i] += x + (y - x) * m + ring[(at + i) & mask] * expo(z); p += f0 + df * i; if (p >= 1) p -= 1; }
  *phase = p;
}

/* one frame of the mouth's last hidden numbers h[n] → out[160 + 1]: tone and hiss at 80 points, sounding or not. w: weights [n][4 * 160 + 1] (mq), q: 1, pitch, pitch², effort */
void EXPORT(mouthout)(const float *h, const float *w, const float *q, float *out, int n, int no) {
  static float t[4 * 160 + 8]; mq(h, w, t, n, no); for (int j = 0; j < 160; j++) out[j] = t[j] + q[1] * t[160 + j] + q[2] * t[320 + j] + q[3] * t[480 + j]; out[160] = t[640];
}
/* the pitch net, one step of 5 ms. H: rings of its layers [6][80][48], w: weights in the order of pn.py (mq; the last ones plain); → mean step and log spread of the pitch, then of the effort, in out */
void EXPORT(tune)(const float *x, int nx, const float *w, float *H, int at, float *out) {
  enum { PW = 48, R = 80 }; static float h[PW], y[PW], z[PW], u[3 * PW]; w = mq(x, w, h, nx, PW);
  for (int k = 0; k < 6; k++) { float *r = H + k * R * PW; const int d = 1 << k; float *now = r + (at % R) * PW; const float *p = r + ((at + R - 2 * d) % R) * PW, *q = r + ((at + R - d) % R) * PW;
    for (int j = 0; j < PW; j++) { now[j] = h[j]; u[2 * PW + j] = h[j]; } for (int j = 0; j < PW; j++) { u[j] = p[j]; u[PW + j] = q[j]; }
    w = mq(u, w, y, 3 * PW, PW); squash(y, PW); w = mq(y, w, z, PW, PW); for (int j = 0; j < PW; j++) h[j] += z[j]; }
  squash(h, PW); mv(h, w, w + PW * 4, out, PW, 4);
}
