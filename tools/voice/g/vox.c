// The arithmetic of the SINGER's two networks and of the sound itself, for WebAssembly (build.sh makes js/vox/wasm.js).
// No library: a bump allocator, vectors of four, one FFT. The same file is compiled with and without SIMD.
typedef unsigned int u32; typedef unsigned char u8;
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
static void norm(float *x, const float *g, const float *c, int n) { float m = 0; for (int i = 0; i < n; i++) m += x[i]; m /= n; float v = 0; for (int i = 0; i < n; i++) { x[i] -= m; v += x[i] * x[i]; } v = 1.f / sq(v / n + 1e-5f); for (int i = 0; i < n; i++) x[i] = x[i] * v * g[i] + c[i]; }
static void leak(float *x, int n) { for (int i = 0; i < n; i++) if (x[i] < 0) x[i] *= 0.1f; }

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
typedef struct { int n; float *c, *s, *r, *i; int *rev; } Fft;
static void cfft(Fft *F, float *re, float *im, int inv) { int n = F->n; for (int i = 0; i < n; i++) { int j = F->rev[i]; if (j > i) { float a = re[i]; re[i] = re[j]; re[j] = a; a = im[i]; im[i] = im[j]; im[j] = a; } }
  for (int m = 1, st = n; m < n; m <<= 1, st >>= 1) for (int b = 0; b < n; b += 2 * m) for (int k = 0; k < m; k++) { float c = F->c[k * st], s = inv ? F->s[k * st] : -F->s[k * st]; int p = b + k, q = p + m; float x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
static void irfft(Fft *F, const float *a, const float *b, float *o) { int h = F->n; float *re = F->r, *im = F->i; for (int k = 0; k < h; k++) { float ar = a[k], ai = b[k], br = a[h - k], bi = -b[h - k]; if (!k) ai = 0, bi = 0; float er = ar + br, ei = ai + bi, dr = ar - br, di = ai - bi, c = F->c[k], s = F->s[k]; re[k] = 0.5f * (er - (dr * s + di * c)); im[k] = 0.5f * (ei + (dr * c - di * s)); } cfft(F, re, im, 1); float z = 1.f / h; for (int k = 0; k < h; k++) { o[2 * k] = re[k] * z; o[2 * k + 1] = im[k] * z; } }
static void rfft(Fft *F, const float *x, float *a, float *b) { int h = F->n; float *re = F->r, *im = F->i; for (int k = 0; k < h; k++) { re[k] = x[2 * k]; im[k] = x[2 * k + 1]; } cfft(F, re, im, 0); for (int k = 0; k <= h; k++) { int p = k == h ? 0 : k, q = k ? h - k : 0; float er = 0.5f * (re[p] + re[q]), ei = 0.5f * (im[p] - im[q]), dr = 0.5f * (im[p] + im[q]), di = -0.5f * (re[p] - re[q]), c = F->c[k], s = -F->s[k]; a[k] = er + dr * c - di * s; b[k] = ei + dr * s + di * c; } }
/* f: n = N/2; memory for tables: 2(n+1) + 2n floats, n ints */
static void mk(Fft *F, int n, float *m, int *rev, const float *cs) { F->n = n; F->c = m; F->s = m + n + 1; F->r = F->s + n + 1; F->i = F->r + n; F->rev = rev; for (int k = 0; k <= n; k++) { F->c[k] = cs[2 * k]; F->s[k] = cs[2 * k + 1]; } int bits = 0; while ((1 << bits) < n) bits++; for (int i = 0; i < n; i++) { int r = 0; for (int b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; } }

/* ---------- the voice: one frame of 5 ms ---------- */
enum { K = 80, NVX = 165, VZ = 4, W = 128, VH = 256, NB = 4, OUT = 244, LT = 1024, HIST = 32 };
static const int VD[NB] = { 1, 2, 4, 1 }, VL[NB] = { 1, 1, 0, 0 };
typedef struct { const float *w, *min, *cs1024; float *kx, *ku; Fft t, z; const float *win; int nf, hop, *kn; float top, sr, zk; } Model; static Model M;
typedef struct { float h[NB + 1][HIST][W]; int at; } Net;
void EXPORT(setup)(const float *w, const float *minph, const float *cosT, const float *cosN, const float *win, int nf, int hop, float sr, const float *xn, float top) {
  M.w = w; M.min = minph; M.win = win; M.nf = nf; M.hop = hop; M.sr = sr; M.top = top; M.ku = (float *)xn; mk(&M.t, LT / 2, (float *)alloc(4 * (2 * LT + 8)), (int *)alloc(4 * LT / 2), cosT); mk(&M.z, nf / 2, (float *)alloc(4 * (2 * nf + 8)), (int *)alloc(4 * nf / 2), cosN); float s = 0; for (int i = 0; i < nf; i++) s += win[i] * win[i] * win[i] * win[i]; M.zk = sq(hop / s); /* each stretch has noise of its own: their powers add up, not their waves */
}
u32 EXPORT(netsize)(void) { return sizeof(Net); }
void EXPORT(netclear)(Net *n) { for (u32 i = 0; i < sizeof(Net) / 4; i++) ((float *)n)[i] = 0; }
/* x: NVX + VZ numbers of the newest frame; out: what belongs to the frame two before it */
void EXPORT(net)(Net *n, const float *x, float *out) {
  static float a[VH], b[VH], y[W]; const float *w = M.w; const int now = n->at = (n->at + 1) & (HIST - 1); mv(x, w, w + (NVX + VZ) * W, n->h[0][now], NVX + VZ, W); w += (NVX + VZ) * W + W;
  for (int k = 0; k < NB; k++) { const float *d = w, *g = d + 7 * W, *c = g + W, *U = c + W, *ub = U + W * VH, *V = ub + VH, *vb = V + VH * W; w = vb + W; for (int j = 0; j < W; j++) y[j] = 0;
    for (int q = 0; q < 7; q++) { const float *z = n->h[k][(now - (6 - q) * VD[k]) & (HIST - 1)], *t = d + q * W; for (int j = 0; j < W; j += 4) *(v4u *)(y + j) += *(v4u *)(z + j) * *(v4u *)(t + j); }
    norm(y, g, c, W); mv(y, U, ub, a, W, VH); leak(a, VH); mv(a, V, vb, b, VH, W); const float *r = n->h[k][(now - VL[k]) & (HIST - 1)]; float *o = n->h[k + 1][now]; for (int j = 0; j < W; j++) o[j] = r[j] + b[j]; }
  const float *g = w, *c = g + W, *o = c + W, *ob = o + W * OUT; for (int j = 0; j < W; j++) y[j] = n->h[NB][now][j]; norm(y, g, c, W); mv(y, o, ob, out, W, OUT);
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
  static float x[4096], A[2049], B[2049]; const int n = M.nf; u32 s = *seed; for (int i = 0; i < n; i++) { float g = 0; for (int q = 0; q < 2; q++) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; g += (float)(int)s; } x[i] = g * 4.6566129e-10f * 1.22474487f * M.win[i]; } *seed = s;
  rfft(&M.z, x, A, B); for (int k = 0; k <= n / 2; k++) { int q = (int)bins[k]; float u = bins[k] - q, a = N[q] + o[q], b = N[q + 1] + o[q + 1], l = a + (b - a) * u, m = expo(l > 4.f ? 4.f : l); A[k] *= m; B[k] *= m; }
  irfft(&M.z, A, B, x); const float z = M.zk * amp; for (int i = 0; i < n; i++) ring[(at + i) & mask] += x[i] * M.win[i] * z;
}
/* n samples of the tone between two tables, plus the hiss that follows the folds. st: phase, step from, step to, mix from, mix to, cos from, cos to, sin from, sin to */
void EXPORT(play)(const float *a, const float *b, double *phase, float f0, float f1, float m0, float m1, const float *md, const float *ring, int mask, int at, float *out, int n, const float *wave) {
  double p = *phase; const float df = (f1 - f0) / n, dm = (m1 - m0) / n, c0 = md[0], s0 = md[1], dc = (md[2] - c0) / n, ds = (md[3] - s0) / n;
  for (int i = 0; i < n; i++) { float t = (float)(p * LT); int k = (int)t; if (k >= LT) k = LT - 1; float u = t - k, m = m0 + dm * i, x = a[k] + (a[k + 1] - a[k]) * u, y = b[k] + (b[k + 1] - b[k]) * u, z = (c0 + dc * i) * wave[k + LT / 4] + (s0 + ds * i) * wave[k]; out[i] += x + (y - x) * m + ring[(at + i) & mask] * expo(z); p += f0 + df * i; if (p >= 1) p -= 1; }
  *phase = p;
}

/* one frame of the mouth's last hidden numbers h[n] → out[160 + 1]: tone and hiss at 80 points, sounding or not. q: 1, pitch, pitch², effort */
void EXPORT(mouthout)(const float *h, const float *w, const float *b, const float *q, float *out, int n, int no) { // w [n][4 * 160 + 1], b the same
  static float t[4 * 160 + 4]; mv(h, w, b, t, n, no); for (int j = 0; j < 160; j++) out[j] = t[j] + q[1] * t[160 + j] + q[2] * t[320 + j] + q[3] * t[480 + j]; out[160] = t[640];
}
/* the pitch net, one step of 5 ms. H: rings of its layers [6][64][48], w: weights in the order of pn.py; → mean step and log spread of the pitch, then of the effort, in out */
void EXPORT(tune)(const float *x, int nx, const float *w, float *H, int at, float *out) {
  enum { PW = 48, R = 80 }; static float h[PW], y[PW], z[PW]; mv(x, w, w + nx * PW, h, nx, PW); w += nx * PW + PW;
  for (int k = 0; k < 6; k++) { float *r = H + k * R * PW; const int d = 1 << k; float *now = r + (at % R) * PW; for (int j = 0; j < PW; j++) now[j] = h[j]; const float *A = w, *b = A + 3 * PW * PW, *V = b + PW, *c = V + PW * PW; w = c + PW;
    static float zero[PW]; mv(r + ((at + R - 2 * d) % R) * PW, A, b, y, PW, PW); mv(r + ((at + R - d) % R) * PW, A + PW * PW, y, z, PW, PW); mv(now, A + 2 * PW * PW, z, y, PW, PW); (void)zero;
    for (int j = 0; j < PW; j++) { float e = expo(2.f * y[j]); y[j] = e > 1e8f ? 1.f : (e - 1.f) / (e + 1.f); } mv(y, V, c, z, PW, PW); for (int j = 0; j < PW; j++) h[j] += z[j]; }
  for (int j = 0; j < PW; j++) { float e = expo(2.f * h[j]); h[j] = e > 1e8f ? 1.f : (e - 1.f) / (e + 1.f); } mv(h, w, w + PW * 4, out, PW, 4);
}
