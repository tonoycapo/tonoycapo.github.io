/* Estructura de la canción (secciones), limpieza de texto pegado e invitaciones. Depende de theory.js. */
(function () {
'use strict';
const T = window.T;
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const TYPES = { intro: 'Intro', estrofa: 'Estrofa', pre: 'Pre-coro', coro: 'Coro', post: 'Post-coro', puente: 'Puente', inst: 'Instrumental', mod: 'Modulación', final: 'Final', otra: 'Parte' };
const RULES = [
  ['pre', /\bpre\s?(coro|estribillo|refrao|chorus)|\bpre\b/], ['post', /\bpost?\s?(coro|chorus|refrao|estribillo)/],
  ['mod', /modula|subida|sube|cambio de tono|subir/], ['intro', /^(intro|introduccion|inicio|entrada|introducao)/],
  ['inst', /interlu|intermedio|instrumental|\bsolo\b|riff|\bpunteo|adorno|arreglo/], ['coro', /\bcoro|refr?ao|refrain|chorus|estribillo|\bcor\b/],
  ['puente', /puente|ponte|bridge/], ['final', /^(final|outro|ending|fin|cierre|coda|tag|terminar)/], ['estrofa', /vers[oe]|estrof|primeira|primera|segunda|tercera|terceira|cuarta|quarta|quinta|^parte/], ['mod', /bajada/]
];
const ORD = { primeira: 1, primera: 1, segunda: 2, tercera: 3, terceira: 3, cuarta: 4, quarta: 4, quinta: 5, i: 1, l: 1, ii: 2, iii: 3, iv: 4, v: 5 };
function classify(title) {
  const n = norm(title), hit = RULES.find(r => r[1].test(n)); if (!hit) return { type: 'otra', n: 0, x: 0 };
  const x = /(?:\bx\s?(\d)|\b(\d)\s?x)\b/.exec(n), base = n.replace(/\b(x\s?\d|\d\s?x)\b/g, ' ');
  let k = 0; const d = /\b(\d)\b/.exec(base.replace(/presets? \d+/, '')); if (d) k = +d[1];
  if (!k) for (const w of base.split(' ')) if (ORD[w]) { k = ORD[w]; break; }
  return { type: hit[0], n: k, x: x ? +(x[1] || x[2]) : 0 };
}
const lyricOf = it => it.type === 'pair' ? it.lyric : it.type === 'lyric' ? it.text : it.type === 'inline' ? it.segs.map(s => s.t).join('') : '';
const wordsOf = items => items.map(lyricOf).map(norm).filter(Boolean).join(' ').split(' ').filter(Boolean);
function alike(a, b) {
  if (a.length < 4 || b.length < 4) return false;
  const A = new Set(a), B = new Set(b); let k = 0; A.forEach(w => { if (B.has(w)) k++; });
  return k / Math.max(A.size, B.size) >= 0.72;
}
const NOLY = { intro: 1, inst: 1 };
/* Separa en estrofas lo que no trae título. Los títulos escritos por la persona siempre mandan. */
function split(P) {
  const explicit = P.secs.filter(s => s.title && !NOLY[classify(s.title).type]).length;
  const out = [];
  P.secs.forEach(sec => {
    const c = sec.title ? classify(sec.title) : null, open = !sec.title || explicit < 2 || NOLY[c.type];
    const st = [[]]; sec.items.forEach(it => { if (it.type === 'gap') st.push([]); else st[st.length - 1].push(it); });
    const parts = st.filter(x => x.length);
    if (!open || parts.length < 2) { out.push(sec.title ? sec : { ...sec, auto: true }); return; }
    // una estrofa de una sola línea suele ser un salto de más: se une a la anterior
    const bl = []; parts.forEach(p => {
      const ly = p.filter(lyricOf).length, prev = bl[bl.length - 1], chordOnly = !ly && p.some(i => i.type === 'chords' || i.type === 'mixed' || i.type === 'tab');
      const pl = prev && prev.filter(lyricOf).length;
      if (prev && ((ly === 1 && pl && pl < 4) || (!ly && !chordOnly) || (chordOnly && !pl) || (ly && prev.every(i => i.type === 'note')))) prev.push({ type: 'gap' }, ...p); else bl.push(p.slice());
    });
    bl.forEach((items, i) => {
      if (i === 0 && sec.title) out.push({ ...sec, items });
      // tras un título (p. ej. "Intro") solo se separa lo que ya es letra
      else if (sec.title && !items.some(lyricOf) && out.length) out[out.length - 1].items.push({ type: 'gap' }, ...items);
      else out.push({ title: '', items, auto: true, ln: items[0].ln });
    });
  });
  const real = out.filter(s => s.items.length); P = { ...P, secs: out };
  // nombres sugeridos: lo que se repite es el coro
  const au = real.filter(s => s.auto); if (!au.length) return P;
  au.forEach(s => { s.w = wordsOf(s.items); });
  const groups = []; au.forEach((s, i) => { const g = s.w.length ? groups.find(g => alike(g[0].w, s.w)) : null; if (g) g.push(s); else groups.push([s]); });
  const hasCoro = out.some(s => s.title && classify(s.title).type === 'coro');
  const rep = groups.filter(g => g.length > 1).sort((a, b) => b.length - a.length || b[0].w.length - a[0].w.length);
  const names = new Map(); if (!hasCoro && rep.length) names.set(rep[0], 'Coro'); else if (hasCoro) { const c = out.find(s => s.title && classify(s.title).type === 'coro' && s.items.length), g = c && groups.find(g => alike(g[0].w, wordsOf(c.items))); if (g) names.set(g, 'Coro'); }
  const usedN = new Set(out.filter(s => s.title).map(s => classify(s.title)).filter(c => c.type === 'estrofa' && c.n).map(c => c.n)), nextN = () => { let n = 1; while (usedN.has(n)) n++; usedN.add(n); return n; }, k = out.filter(s => s.title && classify(s.title).type === 'estrofa').length; const first = real[0], last = real[real.length - 1];
  const verses = groups.filter(g => g[0].w.length && !names.has(g)).length;
  groups.forEach(g => {
    if (!g[0].w.length) { const s = g[0]; s.label = s === first ? 'Intro' : s === last ? 'Final' : 'Instrumental'; return; }
    const nm = names.get(g) || (verses + k === 1 ? 'Estrofa' : 'Estrofa ' + nextN()); g.forEach(s => { s.label = nm; });
  });
  return P;
}
/* Índice para la barra de secciones: [{si, label, type, x, go}] */
function index(P) {
  const L = P.secs.map((s, si) => { const c = classify(s.title || s.label || ''); return { si, ...c, title: s.title || s.label || '', empty: !s.items.length, auto: !!s.auto, w: wordsOf(s.items) }; });
  Object.keys(TYPES).forEach(t => {
    const g = L.filter(x => x.type === t), un = g.filter(x => !x.n && !x.empty); let used = new Set(g.map(x => x.n).filter(Boolean));
    if ((t === 'estrofa' || t === 'puente') && un.length > 1) { const seen = []; let k = 0; un.forEach(x => { const o = seen.find(y => alike(y.w, x.w)); if (o) { x.n = o.n; return; } do k++; while (used.has(k)); x.n = k; used.add(k); seen.push(x); }); }
  });
  L.forEach(x => {
    x.label = x.type === 'otra' ? (x.title ? (x.title.length > 16 ? x.title.slice(0, 15).trim() + '…' : x.title) : 'Canción') : TYPES[x.type] + (x.n ? ' ' + x.n : '');
    x.go = x.si;
    if (x.empty) { const o = L.find(y => y !== x && !y.empty && y.type === x.type && y.n === x.n) || L.find(y => !y.empty && y.type === x.type) || L.find(y => !y.empty && y.si > x.si); if (o) x.go = o.si; }
  });
  return L;
}
const NAMES = ['Intro', 'Estrofa', 'Estrofa 1', 'Estrofa 2', 'Estrofa 3', 'Estrofa 4', 'Estrofa 5', 'Estrofa 6', 'Pre-coro', 'Coro', 'Coro 2', 'Post-coro', 'Puente', 'Puente 2', 'Instrumental', 'Modulación', 'Final'];
/* Escribe los títulos elegidos en el texto. names[si]: texto, '' = unir a la anterior, null = dejar igual */
function write(text, P, names) {
  const lines = String(text || '').replace(/\r/g, '').split('\n'), edits = [];
  P.secs.forEach((s, si) => {
    const nm = names[si], at = s.title ? s.ln : (s.items[0] && s.items[0].ln); if (at == null || (nm == null && s.title)) return;
    const title = nm == null ? s.label || '' : nm; if (s.title && title === s.title) return;
    edits.push({ at, title, had: !!s.title, inl: s.inl });
  });
  edits.sort((a, b) => b.at - a.at).forEach(e => {
    if (!e.had) { if (e.title) lines.splice(e.at, 0, '[' + e.title + ']'); return; }
    if (e.inl != null) { lines[e.at] = lines[e.at].slice(e.inl).replace(/^\s+/, ''); if (e.title) lines.splice(e.at, 0, '[' + e.title + ']'); }
    else if (e.title) lines[e.at] = '[' + e.title + ']'; else lines.splice(e.at, 1);
  });
  return lines.join('\n');
}

/* ---------- Texto pegado ---------- */
const JUNK = /^(cifra club|la ?cuerda(\.net)?|acordes(\s.*)?|letra y acordes.*|cifra:?.*principal.*|imprimir|compartir|compartilhar|publicidad|publicidade|anuncio|advertisement|cerrar|fechar|men[uú]|buscar|ver (v[ií]deo|videoaula|todo).*|videoaula.*|video ?clase.*|afinador|metr[oó]nomo|diccionario.*|dicion[aá]rio.*|auto ?(scroll|rolagem|desplazamiento).*|texto|restaurar|a[ñn]adir a.*|adicionar .*|agregar a.*|favorit.*|simplificar.*|\d[\d.,]* ?(k|mil|m)? ?(exibi[cç][oõ]es|visitas|vistas|visualizaciones|reproducciones).*|https?:\/\/\S+|www\.\S+|p[aá]gina inicial|inicio|comentarios.*|corregir.*|corrigir.*|enviar (correcci[oó]n|tablatura).*|colabora.*|contribu.*|m[aá]s canciones.*|tonalidad|tom|transportar|capotraste|\+|-|a[+-]|½ tom|½ tono)$/i;
const cap1 = s => s.replace(/(^|\s)(\S)/, (a, b, c) => b + c.toUpperCase());
function fromUrl(text) {
  const m = /https?:\/\/(?:[\w-]+\.)?(cifraclub\.com(?:\.br)?|lacuerda\.net)\/([^\s?#"”]+)/i.exec(text || ''); if (!m) return null;
  const p = m[2].split('/').filter(Boolean).map(x => { try { x = decodeURIComponent(x); } catch (e) {} return x.replace(/\.(s?html?|php)$/, '').replace(/[-_]+/g, ' ').trim(); });
  if (p.length < 2) return null;
  return { artist: p[0].replace(/(^|\s)\S/g, x => x.toUpperCase()), title: cap1(p[1].replace(/\s\d$/, '')) };
}
/* Deja un texto copiado de una página listo para guardar. No descarga nada: solo limpia lo que la persona pegó. */
function clean(raw, subject) {
  let t = String(raw || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\u200e\u200f\ufeff]/g, '').replace(/\t/g, '    ');
  const u = fromUrl(t) || fromUrl(subject) || {};
  t = t.replace(/\s*https?:\/\/\S+\s*$/, ''); if (/^\s*["“][\s\S]*["”]\s*$/.test(t)) t = t.replace(/^\s*["“]/, '').replace(/["”]\s*$/, '');
  let L = t.split('\n').map(x => x.replace(/\s+$/, ''));
  // algunas páginas pegan una línea en blanco entre cada renglón
  const full = L.filter(Boolean).length; let dbl = 0; L.forEach((x, i) => { if (x && L[i + 1] === '' && L[i + 2]) dbl++; });
  if (full > 6 && dbl > full * 0.75) L = L.filter((x, i) => x || !L[i - 1] === true || L[i + 1] === '');
  const music = x => T.isChordLine(x) || /^\s*\[/.test(x) || (T.sectionTitle(x) && !/^\s*(solo|parte)/i.test(x));
  const a = L.findIndex(music); let title = '', artist = '';
  if (a > 0) {
    const head = L.slice(0, a).filter(x => x.trim() && !JUNK.test(x.trim())), meta = head.filter(x => /^\s*(tono|tom|key|tonalidad|capo|afinaci)/i.test(x)), rest = head.filter(x => !meta.includes(x)).map(x => x.trim());
    if (rest.length && rest.length <= 4) { title = rest[0]; artist = rest[1] || ''; const m = /^(.{2,60}?)\s+[-–—|]\s+(.{2,60})$/.exec(title); if (m && !artist) { title = m[1]; artist = m[2]; } L = [...meta, ...(meta.length ? [''] : []), ...L.slice(a)]; }
    else L = L.filter((x, i) => i >= a || !JUNK.test(x.trim()));
  }
  let e = L.length; while (e > 0 && (!L[e - 1].trim() || JUNK.test(L[e - 1].trim()))) e--; L = L.slice(0, e);
  L = L.filter(x => !/^\s*(https?:\/\/\S+|cifra club|lacuerda\.net|publicidade?|anuncio)\s*$/i.test(x));
  const cut = s => s.length > 70 ? '' : s;
  return { text: L.join('\n').replace(/\n{3,}/g, '\n\n').trim().length ? L.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '') : '', title: cut(u.title || title || ''), artist: cut(u.artist || artist || '') };
}

/* ---------- Invitación a un servicio ---------- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u8, st) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(st)).arrayBuffer());
/* Formato corto para enlaces (TYC2). Las canciones de la biblioteca que trae la app viajan solo con su huella y título;
   las creadas o editadas, completas. sig(canción) → huella. */
const sig = s => hash(s.key + '|' + s.text);
function packInvite(v, known) {
  const ix = new Map();
  const s = v.songs.map((x, i) => { ix.set(x.id, i); const h = sig(x), r = known.has(h) ? [h, x.title] : [{ i: x.id, a: x.artist, k: x.key, x: x.text }, x.title]; if (x.tempo || x.rh) r.push(x.tempo ? [x.tempo.bpm, x.tempo.beats] : 0); if (x.rh) r.push(x.rh); return r; });
  const q = v.set.items.map(it => { const r = [ix.get(it.songId), it.key, it.trans ? [it.trans.name || '', it.trans.feel || '', it.trans.chords.join(' ')] : 0, it.map ? it.map.map(m => [m.l, m.s, m.x]) : 0, it.endKey || 0, it.endChord || 0]; while (!r[r.length - 1]) r.pop(); return r; });
  return { f: v.from, n: v.set.name, d: v.set.date, t: v.set.time, o: v.set.note, i: v.set.id, l: v.look, s, q };
}
// known: Map huella → canción. Devuelve la invitación en el formato de siempre y los títulos que faltan.
function unpackInvite(p, known) {
  if (!p || !Array.isArray(p.s) || !Array.isArray(p.q)) return null; const miss = [];
  const songs = p.s.slice(0, 80).map((r, i) => { if (!Array.isArray(r)) return null; const e = r[0]; let o;
    if (typeof e === 'string') { const k = known.get(e); if (!k) { miss.push(str(r[1], 120)); return null; } o = { id: k.id, title: k.title, artist: k.artist, key: k.key, text: k.text }; }
    else if (e && typeof e === 'object') o = { id: e.i, title: r[1], artist: e.a, key: e.k, text: e.x }; else return null;
    if (Array.isArray(r[2])) o.tempo = { bpm: r[2][0], beats: r[2][1] }; if (r[3]) o.rh = r[3]; return o; });
  const items = p.q.slice(0, 60).filter(r => Array.isArray(r) && songs[r[0]]).map(r => { const it = { songId: songs[r[0]].id, key: r[1] };
    if (Array.isArray(r[2])) it.trans = { name: r[2][0], feel: r[2][1], chords: str(r[2][2], 400).split(' ') }; if (Array.isArray(r[3])) it.map = r[3].filter(Array.isArray).map(m => ({ l: m[0], s: m[1], x: m[2] })); if (r[4]) it.endKey = r[4]; if (r[5]) it.endChord = r[5]; return it; });
  return { miss, inv: { app: 'tono-y-capo', kind: 'servicio', v: 1, from: p.f, look: p.l, set: { id: p.i, name: p.n, date: p.d, time: p.t, note: p.o, items }, songs: songs.filter(Boolean) } };
}
const encode2 = async p => (await encode(p)).replace('TYC1.', 'TYC2.');
const encode = async o => 'TYC1.' + b64(await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')));
// Descomprime con tope: un enlace corto puede esconder gigabytes ("bomba" de compresión)
const MAX_CODE = 400000, MAX_OUT = 6e6;
async function inflate(u8) {
  const rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > MAX_OUT) { rd.cancel().catch(() => {}); throw new Error('demasiado grande'); } parts.push(value); }
  const out = new Uint8Array(n); let p = 0; parts.forEach(x => { out.set(x, p); p += x.length; }); return out;
}
async function decode(text) {
  const m = /TYC[12]\.([\w-]{40,})/.exec(text || ''); if (!m || m[1].length > MAX_CODE) return null;
  return JSON.parse(new TextDecoder().decode(await inflate(un64(m[1]))));
}
/* Solo es un enlace de invitación si coincide entero: https, el sitio exacto, un estilo conocido y nada más. Devuelve el código o null. */
function linkCode(url, host) {
  const u = String(url || '').trim(), m = /^https:\/\/([a-z0-9.-]+)\/i\/(?:madera|noche|alba)\/#(TYC[23]\.[\w-]{24,60000})$/.exec(u) || /^tonoycapo:\/\/(i)\/(TYC[23]\.[\w-]{24,60000})$/.exec(u);
  return m && (m[1] === 'i' ? u.startsWith('tonoycapo:') : !!host && m[1] === host) ? m[2] : null;
}
// Sin caracteres de control ni los que invierten la dirección del texto (sirven para disfrazar nombres)
const str = (x, n) => typeof x === 'string' ? x.slice(0, n).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '') : '';
const line = (x, n) => str(x, n).replace(/\s+/g, ' ').trim();
const KEY = /^[A-G][#b]?m?$/, key = (k, d) => KEY.test(k) ? k : d;
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
/* Lo que llega de fuera (enlace, tarjeta, archivo, respaldo) no es de fiar: solo pasan los campos conocidos, con su forma y tamaño. */
const chord = c => { const s = line(c, 24); return s && T.parseChord(s) ? s : null; };
const num = (x, a, b, z) => Number.isFinite(+x) ? Math.max(a, Math.min(b, Math.round(+x))) : z;
const id = x => typeof x === 'string' && /^[\w~.-]{1,120}$/.test(x) && !(x in {}) ? x : null; // fuera __proto__, constructor…
const TEXT_MAX = 30000;
function cleanSong(s) {
  if (!s || typeof s !== 'object' || !id(s.id)) return null; const text = str(s.text, TEXT_MAX).split('\n').slice(0, 1500).map(l => l.slice(0, 400)).join('\n'); if (!text.trim()) return null;
  return { id: s.id, title: line(s.title, 120) || 'Sin título', artist: line(s.artist, 120), key: key(s.key, 'C'), text };
}
const cleanTempo = t => t && typeof t === 'object' && +t.bpm > 0 ? { bpm: num(t.bpm, 30, 260, 72), beats: [2, 3, 4, 6].includes(+t.beats) ? +t.beats : 4 } : null;
function cleanRh(r0) {
  if (!r0 || !r0.m || typeof r0.m !== 'object') return null; const m = {};
  Object.keys(r0.m).slice(0, 600).forEach(n => { const r = r0.m[n]; if (!/^\d{1,4}$/.test(n) || !r || !Array.isArray(r.to)) return;
    const to = r.to.slice(0, 4).filter(x => Array.isArray(x) && Number.isInteger(x[0]) && typeof x[1] === 'string' && x[1].length < 14 && (x[2] == null || Number.isInteger(x[2]))).map(x => [T.mod(x[0]), x[1], x[2] == null ? null : T.mod(x[2])]).filter(x => { try { return !!T.quality(x[1]) && !/[<>&"'\s]/.test(x[1]); } catch (e) { return false; } });
    if (to.length) m[n] = { o: line(r.o, 24), to, t: T.H && Object.hasOwn(T.H.TECH, r.t) ? r.t : 'color', ...(r.man ? { man: 1 } : {}) }; });
  return Object.keys(m).length ? { style: /^[a-z]{1,12}$/.test(r0.style) ? r0.style : null, lvl: num(r0.lvl, 1, 3, 2), ...(r0.off === true ? { off: true } : {}), m } : null;
}
// has(id) → tono de la canción, o null si no existe
function cleanItems(a, keyOf, capo) {
  return a.slice(0, 60).filter(it => it && typeof it === 'object' && id(it.songId) && keyOf(it.songId)).map(it => {
    const o = { songId: it.songId, key: key(it.key, keyOf(it.songId)), capo: capo ? num(it.capo, 0, 11, 0) : 0 };
    if (Array.isArray(it.map)) { const m = it.map.slice(0, 60).filter(x => x && Number.isInteger(x.s) && x.s >= 0 && x.s < 500).map(x => ({ l: line(x.l, 24), s: x.s, x: num(x.x, 1, 9, 1) })); if (m.length) o.map = m; }
    if (key(it.endKey)) o.endKey = it.endKey; if (chord(it.endChord)) o.endChord = chord(it.endChord);
    if (it.trans && Array.isArray(it.trans.chords)) { const ch = it.trans.chords.slice(0, 16).map(chord).filter(Boolean); if (ch.length) o.trans = { name: line(it.trans.name, 60), feel: line(it.trans.feel, 40), chords: ch }; }
    return o;
  });
}
const cleanDate = d => typeof d === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d)) ? d : null;
const cleanSet = (s, items) => ({ id: id(s.id) || 'inv' + hash(JSON.stringify(items)), name: line(s.name, 80) || 'Servicio', date: cleanDate(s.date), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(s.time) ? s.time : '', note: str(s.note, 240), items });
function readInvite(d) {
  if (!d || d.app !== 'tono-y-capo' || d.kind !== 'servicio' || !d.set || !Array.isArray(d.set.items) || !Array.isArray(d.songs)) return null;
  const songs = new Map();
  d.songs.slice(0, 80).forEach(s => { const o = cleanSong(s); if (!o) return; const t = cleanTempo(s.tempo), r = cleanRh(s.rh); if (t) o.tempo = t; if (r) { Object.values(r.m).forEach(x => { x.man = 1; }); delete r.off; o.rh = r; } songs.set(o.id, o); });
  const items = cleanItems(d.set.items, x => songs.has(x) ? songs.get(x).key : null); if (!items.length) return null;
  return { from: line(d.from, 60), look: ['madera', 'noche', 'alba'].includes(d.look) ? d.look : '', set: cleanSet(d.set, items), songs };
}
// Respaldo completo: mismas reglas, con el capo y la vista de cada canción
function readBackup(d, keyOf) {
  if (!d || !Array.isArray(d.songs)) return null; const songs = [], keys = new Map(), pick = (o, f) => { const r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, 5000).forEach(k => { const v = id(k) && f(o[k]); if (v) r[k] = v; }); return r; };
  d.songs.slice(0, 5000).forEach(s => { const o = cleanSong(s); if (!o) return; if (s.view && typeof s.view === 'object') o.view = { key: key(s.view.key, o.key), capo: num(s.view.capo, 0, 11, 0) }; songs.push(o); keys.set(o.id, o.key); });
  const sets = (Array.isArray(d.sets) ? d.sets : []).slice(0, 1000).filter(s => s && Array.isArray(s.items)).map(s => { const x = cleanSet(s, cleanItems(s.items, i => keys.get(i) || keyOf(i), true)); if (s.recv) x.recv = 1; return x; });
  return { songs, sets, tempo: pick(d.tempo, cleanTempo), rh: pick(d.rh, cleanRh), favs: pick(d.favs, v => v ? v === true ? true : 1 : null), res: Array.isArray(d.res) ? d.res : [] };
}
T.S = { split, index, classify, write, NAMES, TYPES, clean, fromUrl, encode, encode2, decode, sig, b64, un64, packInvite, unpackInvite, linkCode, readInvite, readBackup, line, hash, norm };
})();
