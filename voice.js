// Splits the singing from the band with Spleeter, an AI model by Deezer. L and R are the left and right sound at 44100 Hz.
const Voice = (() => {
  const N = 4096, H = 1024, BINS = 1024, ROWS = 512, TAU = 2 * Math.PI;
  const win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(TAU * i / N));
  const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(TAU * i / N)), sin = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(TAU * i / N));
  function fft(re, im) {
    for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= N; s <<= 1) for (let h = s >> 1, d = N / s, i = 0; i < N; i += s) for (let k = 0; k < h; k++) {
      const c = cos[k * d], z = -sin[k * d], a = i + k, b = a + h, x = re[b] * c - im[b] * z, y = re[b] * z + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
  const unzip = async s => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  let model;
  async function start() {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = { mjs: new URL('voice-loader.js', document.baseURI).href };
    ort.env.wasm.wasmBinary = (await unzip(VOICE_WASM)).buffer;
    const m = await ort.InferenceSession.create(await unzip(VOICE_MODEL), { executionProviders: ['wasm'] });
    globalThis.VOICE_WASM = globalThis.VOICE_MODEL = null;
    return m;
  }
  // Returns the singing alone, mixed down to one channel at 44100 Hz.
  async function only(L, R, tick = () => {}) {
    model ??= start().catch(e => { model = null; throw e; });
    const m = await model, len = L.length, out = new Float32Array(len), sum = new Float32Array(len), T = Math.ceil(len / H) + 1;
    for (let t0 = 0; t0 < T; t0 += ROWS) {
      const rows = Math.min(ROWS, T - t0), x = new Float32Array(2 * ROWS * BINS), A = [], B = [];
      for (let r = 0; r < rows; r++) {
        // One transform does both sides: left as the real part, right as the imaginary part.
        const p = (t0 + r) * H - N / 2, re = new Float64Array(N), im = new Float64Array(N);
        for (let i = 0; i < N; i++) { re[i] = (L[p + i] || 0) * win[i]; im[i] = (R[p + i] || 0) * win[i]; }
        fft(re, im); A.push(re); B.push(im);
        for (let k = 0; k < BINS; k++) { const j = (N - k) % N, a = r * BINS + k; x[a] = Math.hypot(re[k] + re[j], im[k] - im[j]) / 2; x[ROWS * BINS + a] = Math.hypot(im[k] + im[j], re[j] - re[k]) / 2; }
      }
      const y = (await m.run({ x: new ort.Tensor('float32', x, [2, 1, ROWS, BINS]) })).y.data;
      for (let r = 0; r < rows; r++) {
        const re = A[r], im = B[r], a = new Float64Array(N), b = new Float64Array(N), p = (t0 + r) * H - N / 2;
        for (let k = 1; k < BINS; k++) {
          const j = N - k, q = r * BINS + k, g = Math.min(1, y[q] / (x[q] + 1e-6)) / 4, h = Math.min(1, y[ROWS * BINS + q] / (x[ROWS * BINS + q] + 1e-6)) / 4;
          const u = (re[k] + re[j]) * g + (im[k] + im[j]) * h, v = (im[k] - im[j]) * g + (re[j] - re[k]) * h;
          // Stored turned round, so that a forward transform gives the sound back.
          a[k] = a[j] = u; b[k] = -v; b[j] = v;
        }
        fft(a, b);
        for (let i = Math.max(0, -p); i < N && p + i < len; i++) { out[p + i] += a[i] * win[i] / N; sum[p + i] += win[i] ** 2; }
      }
      tick(Math.min(1, (t0 + ROWS) / T)); await new Promise(r => setTimeout(r));
    }
    for (let i = 0; i < len; i++) out[i] /= Math.max(sum[i], .1);
    return out;
  }
  return { only };
})();
