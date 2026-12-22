// Ein Vogel prallt gegen die mittlere Scheibe und hinterlässt einen Riss.
const ORT = { x: .565, y: .165 };      // Aufprall im Fensterfoto (Anteil der Fotobreite)
const FLUG = .32, KLEBEN = .22, WEG = 5;   // Sekunden: Anflug, an der Scheibe, Davontrudeln
const SPANNE = .105;                   // Flügellänge beim Aufprall (Anteil der Fotobreite)

function wuerfel(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- Vogel (Krähe von unten) ----
const E = 420;                         // Pixel je Flügellänge in der Vorlage
function feder(c, x, y, winkel, lang, breit, hell, dunkel, ab = .62) {
  c.save(); c.translate(x, y); c.rotate(winkel);
  const g = c.createLinearGradient(0, 0, lang, 0);
  g.addColorStop(0, hell); g.addColorStop(ab, hell); g.addColorStop(Math.min(1, ab + .2), dunkel); g.addColorStop(1, dunkel);
  c.beginPath(); c.moveTo(0, -breit * .3);
  c.bezierCurveTo(lang * .3, -breit * .62, lang * .8, -breit * .6, lang, -breit * .05);
  c.bezierCurveTo(lang * .97, breit * .42, lang * .6, breit * .62, 0, breit * .4); c.closePath();
  c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.3; c.stroke();
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(lang * .5, -breit * .12, lang * .97, 0); c.strokeStyle = 'rgba(120,135,165,.28)'; c.lineWidth = 1.6; c.stroke();
  c.restore();
}
function flaeche(b, h) { const l = document.createElement('canvas'); l.width = b; l.height = h; return l; }
function fluegelBauen() {
  const l = flaeche(E * 1.15, E * 1.25), c = l.getContext('2d'), r = wuerfel(5);
  c.translate(E * .06, E * .62);
  const hand = [E * .40, -E * .20];
  for (let i = 0; i < 11; i++) {       // Armschwingen
    const t = i / 10; feder(c, hand[0] * t, hand[1] * t + E * .02, 1.62 - t * .22 + (r() - .5) * .04, E * (.36 + .05 * t), E * .062, '#2a2e38', '#0a0b0f', .60);
  }
  for (let i = 0; i < 10; i++) {       // Handschwingen
    const t = i / 9; feder(c, hand[0] + E * .02 * t, hand[1] - E * .01 * t, 1.36 - t * 1.72 + (r() - .5) * .03, E * (.43 + .20 * Math.sin(t * 2.3)), E * .058, '#22252e', '#060709', .52);
  }
  for (let n = 0; n < 3; n++) for (let i = 0; i < 15; i++) {   // Deckfedern
    const t = i / 14, k = t < .72 ? t / .72 : 1, w = t < .72 ? 1.6 - k * .25 : 1.35 - (t - .72) / .28 * 1.5;
    feder(c, hand[0] * k, hand[1] * k - E * .012 * n, w + (r() - .5) * .1, E * (.19 - .05 * n), E * .05, ['#2b303b', '#252a34', '#1f232c'][n], ['#12141a', '#0f1116', '#0d0e13'][n], .5);
  }
  c.strokeStyle = '#1b1e26'; c.lineWidth = E * .05; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(hand[0] * .5, hand[1] * .3, hand[0], hand[1]); c.lineTo(hand[0] + E * .13, hand[1] - E * .03); c.stroke();
  return l;
}
function koerperBauen() {
  const l = flaeche(E, E * 1.5), c = l.getContext('2d'), r = wuerfel(9); c.translate(E * .5, E * .55);
  for (let i = 0; i < 9; i++) { const t = i < 5 ? i / 4 - 1 + i * 0 : 1 - (i - 5) / 4; feder(c, t * E * .03, E * .24, Math.PI / 2 - t * .42, E * .40, E * .085, '#23262f', '#07080a', .66); }
  for (const s of [-1, 1]) {           // Füße
    c.strokeStyle = '#15161a'; c.lineCap = 'round'; c.lineWidth = E * .016;
    for (const z of [-.35, 0, .35]) { c.beginPath(); c.moveTo(s * E * .055, E * .20); c.lineTo(s * E * .065, E * .28); c.lineTo(s * E * .065 + Math.sin(z) * E * .07, E * .28 + Math.cos(z) * E * .06); c.stroke(); }
  }
  const oval = (x, y, a, b, farben) => {
    const g = c.createRadialGradient(x - a * .4, y - b * .3, a * .1, x, y, Math.max(a, b)); farben.forEach((f, i) => g.addColorStop(i / (farben.length - 1), f));
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill();
  };
  oval(0, E * .06, E * .135, E * .25, ['#363c4a', '#1b1e27', '#0b0c10']);
  oval(0, -E * .10, E * .115, E * .15, ['#343a4c', '#1a1d28', '#0b0c11']);
  oval(0, -E * .20, E * .085, E * .10, ['#30374a', '#191c27', '#0a0b10']);
  oval(0, -E * .29, E * .072, E * .078, ['#373d4b', '#1c1f28', '#0a0b0f']);
  for (let i = 0; i < 230; i++) {      // Gefieder
    const w = r() * 6.28, d = Math.sqrt(r()), x = Math.cos(w) * d * E * .125, y = E * .03 + Math.sin(w) * d * E * .26;
    c.strokeStyle = r() < .5 ? 'rgba(120,135,170,.22)' : 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, E * .016, .3, 2.8); c.stroke();
  }
  c.fillStyle = '#0c0d10'; c.beginPath(); c.moveTo(-E * .03, -E * .33); c.quadraticCurveTo(0, -E * .52, E * .03, -E * .33); c.closePath(); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#5c6272'; c.beginPath(); c.arc(s * E * .052, -E * .30, E * .0145, 0, 7); c.fill();
    c.fillStyle = '#0b0b0d'; c.beginPath(); c.arc(s * E * .052, -E * .30, E * .008, 0, 7); c.fill();
  }
  return l;
}

