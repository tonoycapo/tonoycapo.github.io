/* Enlace corto de invitación (TYC3): bytes en vez de texto. Solo si todas las canciones son de la biblioteca y van sin re-armonizar.
   Cada canción es su huella (4 bytes), la fecha 2 y un acorde sencillo 1. Depende de struct.js. */
(function () {
'use strict';
const T = window.T, X = T.S;
const FEELS = ['', 'Natural', 'Esperanzadora', 'Íntima', 'Ascendente', 'Viaje', 'Reverente', 'Impactante', 'Dramática', 'Decidida', 'Continuidad', 'Cinematográfica', 'Flotante', 'Épica', 'Triunfal', 'Euforia', 'Expectante', 'Fluida', 'Luminosa', 'Sombría'];
const QS = ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', '7sus4', 'add9', '9', 'm9', 'maj9', '6', 'm6', 'dim', 'dim7', 'm7b5', 'aug', '5', 'madd9', '9sus4', '7b9', '4', '2'];
const NOTE = [...'CDEFGAB'].flatMap(l => [l, l + '#', l + 'b']), DAY0 = Date.UTC(2020, 0, 1), DAY = 864e5;
const setSig = i => parseInt(X.hash(String(i)), 36);
function pack3(v, known) {
  if (v.set.items.length > 60 || v.songs.some(s => s.rh || !known.has(X.sig(s)))) return null;
  const b = [], u8 = n => b.push(n & 255), u16 = n => { u8(n >> 8); u8(n); }, u32 = n => { u16(n >>> 16); u16(n & 65535); };
  const txt = (t, max) => { let c = [...(t || '')], e = new TextEncoder().encode(c.join('')); while (e.length > max) { c.pop(); e = new TextEncoder().encode(c.join('')); } u8(e.length); b.push(...e); };
  const chord = c => { const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(c) || [], n = NOTE.indexOf(m[1]), q = QS.indexOf(m[2]); if (n < 0 || q < 0) { u8(255); return txt(c, 24); } u8(n | (q ? 32 : 0) | (m[3] ? 64 : 0)); if (q) u8(q); if (m[3]) u8(NOTE.indexOf(m[3])); };
  const key = k => { const m = /^([A-G][#b]?)(m?)$/.exec(k); u8(NOTE.indexOf(m[1]) | (m[2] ? 32 : 0)); };
  const d = Date.parse((v.set.date || '') + 'T00:00:00Z'), h = /^(\d\d):(\d\d)$/.exec(v.set.time || ''), by = new Map(v.songs.map(s => [s.id, s]));
  u32(setSig(v.set.id)); u16(d >= DAY0 ? (d - DAY0) / DAY + 1 : 0); u16(h ? h[1] * 60 + +h[2] + 1 : 0); txt(v.from, 160); txt(v.set.name, 240); txt(v.set.note, 255); u8(v.set.items.length);
  v.set.items.forEach(it => {
    const s = by.get(it.songId), t = it.trans, tp = s.tempo; u32(parseInt(X.sig(s), 36));
    u8((it.key !== s.key ? 1 : 0) | (t ? 2 : 0) | (it.map ? 4 : 0) | (it.endKey ? 8 : 0) | (it.endChord ? 16 : 0) | (tp ? 32 : 0));
    if (it.key !== s.key) key(it.key); if (tp) { u16(tp.bpm); u8(tp.beats); }
    if (t) { const f = FEELS.indexOf(t.feel || ''); u8(f < 0 ? 255 : f); if (f < 0) txt(t.feel, 80); u8(t.chords.length); t.chords.forEach(chord); }
    if (it.map) { u8(it.map.length); it.map.forEach(m => { u16(m.s); u8(m.x); txt(m.l, 48); }); }
    if (it.endKey) key(it.endKey); if (it.endChord) chord(it.endChord);
  });
  return 'TYC3.' + X.b64(Uint8Array.from(b));
}
/* Devuelve la misma forma que TYC2, para que pase por las mismas revisiones. Lanza un error si está cortado, trae un valor desconocido o sobra algo. */
function unpack3(code, known) {
  const b = X.un64(code.slice(5)), bad = m => { throw new Error(m); }; let p = 0;
  const u8 = () => p < b.length ? b[p++] : bad('cortado'), u16 = () => u8() * 256 + u8(), u32 = () => u16() * 65536 + u16(), at = (a, i) => i < a.length ? a[i] : bad('dato');
  const txt = () => { const n = u8(); if (p + n > b.length) bad('cortado'); p += n; return new TextDecoder().decode(b.subarray(p - n, p)); };
  const chord = () => { const x = u8(); if (x === 255) return txt(); const n = at(NOTE, x & 31), q = x & 32 ? at(QS, u8()) : ''; return n + q + (x & 64 ? '/' + at(NOTE, u8()) : ''); };
  const key = () => { const x = u8(); return at(NOTE, x & 31) + (x & 32 ? 'm' : ''); }, two = x => String(x).padStart(2, '0');
  const hid = u32(), d = u16(), t = u16(), f = txt(), n = txt(), o = txt(), s = [], q = [], count = u8(); if (!count || count > 60) bad('dato');
  for (let j = 0; j < count; j++) {
    const h = u32().toString(36), g = u8(), song = known.get(h), r = [j, 0, 0, 0, 0, 0]; s.push([h, '']); r[1] = g & 1 ? key() : song ? song.key : 0;
    if (g & 32) s[j].push([u16(), u8()]);
    if (g & 2) { const e = u8(), feel = e === 255 ? txt() : at(FEELS, e); r[2] = ['', feel, Array.from({ length: u8() }, chord).join(' ')]; }
    if (g & 4) r[3] = Array.from({ length: u8() }, () => { const si = u16(), x = u8(); return [txt(), si, x]; });
    if (g & 8) r[4] = key(); if (g & 16) r[5] = chord(); q.push(r);
  }
  if (p !== b.length) bad('sobra');
  return { f, n, o, d: d ? new Date(DAY0 + (d - 1) * DAY).toISOString().slice(0, 10) : '', t: t ? two(Math.floor((t - 1) / 60)) + ':' + two((t - 1) % 60) : '', i: 'inv' + hid.toString(36), hid, s, q };
}
const readCode = async (text, known) => { const m = /TYC3\.[\w-]+/.exec(text); return m ? unpack3(m[0], known) : X.decode(text); };
Object.assign(X, { pack3, readCode, setSig });
})();
