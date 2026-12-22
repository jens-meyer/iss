import { laender } from './laender.js';

// ---- Einstellungen ----
const DREHUNG = 0.05;       // Grad pro Sekunde, kaum sichtbar
const START = { lon: 12, lat: 6 };   // Europa im mittleren Fenster
const ABSTAND = 3;          // Abstand der Kamera in Erdradien
const RADIUS = 0.66;        // Erdradius, gemessen in Fotobreiten
const MITTE_X = 0.505;      // Erdmitte im Foto
const MITTE_Y = 0.775;
const SONNE = norm([-0.92, 0.36, 0.30]);
const FOTO = 1703 / 2560;   // Seitenverhältnis des Fensterfotos
const WOLKEN = 0.5;         // Deckkraft der Wolken: 0 = keine, 1 = dicht
const VOGEL_NACH = 20;       // Sekunden, bis der Vogel gegen die Scheibe prallt
const HIMMEL = { weite: 0.55, lon: 103 };   // Sternenhimmel: Blickwinkel und Ausrichtung

const $ = id => document.getElementById(id);
const szene = $('szene'), erde = $('erde'), umriss = $('umriss'), fenster = $('fenster'), info = $('info');
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const RAD = Math.PI / 180;

function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }

// ---- Größe ----
let W, H, foto, brennweite, mx, my, dpr, schaerfe = 1;
function messen() {
  W = szene.clientWidth; H = szene.clientHeight;
  foto = Math.max(W, H / FOTO);
  dpr = Math.min(devicePixelRatio || 1, 2);
  fenster.style.width = foto + 'px';
  fenster.style.height = foto * FOTO + 'px';
  fenster.style.margin = `${-foto * FOTO / 2}px 0 0 ${-foto / 2}px`;
  umriss.width = W * dpr; umriss.height = H * dpr;
  erde.width = W * Math.min(dpr, 1.5) * schaerfe; erde.height = H * Math.min(dpr, 1.5) * schaerfe;
  brennweite = RADIUS * foto * Math.sqrt(ABSTAND * ABSTAND - 1);
}

