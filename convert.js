// Turns the notes heard in a recording into one tune: which notes are the melody, how fast it is, and how long each note lasts.
// Notes are {t: start in seconds, d: length in seconds, p: MIDI pitch, a: strength, o: how clearly it is struck, e: how much it was already sounding}.
const Convert = (() => {
  // A long wobbly note is often heard as several. Join them, unless the pitch fades and is struck again.
  function join(ns) {
    const last = {}, out = [];
    for (const n of [...ns].sort((a, b) => a.t - b.t)) {
      const q = last[n.p];
      if (q && n.t - (q.t + q.d) < .06 && n.o - .4 * n.e < .63) { q.d = Math.max(q.d, n.t + n.d - q.t); q.a = Math.max(q.a, n.a); }
      else out.push(last[n.p] = { ...n });
    }
    return out;
  }
  // Overtones: faint copies an octave (or more) above a stronger note that starts at the same time.
  const real = (ns, k) => ns.filter(n => !ns.some(l => l != n && [12, 19, 24, 28, 31].includes(n.p - l.p) && n.a < l.a * k && l.t < n.t + .06 && l.t + l.d > n.t + n.d * .6));
  function melody(notes, top, voice) {
    const ns = real(join(notes).filter(n => n.a > .25 && n.d > .06), top ? .45 : .75), T = .01, seg = [];
    if (!ns.length) return [];
    const end = Math.max(...ns.map(n => n.t + n.d)), max = Math.max(...ns.map(n => n.a));
    let cur = null;
    for (let t = 0; t < end; t += T) {
      let b = null;
      for (const n of ns) if (n.t <= t && t < n.t + n.d && (!top || n.a > max * .4) && (!b || (top ? n.p > b.p : n.a > b.a))) b = n;
      if (b != cur) { if (b) seg.push({ t, e: t + T, n: b }); cur = b; } else if (b) seg.at(-1).e = t + T;
    }
    // A tune note begins when it is struck. A note that only shows because a louder or higher one stopped is background.
    const out = [];
    for (const s of seg) {
      const p = out.at(-1);
      if (p && p.n == s.n) { p.e = s.e; continue; }
      if (s.t - s.n.t > .08 || s.e - s.t < .07) continue;
      out.push({ ...s });
    }
    // In a full texture, drop notes far below the tune: they are the backing showing through a gap.
    if (top) { const mid = out.map(s => s.n.p).sort((a, b) => a - b)[out.length >> 1]; for (let i = out.length; i--;) if (out[i].n.p < mid - 12) out.splice(i, 1); }
    // A singer stays in one range. Anything far outside it is an overtone or a leftover of the band.
    if (voice) { const mid = out.map(s => s.n.p).sort((a, b) => a - b)[out.length >> 1]; for (let i = out.length; i--;) if (Math.abs(out[i].n.p - mid) > 16) out.splice(i, 1); }
    // A fading piano note still counts as held while the chord under it rings.
    if (top) for (const s of out) s.e = Math.max(s.e, ...ns.filter(n => n.t <= s.e).map(n => n.t + n.d));
    return out.map((s, i) => ({ t: s.t, d: Math.min(s.e, out[i + 1]?.t ?? 1e9) - s.t, p: s.n.p }));
  }
  // The speed whose half-beat grid the gaps between notes fit best. Ties go to a middling speed.
  function speed(ns) {
    const g = ns.slice(1).map((n, i) => n.t - ns[i].t).filter(x => x < 4);
    if (g.length < 3) return 100;
    let best = 100, low = 1e9;
    for (let b = 60; b <= 180; b += .5) {
      const u = 30 / b, s = g.reduce((a, x) => { const k = x / u, e = Math.abs(k - Math.max(1, Math.round(k))); return a + Math.min(e, .5) ** 2; }, 0) / g.length + .012 * Math.abs(Math.log2(b / 105));
      if (s < low) { low = s; best = b; }
    }
    return Math.round(best);
  }
  // Notes with lengths in beats. p null is a rest.
  function beats(ns, bpm) {
    const u = 30 / bpm, out = [];
    ns.forEach((n, i) => {
      const next = ns[i + 1], len = Math.max(1, Math.round(n.d / u)), gap = next ? Math.max(1, Math.round((next.t - n.t) / u)) : len;
      const rest = gap - len >= 2 && gap - len > gap * .4 ? gap - len : 0;
      out.push({ p: n.p, b: (gap - rest) / 2 });
      if (rest) out.push({ p: null, b: rest / 2 });
    });
    return out;
  }
  // Very short notes get stretched to half a beat, which would slow the tune down. This is the speed at which the
  // finished chart lasts as long as the recording did.
  const pace = (ns, out) => { const z = ns.at(-1); return Math.max(40, Math.min(240, Math.round(out.reduce((a, n) => a + n.b, 0) * 60 / (z.t + z.d - ns[0].t)))); };
  return { melody, speed, beats, pace };
})();