// ---- Riss ----
function rissBauen(foto, dpr) {
  const R = .15 * foto, l = flaeche(R * 2 * dpr, R * 2 * dpr), c = l.getContext('2d'), r = wuerfel(23);
  c.scale(dpr, dpr); c.translate(R, R); c.lineCap = 'round'; c.lineJoin = 'round';
  const f = Math.max(.6, foto / 1900), licht = -.8;
  // Haarriss: feine helle Kante, daneben ein Hauch Schatten; der Glanz wechselt entlang der Linie
  const haar = (p, breit, kraft) => {
    let glanz = r();
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], rest = 1 - (i / p.length) ** 1.6 * .9, w = Math.atan2(b[1] - a[1], b[0] - a[0]);
      glanz += (r() - glanz) * .35;
      const hell = kraft * rest * (.46 + .6 * Math.abs(Math.sin(w - licht)) * glanz + (glanz > .72 ? .3 : 0));
      const zug = (dx, stil, lw) => { c.strokeStyle = stil; c.lineWidth = lw; c.beginPath(); c.moveTo(a[0] + dx, a[1] + dx); c.lineTo(b[0] + dx, b[1] + dx); c.stroke(); };
      zug(.55 * f, `rgba(0,6,16,${(.38 * kraft * rest).toFixed(3)})`, breit * f);
      zug(0, `rgba(232,243,255,${Math.min(.95, hell).toFixed(3)})`, breit * f * (.55 + .45 * rest));
    }
  };
  // Sprünge laufen fast gerade, mit seltenen kleinen Knicken
  const lauf = (x, y, w, lang) => {
    const p = [[x, y]]; let d = 0, bogen = (r() - .5) * .012;
    while (d < lang) { const s = foto * (.0014 + r() * .0026); d += s; w += bogen + (r() - .5) * .035 + (r() < .06 ? (r() - .5) * .38 : 0); x += Math.cos(w) * s; y += Math.sin(w) * s; p.push([x, y]); }
    return p;
  };
  const N = 38, strahlen = [];
  for (let i = 0; i < N; i++) {
    const w = (i + (r() - .5) * 1.3) / N * Math.PI * 2, start = foto * r() * .003, z = r();
    const lang = foto * (z < .16 ? .085 + r() * .05 : z < .5 ? .035 + r() * .035 : .010 + r() * .020);
    strahlen.push({ w, lang, p: lauf(Math.cos(w) * start, Math.sin(w) * start, w, lang) });
  }
  // kaum sichtbare Spiegelung einzelner Scherben
  for (let i = 0; i < N; i++) {
    const a = strahlen[i].p, b = strahlen[(i + 1) % N].p, n = Math.floor(Math.min(a.length, b.length) * (.4 + r() * .6)) - 1;
    if (n < 2 || r() < .35) continue;
    c.fillStyle = r() < .55 ? `rgba(222,237,255,${(.03 + r() * .08).toFixed(3)})` : `rgba(0,6,16,${(.03 + r() * .09).toFixed(3)})`;
    c.beginPath(); a.slice(0, n).forEach((q, k) => k ? c.lineTo(...q) : c.moveTo(...q)); b.slice(0, n).reverse().forEach(q => c.lineTo(...q)); c.closePath(); c.fill();
  }
  for (const { w, lang, p } of strahlen) {
    haar(p, .75, 1);
    for (let k = lang > foto * .08 ? 4 : lang > foto * .03 ? 2 : 0; k > 0; k--) {   // feine Abzweige
      if (r() < .3) continue;
      const [x, y] = p[Math.floor(p.length * (.15 + r() * .7))];
      haar(lauf(x, y, w + (r() < .5 ? -1 : 1) * (.22 + r() * .5), lang * (.10 + r() * .28)), .5, .75);
    }
  }
  // kurze, unterbrochene Bogenrisse, nur nahe der Mitte
  for (let i = 0; i < 46; i++) {
    const d = foto * (.0035 + .026 * r() ** 1.7), w = r() * 6.28, weit = .14 + r() * .42, p = [], n = 6;
    for (let k = 0; k <= n; k++) { const v = w + weit * k / n, e = d * (1 + (r() - .5) * .05); p.push([Math.cos(v) * e, Math.sin(v) * e]); }
    haar(p, .5, .8);
  }
  // fein zermahlenes Glas an der Einschlagstelle
  const g = c.createRadialGradient(0, 0, 0, 0, 0, foto * .006);
  g.addColorStop(0, 'rgba(235,244,255,.5)'); g.addColorStop(.45, 'rgba(225,238,255,.2)'); g.addColorStop(1, 'rgba(225,238,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, foto * .006, 0, 7); c.fill();
  for (let i = 0; i < 420; i++) {
    const w = r() * 6.28, d = foto * .008 * r() ** 1.5, s = foto * (.00018 + r() * .0005), x = Math.cos(w) * d, y = Math.sin(w) * d, v = r() * 6.28;
    c.fillStyle = r() < .66 ? `rgba(242,248,255,${(.2 + r() * .6).toFixed(2)})` : `rgba(8,16,30,${(.25 + r() * .35).toFixed(2)})`;
    c.beginPath(); for (let k = 0; k < 3; k++) c.lineTo(x + Math.cos(v + k * 2.1 + r() * .6) * s, y + Math.sin(v + k * 2.1 + r() * .6) * s); c.closePath(); c.fill();
  }
  return { bild: l, R };
}

