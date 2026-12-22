// Leiser Bordklang, wird im Browser erzeugt (keine Tondatei nötig)
const LAUT = { klang: .11, luft: .1, computer: 1.6 };   // Anteile, größer = lauter

export function weltraum(ctx, ziel, dauer = 0) {
  const sr = ctx.sampleRate, zufall = (a, b) => a + Math.random() * (b - a);
  const summe = ctx.createGain(), hall = ctx.createConvolver(), nass = ctx.createGain();
  nass.gain.value = .5; summe.connect(ziel); summe.connect(hall).connect(nass).connect(ziel);
  const echo = ctx.createBuffer(2, sr * 3, sr);
  for (let k = 0; k < 2; k++) {
    const d = echo.getChannelData(k);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  hall.buffer = echo;

  // Heller, ruhiger Klangteppich: kein Bass, langsames An- und Abschwellen
  [[220, .020, .05], [329.6, .016, .037], [440, .010, .061], [554.4, .007, .043], [659.3, .005, .053]].forEach(([f, laut, takt], i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.value = f; g.gain.value = laut * .55 * LAUT.klang; l.frequency.value = takt; lg.gain.value = laut * .4 * LAUT.klang;
    p.pan.value = (i % 2 ? 1 : -1) * i * .15;
    l.connect(lg).connect(g.gain); o.connect(g).connect(p).connect(summe); o.start(); l.start();
  });

  // Lüftung: feines, gleichmäßiges Rauschen
  const r = ctx.createBuffer(1, sr * 6, sr), d = r.getChannelData(0), n = sr / 2;
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 0; i < n; i++) { const t = i / n; d[d.length - n + i] = d[d.length - n + i] * Math.sqrt(1 - t) + d[i] * Math.sqrt(t); }
  const q = ctx.createBufferSource(), hoch = ctx.createBiquadFilter(), tief = ctx.createBiquadFilter(), lg = ctx.createGain();
  q.buffer = r; q.loop = true; q.loopStart = .5; q.loopEnd = 6;
  hoch.type = 'highpass'; hoch.frequency.value = 250; tief.type = 'lowpass'; tief.frequency.value = 900; lg.gain.value = .02 * LAUT.luft;
  q.connect(hoch).connect(tief).connect(lg).connect(ziel); q.start(0, .5);

  // Computer: kurze, weiche Töne
  const piep = (t, f, lang, laut, seite) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.value = f; p.pan.value = seite;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut * LAUT.computer, t + .008);
    g.gain.setValueAtTime(laut * LAUT.computer, t + lang * .6); g.gain.linearRampToValueAtTime(0, t + lang);
    o.connect(g).connect(p).connect(summe); o.start(t); o.stop(t + lang + .02);
  };
  const muster = [
    t => { const s = zufall(-.6, .6); piep(t, 1318, .07, .016, s); piep(t + .13, 1760, .09, .016, s); },             // Bestätigung
    t => { const s = zufall(-.7, .7); for (let i = 0, z = t; i < 7; i++, z += zufall(.05, .09)) piep(z, [1047, 1319, 1568, 2093][Math.floor(zufall(0, 4))], .035, .009, s); },   // Daten
    t => piep(t, 988, .12, .013, zufall(-.6, .6)),                                                                     // einzelner Ton
    t => { const s = zufall(-.6, .6); for (let i = 0; i < 3; i++) piep(t + i * .11, 2217, .022, .008, s); },          // leises Ticken
  ];
  let zuletzt = -1;
  const naechstes = t => { let i; do i = Math.floor(zufall(0, muster.length)); while (i === zuletzt); zuletzt = i; muster[i](t); };
  if (dauer) { for (let t = 2; t < dauer; t += zufall(4, 10)) naechstes(t); return; }
  (function warten() {
    setTimeout(() => { if (ctx.state === 'running') naechstes(ctx.currentTime + .05); warten(); }, zufall(4, 10) * 1000);
  })();
}