// ---- Erde zeichnen ----
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 mitte; uniform float brenn, hoehe, wolkenweg, weite;
uniform vec3 sonne; uniform mat3 dreh, himmel;
uniform sampler2D tag, nacht, wolken, milch;
out vec4 farbe;
const float PI = 3.14159265, D = ${ABSTAND.toFixed(1)};
vec2 karte(vec3 n){
  float u = atan(n.x, n.z) / (2.*PI) + .5;
  float a = fract(u), b = fract(u + .5) - .5;          // vermeidet die Naht bei 180 Grad
  return vec2(fwidth(a) <= fwidth(b) + 1e-6 ? a : b, .5 - asin(clamp(n.y, -1., 1.)) / PI);
}
float wolke(vec2 u){                                   // weich, durchsichtig, dünne Schleier entfallen
  float w = texture(wolken, u, 1.2).r;
  return smoothstep(.22, 1.05, w) * ${WOLKEN.toFixed(2)};
}
vec3 milchstrasse(vec2 p){
  vec3 g = normalize(vec3(p.x, -p.y, -weite)) * himmel;
  float u = .5 - atan(g.x, g.z) / (2.*PI);
  vec3 m = textureLod(milch, vec2(u, .5 - asin(clamp(g.y, -1., 1.)) / PI), 0.).rgb;
  return pow(m, vec3(3.)) * .065;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, hoehe - gl_FragCoord.y) - mitte;
  vec3 r = normalize(vec3(p.x, -p.y, -brenn));
  vec3 o = vec3(0, 0, D);
  float b = dot(o, r), c = D*D - 1., q = b*b - c;
  // Kugelpunkt auch knapp neben dem Rand bestimmen, damit die Karte dort sauber bleibt
  vec3 n = normalize(o + r * (-b - sqrt(max(q, 0.))));
  vec3 g = n * dreh;
  vec2 uv = karte(g);
  vec2 uw = vec2(uv.x + wolkenweg, uv.y);
  vec3 t = texture(tag, uv).rgb, l = max(texture(nacht, uv).rgb - .34, 0.) * 1.5;   // nur Stadtlichter, kein Schimmer

  float w = wolke(uw);
  vec3 sg = sonne * dreh;                               // Wolkenschatten
  vec3 e = normalize(cross(vec3(0,1,0), g)), nn = cross(g, e);
  vec2 sv = vec2(dot(sg, e), -dot(sg, nn)) * .0016;
  float ws = wolke(uw + sv * vec2(.5, 1.));

  float nah = length(o + r * -b);   // kleinster Abstand zur Erdmitte
  float aa = fwidth(nah);
  float innen = 1. - smoothstep(1. - aa, 1. + aa, nah);

  float so = dot(n, sonne), licht = smoothstep(-.06, .30, so) * (.35 + .75 * max(so, 0.));
  float mu = max(dot(n, -r), 0.);
  t = pow(t, vec3(2.2));
  float meer = smoothstep(.0, .035, t.b - t.r * 1.25);
  t = mix(t * 1.65, t * 1.25 + vec3(.0, .006, .018), meer);
  vec3 f = t * (1. - .55 * ws * (1. - w));
  float glanz = pow(max(dot(reflect(-sonne, n), -r), 0.), 38.);
  f += vec3(1., .93, .8) * glanz * meer * .34;
  f = mix(f, vec3(.92, .95, 1.), w * .93);
  vec3 daemmer = mix(vec3(1., .46, .2), vec3(1), smoothstep(.0, .32, so));
  f *= licht * daemmer * 1.45;
  float n8 = smoothstep(.10, -.14, so);
  f += pow(l, vec3(2.0)) * vec3(1., .74, .42) * 2.6 * n8 * (1. - .75 * w);
  f += t * vec3(.0016, .002, .003) + w * vec3(.0015, .0022, .004);
  float dunst = pow(1. - mu, 3.2);
  float hl = smoothstep(-.18, .35, so);
  f = mix(f, vec3(.17, .42, .95) * hl, clamp(dunst * .82 + .05, 0., 1.) * hl);

  vec3 a = milchstrasse(p);
  vec3 rn = normalize(o + r * -b);
  float rs = smoothstep(-.22, .45, dot(rn, sonne));
  float x = max(nah - 1., 0.);
  a += (vec3(.16, .44, 1.) * exp(-x * 105.) * .8 + vec3(.55, .78, 1.) * exp(-x * 240.) * .55) * rs;
  vec3 k = mix(a, f, innen);
  k = 1. - exp(-k * 1.5);
  farbe = vec4(pow(k, vec3(1. / 2.2)), 1.);
}`;
// Echte Sterne nach Himmelskatalog
const SVS = `#version 300 es
in vec2 ort; in vec2 art; uniform vec2 mitte, bild; uniform float weite, rand, punkt; uniform mat3 himmel;
out vec3 licht; out float schein;
void main(){
  float a = ort.x * 3.14159265, d = ort.y * 1.57079633, mag = art.x * 10.2 - 1.5, bv = art.y * 2.55 - .4;
  vec3 v = himmel * vec3(cos(d) * sin(a), sin(d), cos(d) * cos(a));
  vec2 p = weite * vec2(v.x, -v.y) / max(-v.z, 1e-3), q = mitte + p;
  bool weg = v.z > -.05 || length(p) < rand;
  gl_Position = weg ? vec4(9.) : vec4(q.x / bild.x * 2. - 1., 1. - q.y / bild.y * 2., 0., 1.);
  float h = pow(10., -.4 * (mag - 3.2) * .38);
  schein = smoothstep(2.2, 0., mag);
  gl_PointSize = punkt * (2.9 + 1.6 * smoothstep(5., 1., mag) + 7. * schein);
  vec3 f = bv < .4 ? mix(vec3(.66, .77, 1.), vec3(1., .98, .96), clamp((bv + .3) / .7, 0., 1.)) : mix(vec3(1., .98, .96), vec3(1., .74, .5), clamp((bv - .4) / 1.3, 0., 1.));
  licht = f * min(h, 1.6) * smoothstep(1., 1.05, length(p) / rand);
}`;
const SFS = `#version 300 es
precision highp float; in vec3 licht; in float schein; out vec4 farbe;
void main(){
  float r = length(gl_PointCoord * 2. - 1.);
  float kern = exp(-r * r * mix(2.6, 24., schein)), hof = exp(-r * r * 5.) * .10 * schein;
  farbe = vec4(licht * (kern + hof) * smoothstep(1., .8, r), 1.);
}`;

const gl = erde.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let U, US, P, PS, feld, sternfeld, anzahl = 0, bereit = false;

function bauen(vs, fs, namen) {
  const pr = gl.createProgram();
  for (const [t, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); gl.attachShader(pr, s);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS))
    throw new Error(gl.getAttachedShaders(pr).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(pr));
  return [pr, Object.fromEntries(namen.map(n => [n, gl.getUniformLocation(pr, n)]))];
}
function programm() {
  [P, U] = bauen(VS, FS, ['mitte', 'brenn', 'hoehe', 'wolkenweg', 'weite', 'himmel', 'sonne', 'dreh', 'tag', 'nacht', 'wolken', 'milch']);
  [PS, US] = bauen(SVS, SFS, ['mitte', 'bild', 'weite', 'rand', 'punkt', 'himmel']);
  gl.useProgram(P);
  feld = gl.createVertexArray(); gl.bindVertexArray(feld);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(P, 'p');
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(U.tag, 0); gl.uniform1i(U.nacht, 1); gl.uniform1i(U.wolken, 2); gl.uniform1i(U.milch, 3);
  gl.uniform3fv(U.sonne, SONNE);
  gl.blendFunc(gl.ONE, gl.ONE);
  for (const i of [0, 1, 2, 3]) {                       // schwarze Platzhalter
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  }
}
async function sterneLaden() {
  const d = await (await fetch('bilder/sterne.bin')).arrayBuffer();
  sternfeld = gl.createVertexArray(); gl.bindVertexArray(sternfeld);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  const o = gl.getAttribLocation(PS, 'ort'), a = gl.getAttribLocation(PS, 'art');
  gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, 2, gl.SHORT, true, 6, 0);
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.UNSIGNED_BYTE, true, 6, 4);
  anzahl = d.byteLength / 6;
}

async function bild(platz, datei) {
  const a = await fetch('bilder/' + datei);
  if (!a.ok) throw new Error(datei);
  const b = await createImageBitmap(await a.blob());
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + platz);
  const alt = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, platz === 2 ? gl.R8 : gl.RGB8, platz === 2 ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, b);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const x = gl.getExtension('EXT_texture_filter_anisotropic');
  if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.deleteTexture(alt); b.close();
}

// ---- Drehung und Umrechnung ----
let lon = START.lon, lat = START.lat, M;
function drehung(lo, la) {
  const a = lo * RAD, b = la * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  // Zeilen: rechts, oben, zur Kamera (in Erdkoordinaten)
  return [[ca, 0, -sa], [-sa * sb, cb, -ca * sb], [sa * cb, sb, ca * cb]];
}
const flach = m => [0, 1, 2].flatMap(i => [m[0][i], m[1][i], m[2][i]]);
function aufBild(lo, la) {
  const a = lo * RAD, b = la * RAD, c = Math.cos(b), g = [Math.sin(a) * c, Math.sin(b), Math.cos(a) * c];
  const v = M.map(z => z[0] * g[0] + z[1] * g[1] + z[2] * g[2]);
  if (v[2] < 1 / ABSTAND) return null;                  // hinter dem Horizont
  const s = brennweite / (ABSTAND - v[2]);
  return [mx + v[0] * s, my - v[1] * s];
}
function aufErde(x, y) {
  const r = norm([x - mx, my - y, -brennweite]);
  const b = ABSTAND * r[2], q = b * b - ABSTAND * ABSTAND + 1;
  if (q < 0) return null;
  const t = -b - Math.sqrt(q), n = [r[0] * t, r[1] * t, ABSTAND + r[2] * t];
  const g = [0, 1, 2].map(i => M[0][i] * n[0] + M[1][i] * n[1] + M[2][i] * n[2]);
  return [Math.atan2(g[0], g[2]) / RAD, Math.asin(Math.max(-1, Math.min(1, g[1]))) / RAD];
}

// ---- Länder ----
const grenzen = {};
function laenderLaden() {
  for (const k of Object.keys(laender))
    fetch(`grenzen/${k}.json`).then(a => a.ok ? a.json() : Promise.reject(a.status)).then(ringe => {
      let w = 200, o = -200, s = 100, n = -100;
      for (const r of ringe) for (let i = 0; i < r.length; i += 2) {
        w = Math.min(w, r[i]); o = Math.max(o, r[i]); s = Math.min(s, r[i + 1]); n = Math.max(n, r[i + 1]);
      }
      grenzen[k] = { ringe, w, o, s, n };
    }).catch(e => console.warn('Grenze fehlt:', k, e));
}
function innerhalb(g, lo, la) {
  let drin = false;
  for (const r of g.ringe)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if ((r[i + 1] > la) !== (r[j + 1] > la) && lo < (r[j] - r[i]) * (la - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) drin = !drin;
  return drin;
}
function landBei(lo, la) {
  for (const k in grenzen) {
    const g = grenzen[k];
    if (lo < g.w || lo > g.o || la < g.s || la > g.n) continue;
    if (innerhalb(g, lo, la)) return k;
  }
  return null;
}
const stift = umriss.getContext('2d');
let leer = true, kasten = null;            // kasten: Fläche kleiner Länder auf dem Bildschirm
function umrissZeichnen(k, staerke) {
  if (!leer) { stift.clearRect(0, 0, umriss.width, umriss.height); leer = true; }
  if (!k || staerke < .01) return;
  leer = false;
  let l = 1e9, re = -1e9, o = 1e9, u = -1e9;
  const weg = new Path2D(), flaeche = new Path2D();
  for (const r of grenzen[k].ringe) {
    let vor = null, vl = 0, ganz = true; const pkt = [];
    for (let i = 0; i < r.length; i += 2) {
      const p = aufBild(r[i], r[i + 1]);
      if (!p) { ganz = false; vor = null; continue; }
      pkt.push(p);
      l = Math.min(l, p[0]); re = Math.max(re, p[0]); o = Math.min(o, p[1]); u = Math.max(u, p[1]);
      const datumsgrenze = Math.abs(r[i]) > 179.9 && Math.abs(vl) > 179.9;
      if (vor && !datumsgrenze) weg.lineTo(p[0], p[1]); else weg.moveTo(p[0], p[1]);
      vor = p; vl = r[i];
    }
    if (ganz) { pkt.forEach((p, i) => i ? flaeche.lineTo(...p) : flaeche.moveTo(...p)); flaeche.closePath(); }
  }
  kasten = re - l < 260 && u - o < 260 ? { l, r: re, o, u } : null;
  stift.setTransform(dpr, 0, 0, dpr, 0, 0);
  stift.globalAlpha = staerke; stift.lineJoin = stift.lineCap = 'round';
  stift.fillStyle = 'rgba(140,215,255,.13)'; stift.fill(flaeche, 'evenodd');
  stift.strokeStyle = 'rgba(70,175,255,.22)'; stift.lineWidth = 9; stift.stroke(weg);
  stift.strokeStyle = 'rgba(90,190,255,.45)'; stift.lineWidth = 4.5; stift.stroke(weg);
  stift.strokeStyle = '#f2fbff'; stift.lineWidth = 1.6; stift.stroke(weg);
  stift.setTransform(1, 0, 0, 1, 0, 0); stift.globalAlpha = 1;
}

// ---- Scheibe oder Rahmen? ----
let maske = null;
function maskeLesen() {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * FOTO);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(fenster, 0, 0, c.width, c.height);
  maske = { b: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
}
function durchScheibe(x, y) {
  if (!maske) return true;
  const u = Math.floor(((x - W / 2) / foto + .5) * maske.b), v = Math.floor(((y - H / 2) / (foto * FOTO) + .5) * maske.h);
  return u >= 0 && v >= 0 && u < maske.b && v < maske.h && maske.d[(v * maske.b + u) * 4 + 3] < 128;
}

// ---- Maus und Finger ----
let zeiger = null, tippen = false, zug = null, vx = 0, vy = 0;
const weite = (x, y) => Math.hypot(x, y);
function drehen(dx, dy) {                              // Punkte auf dem Bildschirm in Grad
  const f = (ABSTAND - 1) / brennweite / RAD * 1.25;
  lon -= dx * f; lat = Math.max(-75, Math.min(75, lat + dy * f));
}
szene.addEventListener('pointerdown', e => {
  if (e.button || zug || e.target.closest('button')) return;
  zug = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, t: e.timeStamp, los: false };
  vx = vy = 0;
  szene.setPointerCapture(e.pointerId);
});
szene.addEventListener('pointermove', e => {
  if (zug && e.pointerId === zug.id) {
    if (!zug.los && weite(e.clientX - zug.ax, e.clientY - zug.ay) > 6) { zug.los = true; aktiv = null; }
    if (zug.los) {
      const dx = e.clientX - zug.x, dy = e.clientY - zug.y, dt = Math.max(8, e.timeStamp - zug.t);
      drehen(dx, dy); vx += (dx / dt - vx) * .4; vy += (dy / dt - vy) * .4;
      const v = weite(vx, vy); if (v > 1.2) { vx *= 1.2 / v; vy *= 1.2 / v; }   // Schwung begrenzen
    }
    zug.x = e.clientX; zug.y = e.clientY; zug.t = e.timeStamp;
  }
  if (e.pointerType !== 'touch') { tippen = false; zeiger = e.target.closest('button') ? null : [e.clientX, e.clientY]; }
});
function loslassen(e) {
  if (!zug || e.pointerId !== zug.id) return;
  if (ruhig.matches || e.timeStamp - zug.t > 80) vx = vy = 0;   // vor dem Loslassen angehalten
  if (e.type === 'pointerup' && e.pointerType === 'touch') {
    tippen = true; aktiv = zug.los ? null : suche(e.clientX, e.clientY); zeiger = aktiv ? [e.clientX, e.clientY] : null;
  }
  zug = null;
}
szene.addEventListener('pointerup', loslassen);
szene.addEventListener('pointercancel', loslassen);
document.documentElement.addEventListener('pointerleave', () => { if (!tippen) zeiger = null; });

function suche(x, y) {
  if (!durchScheibe(x, y)) return null;
  const p = aufErde(x, y);
  return p && landBei(p[0], p[1]);
}

// ---- Infofenster ----
let aktiv = null, gezeigt = null, staerke = 0, ix = 0, iy = 0;
function infoZeigen() {
  if (aktiv && aktiv !== gezeigt) {
    const l = laender[aktiv], neu = (art, text) => Object.assign(document.createElement(art), { textContent: text });
    const kopf = neu('h2', l.name), teile = [kopf];
    if (l.flagge) { const f = new Image(); f.src = l.flagge; f.alt = 'Flag of ' + l.name; kopf.prepend(f); }
    if (l.text) teile.push(neu('p', l.text));
    if (l.zeilen) { const d = document.createElement('dl'); for (const [a, b] of l.zeilen) d.append(neu('dt', a), neu('dd', b)); teile.push(d); }
    info.replaceChildren(...teile);
    gezeigt = aktiv;
  }
  info.classList.toggle('da', !!aktiv);
  szene.style.cursor = zug?.los ? 'grabbing' : aktiv ? 'pointer' : zeiger && durchScheibe(...zeiger) ? 'grab' : '';
  if (aktiv && zeiger) {
    const b = info.offsetWidth, h = info.offsetHeight;
    // Kleine Länder: Fenster daneben oder darüber, damit nichts verdeckt wird. Große: an der Maus.
    const k = kasten || { l: zeiger[0] - 8, r: zeiger[0] + 8, o: zeiger[1] - 8, u: zeiger[1] + 8 };
    ix = k.r + 18; iy = zeiger[1] - h / 2;
    if (ix + b > W - 16) ix = k.l - 18 - b;
    if (ix < 16) { ix = zeiger[0] - b / 2; iy = k.o - h - 18 < 16 ? k.u + 18 : k.o - h - 18; }
    ix = Math.max(16, Math.min(W - b - 16, ix)); iy = Math.max(16, Math.min(H - h - 16, iy));
    info.style.transform = `translate(${ix}px, ${iy}px)`;
  }
}

// ---- Vogel ----
let vogel = null, aufprall = 0, geknallt = false;      // aufprall: Zeitpunkt in Millisekunden
async function vogelLaden() {
  const zeit = performance.now(), m = await import('./vogel.js');
  aufprall = zeit + VOGEL_NACH * 1000;
  const bild = m.vogelflug($('glas'));
  vogel = t => {
    const sek = (t - aufprall) / 1000 + m.AUFPRALL;
    if (sek < 0) return;
    bild(sek, { W, H, foto, dpr, ohneVogel: ruhig.matches });
    if (sek >= m.AUFPRALL && !geknallt) { geknallt = true; if (tonAn && klang) import('./ton.js').then(k => k.knall(klang, regler)); }
  };
}

// ---- Ablauf ----
let vorher = 0, tempo = 1, wolken = 0, langsam = 0, bilder = 0;
function schritt(t) {
  requestAnimationFrame(schritt);
  const roh = vorher ? t - vorher : 16, dt = Math.min(roh, 60) / 1000; vorher = t;
  tempo += ((aktiv || zug ? 0 : 1) - tempo) * (1 - Math.exp(-dt * 5));   // über einem Land bleibt die Erde stehen
  if (!ruhig.matches) { lon += DREHUNG * dt * tempo; wolken += dt * .00002; }
  if (!zug && weite(vx, vy) > .004) {                  // nach dem Ziehen sanft ausrollen
    drehen(vx * dt * 1000, vy * dt * 1000);
    const b = Math.exp(-dt * 4); vx *= b; vy *= b;
  }
  mx = W / 2 + foto * (MITTE_X - .5); my = H / 2 + foto * (MITTE_Y - FOTO / 2);
  M = drehung(lon, lat);

  if (bereit) {
    const k = erde.width / W;
    const sky = flach(drehung(lon + HIMMEL.lon, lat)), fs = HIMMEL.weite * foto * k;
    gl.viewport(0, 0, erde.width, erde.height);
    gl.useProgram(P); gl.bindVertexArray(feld); gl.disable(gl.BLEND);
    gl.uniform2f(U.mitte, mx * k, my * k); gl.uniform1f(U.brenn, brennweite * k); gl.uniform1f(U.hoehe, erde.height);
    gl.uniform1f(U.wolkenweg, wolken % 1); gl.uniform1f(U.weite, fs);
    gl.uniformMatrix3fv(U.himmel, false, sky);
    gl.uniformMatrix3fv(U.dreh, false, flach(M));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (anzahl) {
      gl.useProgram(PS); gl.bindVertexArray(sternfeld); gl.enable(gl.BLEND);
      gl.uniform2f(US.mitte, mx * k, my * k); gl.uniform2f(US.bild, erde.width, erde.height);
      gl.uniform1f(US.weite, fs); gl.uniform1f(US.rand, RADIUS * foto * k); gl.uniform1f(US.punkt, Math.max(1, k));
      gl.uniformMatrix3fv(US.himmel, false, sky);
      gl.drawArrays(gl.POINTS, 0, anzahl);
    }
    if (!tippen) aktiv = zeiger && !zug?.los && weite(vx, vy) < .03 ? suche(...zeiger) : null;
    staerke += ((aktiv ? 1 : 0) - staerke) * (1 - Math.exp(-dt * 11));
    if (aktiv && aktiv !== gezeigt) staerke = 0;
    umrissZeichnen(aktiv || gezeigt, Math.max(staerke, aktiv ? .02 : 0));
    infoZeigen();
    vogel?.(t);
    // Schwache Geräte: Erde etwas gröber zeichnen, damit es flüssig bleibt
    if (++bilder > 90 && roh < 250) {
      langsam += (roh - langsam) * .04;
      if (langsam > 27 && schaerfe > .5) { schaerfe *= .8; bilder = 0; langsam = 0; messen(); }
    }
  }
}

addEventListener('resize', messen);
messen(); my = H; mx = W / 2; M = drehung(lon, lat);
fenster.decode().then(maskeLesen).catch(() => {});

// ---- Ton ----
const knopf = $('ton');
let klang = null, regler = null, tonAn = false;
async function ton(an) {
  tonAn = an; knopf.setAttribute('aria-pressed', an);
  if (an && !klang) {
    klang = new AudioContext(); regler = klang.createGain(); regler.gain.value = 0; regler.connect(klang.destination);
    klang.resume();
    (await import('./ton.js')).weltraum(klang, regler);
  }
  if (!klang) return;
  if (tonAn) klang.resume();
  regler.gain.cancelScheduledValues(klang.currentTime);
  regler.gain.setTargetAtTime(tonAn ? .8 : 0, klang.currentTime, tonAn ? 1.2 : .15);
}
knopf.addEventListener('click', () => { removeEventListener('pointerup', erster); ton(!tonAn); });
// Browser erlauben Ton erst nach dem ersten Klick
function erster(e) { if (e.target.closest?.('button')) return; removeEventListener('pointerup', erster); ton(true); }
addEventListener('pointerup', erster);
document.addEventListener('visibilitychange', () => { if (klang) document.hidden ? klang.suspend() : tonAn && klang.resume(); });

function ersatz() { fenster.removeAttribute('srcset'); fenster.src = 'bilder/ersatz.webp'; }

if (!gl) ersatz();
else {
  try {
    programm();
    erde.addEventListener('webglcontextlost', () => { bereit = false; ersatz(); });
    requestAnimationFrame(schritt);
    await Promise.all([bild(0, 'tag-2k.webp'), bild(2, 'wolken-2k.webp'), sterneLaden()]);
    bereit = true; erde.classList.add('da');
    laenderLaden(); vogelLaden();
    // Scharfe Bilder erst danach
    const gross = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 && Math.max(W, H) * dpr > 1300 && !matchMedia('(pointer: coarse)').matches;
    const sparen = navigator.connection?.saveData;
    await bild(3, 'milchstrasse.webp'); await bild(1, 'nacht.webp');
    if (!sparen) { await bild(0, gross ? 'tag-8k.webp' : 'tag-4k.webp'); await bild(2, 'wolken.webp'); }
  } catch (e) { console.error(e); if (!bereit) ersatz(); }
}