// ---- Ablauf ----
export function vogelflug(leinwand) {
  const c = leinwand.getContext('2d');
  let fluegel, koerper, riss = null, fuer = '', fertig = false;
  function kraehe(x, y, laenge, drehung, schlag, stauch, alpha = 1) {
    fluegel ??= fluegelBauen(); koerper ??= koerperBauen();
    const s = laenge / E; c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(drehung); c.scale(s, s * stauch);
    for (const k of [-1, 1]) {
      c.save(); c.translate(k * E * .07, -E * .08); c.scale(k * (.45 + .55 * Math.cos(schlag)), 1); c.rotate(-schlag * .75);
      c.drawImage(fluegel, -E * .06, -E * .62); c.restore();
    }
    c.drawImage(koerper, -E * .5, -E * .55); c.restore();
  }
  // sek: Zeit seit Beginn des Anflugs. Gibt true zurück, wenn nur noch der Riss übrig ist.
  return function bild(sek, { W, H, foto, dpr, ohneVogel = false }) {
    const schluessel = [W, H, foto, dpr].join();
    if (fertig && schluessel === fuer) return true;
    if (schluessel !== fuer) { leinwand.width = W * dpr; leinwand.height = H * dpr; riss = null; fuer = schluessel; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const x = W / 2 + (ORT.x - .5) * foto, y = H / 2 + ORT.y * foto - foto * 1703 / 2560 / 2, L = SPANNE * foto, nach = sek - FLUG;
    if (!ohneVogel && sek < FLUG) {
      for (let i = 0; i < 3; i++) {    // Bewegungsunschärfe
        const u = Math.max(0, sek - i * .004), z = 1 + (1 - u / FLUG) * 16, w = 1 - 1 / z;
        kraehe(x + foto * .10 * w + Math.sin(u * 5) * L * .12 * w, y + foto * .035 * w, L / z, -.22 * w, Math.sin(u * 55) * .95 * Math.min(1, (FLUG - u) * 9), 1, [1, .45, .25][i]);
      }
    } else if (!ohneVogel && nach < KLEBEN + WEG) {
      const k = Math.max(0, nach - KLEBEN), z = 1 + k * k * 1.1 + k * 1.3, v = 1 - k / WEG;
      kraehe(x - foto * .03 * (1 - 1 / z), y + foto * .035 * (1 - 1 / z) + L * .05 * Math.min(1, nach / KLEBEN), L / z * (k ? 1 : 1.03), k * 1.5, k ? -.5 * Math.min(1, k * 2) + Math.sin(k * 3) * .1 : 0, k ? 1 : .93, Math.min(1, v * 3));
      const r = wuerfel(41);
      for (let i = 0; i < 6; i++) {    // einzelne Federn schweben davon
        const w = r() * 6.28, d = L * (.25 + (1 - Math.exp(-nach * 1.6)) * (.5 + r() * 1.1)), a = Math.min(1, v * 2);
        c.save(); c.globalAlpha = a * .9; c.translate(x + Math.cos(w) * d, y + Math.sin(w) * d * .8); c.scale(L / E, L / E);
        feder(c, 0, 0, w + nach * (r() - .5) * 2.4, E * (.13 + r() * .1), E * .045, '#23262f', '#08090c', .55); c.restore();
      }
    }
    if (nach >= 0) {
      riss ??= rissBauen(foto, dpr);
      const auf = Math.min(1, nach / .13);   // der Riss läuft in einem Wimpernschlag auseinander
      c.save(); if (auf < 1 && !ohneVogel) { c.beginPath(); c.arc(x, y, riss.R * (.2 + .8 * auf), 0, 7); c.clip(); }
      c.drawImage(riss.bild, x - riss.R, y - riss.R, riss.R * 2, riss.R * 2); c.restore();
    }
    return fertig = nach >= (ohneVogel ? 0 : KLEBEN + WEG);
  };
}
export const AUFPRALL = FLUG;
