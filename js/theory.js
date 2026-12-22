window.T = window.T || {};
/* Tono y Capo — motor de teoría musical para guitarra.
   Acordes, tonalidades, capo, digitaciones, rearmonización y modulación. */
(function () {
'use strict';

const SH = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FL = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const LP = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
const mod = n => ((n % 12) + 12) % 12;

function pcOf(n) {
  let p = LP[n[0]];
  for (const c of n.slice(1)) p += (c === '#' || c === '♯') ? 1 : (c === 'b' || c === '♭') ? -1 : 0;
  return mod(p);
}
// Tonalidades que se escriben con bemoles (F, Bb, Eb, Ab, Db y sus relativas menores)
function flatPref(pc, minor) { const M = minor ? mod(pc + 3) : mod(pc); return [5,10,3,8,1].includes(M); }
function nn(pc, fl) { return (fl ? FL : SH)[mod(pc)]; }
function parseKey(k) {
  const m = /^([A-G][#b]?)(m?)$/.exec((k || '').trim());
  return m ? { pc: pcOf(m[1]), minor: !!m[2] } : { pc: 0, minor: false };
}
function keyName(pc, minor) { return nn(pc, flatPref(pc, minor)) + (minor ? 'm' : ''); }
const ALL_KEYS = minor => Array.from({ length: 12 }, (_, i) => keyName(i, minor));

/* ---------- Acordes ---------- */
const TOK = ['mmaj7','maj13','maj9','maj7','maj','M9','M7','Δ7','Δ','min','dim7','dim','º7','º','°7','°','ø7','ø',
  'aug','sus4','sus2','sus','add13','add11','add9','add4','add2','b13','#11','b9','#9','b5','#5','13','11','m','-','+','9','7','6','5','4','2'];

function qTokens(q) {
  q = q.replace(/[()\s]/g, '');
  const out = []; let i = 0;
  while (i < q.length) {
    const t = TOK.find(t => q.startsWith(t, i));
    if (!t) return null;
    out.push(t); i += t.length;
  }
  return out;
}

const qCache = new Map();
function quality(q) {
  if (qCache.has(q)) return qCache.get(q);
  const tk = qTokens(q.replace('6/9', '6add9'));
  let res = null;
  if (tk) {
    let third = 4, fifth = 7, maj = false, dim = false; const ext = new Set();
    for (const t of tk) {
      switch (t) {
        case 'm': case 'min': case '-': third = 3; break;
        case 'maj': case 'Δ': maj = true; break;
        case 'maj7': case 'M7': case 'Δ7': ext.add(11); break;
        case 'maj9': case 'M9': ext.add(11); ext.add(2); break;
        case 'maj13': ext.add(11); ext.add(2); ext.add(9); break;
        case 'mmaj7': third = 3; ext.add(11); break;
        case 'dim': case 'º': case '°': third = 3; fifth = 6; dim = true; break;
        case 'dim7': case 'º7': case '°7': third = 3; fifth = 6; ext.add(9); break;
        case 'ø': case 'ø7': third = 3; fifth = 6; ext.add(10); break;
        case 'aug': case '+': case '#5': fifth = 8; break;
        case 'b5': fifth = 6; break;
        case 'sus4': case 'sus': case '4': third = 5; break;
        case 'sus2': third = 2; break;
        case 'add9': case 'add2': case '2': ext.add(2); break;
        case 'add11': case 'add4': ext.add(5); break;
        case 'add13': case '6': ext.add(9); break;
        case '5': third = null; break;
        case '7': ext.add(dim ? 9 : (maj ? 11 : 10)); break;
        case '9': ext.add(maj ? 11 : 10); ext.add(2); break;
        case '11': ext.add(maj ? 11 : 10); ext.add(2); ext.add(5); break;
        case '13': ext.add(maj ? 11 : 10); ext.add(2); ext.add(9); break;
        case 'b9': ext.add(1); break;
        case '#9': ext.add(3); break;
        case '#11': ext.add(6); break;
        case 'b13': ext.add(8); break;
      }
    }
    const pcs = [0]; if (third != null) pcs.push(third); pcs.push(fifth);
    ext.forEach(e => { if (!pcs.includes(e)) pcs.push(e); });
    const req = pcs.filter(p => !(p === 7 && fifth === 7));
    while (req.length > 4) {
      const i = req.indexOf(2);
      if (i > 0) { req.splice(i, 1); continue; }
      const j = req.indexOf(9);
      if (j > 0) { req.splice(j, 1); continue; }
      break;
    }
    res = { pcs, req, minor: third === 3 };
  }
  qCache.set(q, res);
  return res;
}

const CRX = /^([A-G])([#b♯♭]?)([^\/]*)(?:\/(.+))?$/;
function parseChord(s) {
  s = (s || '').trim();
  const m = CRX.exec(s); if (!m) return null;
  let q = m[3], bass = m[4];
  if (bass && /^\d+$/.test(bass)) { q += '/' + bass; bass = null; }
  if (bass && !/^[A-G][#b♯♭]?$/.test(bass)) return null;
  const Q = quality(q); if (!Q) return null;
  return { root: pcOf(m[1] + m[2]), q, bass: bass ? pcOf(bass) : null, Q, src: s };
}
// Nombres con ortografía coherente: bemoles en tonos con bemol y en grados b2, b3, b6, b7
const LET = 'CDEFGAB', LPC = [0,2,4,5,7,9,11];
function namer(keyPc, minor) {
  const kf = flatPref(keyPc, minor);
  return pc => nn(pc, kf || [1,3,8,10].includes(mod(pc - keyPc)));
}
function relName(rootName, iv, pc, fallback) {
  const steps = [0,1,1,2,2,3,3,4,5,5,6,6][iv];
  const L = LET[(LET.indexOf(rootName[0]) + steps) % 7];
  let acc = mod(pc - LPC[LET.indexOf(L)]); if (acc > 6) acc -= 12;
  return acc === 0 ? L : acc === 1 ? L + '#' : acc === -1 ? L + 'b' : fallback;
}
function chordName(ch, shift, nm) {
  if (mod(shift) === 0 && ch.src) return ch.src;
  const r = nm(ch.root + shift); let s = r + ch.q;
  if (ch.bass != null) { const bp = mod(ch.bass + shift); s += '/' + relName(r, mod(ch.bass - ch.root), bp, nm(bp)); }
  return s;
}
function fmt(ch, shift, fl) {
  return nn(ch.root + shift, fl) + ch.q + (ch.bass != null ? '/' + nn(ch.bass + shift, fl) : '');
}
// Números relativos a la escala de la tonalidad (mayor o menor natural)
const DEG = ['1','b2','2','b3','3','4','#4','5','b6','6','b7','7'];
const DEG_MIN = ['1','b2','2','3','#3','4','#4','5','6','#6','7','#7'];
const degs = minor => minor ? DEG_MIN : DEG;
function numberName(ch, keyPc, minor) {
  const G = degs(minor);
  return G[mod(ch.root - keyPc)] + ch.q + (ch.bass != null ? '/' + G[mod(ch.bass - keyPc)] : '');
}

/* ---------- Lectura de canciones (acordes sobre letra, ChordPro) ---------- */
const SOLF = { DO:'C', RE:'D', MI:'E', FA:'F', SOL:'G', LA:'A', SI:'B' };
// Normaliza escrituras comunes: notación latina, 7M, 9+, (4/9), FM, D/F#m, C#9(G)…
function cleanChord(s) {
  const m = /^(DO|RE|MI|FA|SOL|LA|SI|Do|Re|Mi|Fa|Sol|La|Si)(.*)$/.exec(s);
  if (m && (m[1] === m[1].toUpperCase() || m[2]) && (m[2] === '' || /^[#b♯♭mM0-9(\/°ºsSadij+\-]/.test(m[2]))) s = SOLF[m[1].toUpperCase()] + m[2];
  s = s.replace(/\/(DO|RE|MI|FA|SOL|LA|SI)/i, (x, n) => '/' + SOLF[n.toUpperCase()]);
  s = s.replace(/sus/ig, 'sus').replace(/7M/g, 'maj7').replace(/\(9\+\)|9\+/g, '#9').replace(/\(9-\)|9-/g, 'b9')
    .replace(/\(5\+\)|5\+/g, '#5').replace(/\(4\/9\)/g, 'sus4add9').replace(/\(9\)/g, '(add9)').replace(/\(11\)/g, '(add11)')
    .replace(/\(4\)/g, 'sus4').replace(/\(?omit3\)?/g, '5').replace(/\(add2\)/g, '(add9)').replace(/\(([A-G][#b]?)\)$/, '/$1')
    .replace(/^([A-G][#b♯♭]?)M$/, '$1').replace(/\/([A-G][#b]?)m$/, '/$1').replace(/^([A-G][#b]?)º/, '$1º');
  return s;
}
const tCache = new Map();
// Analiza un token: separador, acorde (con adornos como paréntesis o //) o nada
function tokInfo(t) {
  if (tCache.has(t)) return tCache.get(t);
  let r = null;
  if (/^[-–—|\/\\.:()%*~·]+$/.test(t) || /^[(\[]?\d*\s?[x×]\s?\d*[)\]]?$/i.test(t) || /^\(?\d+\s?veces\)?$/i.test(t) || /^\d+\/\d+$/.test(t)) r = { kind: 'sep' };
  else {
    let pre = '', post = '', core = t;
    const m = /^[(\[\/]+/.exec(core); if (m) { pre = m[0]; core = core.slice(pre.length); }
    for (;;) {
      const e = core.slice(-1);
      if ('/.,”"*]'.includes(e) && core.length > 1) { post = e + post; core = core.slice(0, -1); continue; }
      if (e === ')' && (core.match(/\(/g) || []).length < (core.match(/\)/g) || []).length) { post = e + post; core = core.slice(0, -1); continue; }
      break;
    }
    if (!core) r = { kind: 'sep' };
    else { const c = parseChord(cleanChord(core)); if (c) r = { kind: 'chord', c, pre, post }; }
  }
  tCache.set(t, r);
  return r;
}
function lineTokens(line) {
  const out = []; const re = /\S+/g; let m;
  while ((m = re.exec(line))) {
    const t = m[0], col = m.index;
    if (/[-–,]/.test(t) && !/^[-–,]+$/.test(t)) {
      const parts = []; let ok = true, off = 0;
      for (const p of t.split(/([-–,])/)) {
        if (p === '' || p === '-' || p === '–' || p === ',') { off += p.length; continue; }
        if (!tokInfo(p)) { ok = false; break; }
        parts.push({ t: p, col: col + off }); off += p.length;
      }
      if (ok && parts.length >= 1) { out.push(...parts); continue; }
    }
    out.push({ t, col });
  }
  return out;
}
function chordTok(t) { const k = tokInfo(t); return k ? k.kind : null; }
function isChordLine(line) {
  const toks = lineTokens(line); if (!toks.length) return false;
  let n = 0;
  for (const k of toks) { const c = chordTok(k.t); if (!c) return false; if (c === 'chord') n++; }
  return n > 0;
}
const SEC = /^(intro|introducci[oó]n|verso|estrofa|coro|pre-?\s?coro|post-?coro|puente|modulaci[oó]n|final|outro|interl[uú]dio|intermedio|instrumental|tag|estribillo|pre-?estribillo|refr[aã]o|solo|vamp|espont[aá]neo|bridge|chorus|verse|pre-?chorus|ending|fin|ambiente|riff|subida|bajada|cierre|coda|primera parte|segunda parte|tercera parte|parte)\b/i;
// Encabezados sin corchetes que solo valen si ocupan toda la línea: "-- CORO --", "(Intro)", "II ESTROFA", "Ponte 2"
const SOLO = /^[\W_]*(?:[IVX]+\s+|\d\s*[ºª°]?\s*)?(?:pre-?\s?|post-?\s?)?(?:coro|intro|estrof[ao]?|verso|puente|ponte|final|interludio|instrumental|estribillo|refr[aã]o|inicio|(?:primeira|segunda|terceira|primera|tercera) parte)(?:\s+(?:\(?x?\s*\d+\s*x?\)?|[IVX]+|para terminar|otra vez|final))*[\W_]*$/i;
// "Solo" y "Final" también empiezan versos de letra: solo son título si lo que sigue lo confirma
const AMB = /^(solo|final|fin|parte|subida|bajada|cierre|tag|ambiente|riff)\b/i;
const AMBOK = /^\S+\s*(?:$|[\d(:x\-–IVX]|(?:de\s+|del\s+|con\s+|en\s+|a\s+)?(?:guitarra|piano|bajo|bater|sax|viol|teclad|acústic|electr|instrument|tono|voz|voces|todos|[A-G][#b]?m?\d?(?:\s|$)))/i;
function sectionTitle(line) {
  const s = line.trim();
  const m = /^\[(.+)\]$/.exec(s);
  if (m && !tokInfo(m[1])) return m[1];
  if (s.length <= 32 && SEC.test(s) && !/[.,;!?]$/.test(s) && !(AMB.test(s) && !AMBOK.test(s))) return s.replace(/:$/, '');
  if (s.length <= 40 && SOLO.test(s)) return s.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
  return null;
}
function inlineOK(line) {
  const all = [...line.matchAll(/\[([^\]]+)\]/g)];
  return all.length && all.every(x => chordTok(x[1]) === 'chord');
}
function inlineSegs(line) {
  const segs = []; const re = /\[([^\]]+)\]/g; let last = 0, m, pend = null;
  while ((m = re.exec(line))) {
    const txt = line.slice(last, m.index);
    if (pend !== null || txt) segs.push({ c: pend, t: txt });
    pend = m[1]; last = re.lastIndex;
  }
  segs.push({ c: pend, t: line.slice(last) });
  return segs.filter(s => s.c !== null || s.t);
}
const HDR = /^\s*(\[[^\]]+\]|[A-Za-zÁÉÍÓÚáéíóúÑñãç][A-Za-zÁÉÍÓÚáéíóúÑñãç .\-]*?\d*\s*:)\s*(.+)$/;
function parseSong(text) {
  const meta = {}; const secs = []; let cur = null;
  let li = 0; const push = title => { cur = { title, items: [], ln: li }; secs.push(cur); };
  const lines = (text || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    li = i; const line = lines[i].replace(/\s+$/, '');
    const d = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i.exec(line.trim());
    if (d) {
      const k = d[1].toLowerCase(), v = d[2] || '';
      if (k === 't' || k === 'title') meta.title = v;
      else if (['st','subtitle','artist'].includes(k)) meta.artist = v;
      else if (k === 'key') meta.key = v;
      else if (k === 'capo') meta.capo = +v || 0;
      else if (k === 'soc' || k === 'start_of_chorus') push(v || 'Coro');
      else if (k === 'sov' || k === 'start_of_verse') push(v || 'Verso');
      else if (k === 'sob' || k === 'start_of_bridge') push(v || 'Puente');
      else if (['c','comment','ci','comment_italic'].includes(k)) push(v);
      continue;
    }
    if (!line.trim()) { if (cur && cur.items.length && cur.items[cur.items.length - 1].type !== 'gap') cur.items.push({ type: 'gap' }); continue; }
    const nm = /^\s*(?:>|nota\s*[:\-])\s*(.+)$/i.exec(line);
    if (nm) { if (!cur) push(''); cur.items.push({ type: 'note', text: nm[1].trim(), ln: i }); continue; }
    const tm = /^\s*(tono|tom|key|tonalidad)\s*:?\s*([A-G][#b]?m?)(?![a-z])(.*)$/i.exec(line);
    if (tm) { meta.key = meta.key || tm[2]; const cm = /capo\D{0,25}?(\d{1,2})/i.exec(tm[3]); if (cm) meta.capo = +cm[1]; continue; }
    if (/^\W*capo\W{0,4}(en\W*(el\W*)?)?\d{1,2}\W*(traste)?\W*$/i.test(line)) { meta.capo = +/\d+/.exec(line)[0]; continue; }
    if (/^\s*[A-Ga-g][#b]?\s*[|:]/.test(line) && (line.match(/-/g) || []).length >= 6 && /^[\sA-Ga-g#b|:0-9\-\/\\hpbrx~().*^]+(\S.*)?$/.test(line)) {
      if (!cur) push('');
      const last = cur.items[cur.items.length - 1];
      if (last && last.type === 'tab') last.lines.push(line); else cur.items.push({ type: 'tab', lines: [line], ln: i });
      continue;
    }
    const hm = HDR.exec(line);
    if (hm) {
      const title = hm[1].replace(/^\[|\]$|:$/g, '').trim();
      if ((hm[1].startsWith('[') || SEC.test(title)) && isChordLine(hm[2])) { push(title); cur.inl = line.indexOf(hm[2], hm[1].length); const all = lineTokens(line), n2 = lineTokens(hm[2]).length; cur.items.push({ type: 'chords', toks: all.slice(all.length - n2), ln: i, k0: all.length - n2 }); continue; }
    }
    const st = sectionTitle(line);
    if (st) { push(st); continue; }
    if (!cur) push('');
    if (line.includes('[') && inlineOK(line)) { cur.items.push({ type: 'inline', segs: inlineSegs(line), ln: i }); continue; }
    if (isChordLine(line)) {
      const toks = lineTokens(line);
      const next = lines[i + 1];
      if (next != null && next.trim() && !isChordLine(next) && !sectionTitle(next) && !/^\s*\{/.test(next) && !inlineOK(next) && !HDR.test(next)) {
        const aligned = /\S\s{2,}\S/.test(line) || /^\s+\S/.test(line);
        cur.items.push({ type: 'pair', toks, lyric: next.replace(/\s+$/, ''), aligned, ln: i });
        i++; continue;
      }
      cur.items.push({ type: 'chords', toks, ln: i }); continue;
    }
    const lt = lineTokens(line), nc = lt.filter(k => chordTok(k.t) === 'chord').length;
    if (nc >= 2 && nc >= lt.length * 0.4) { cur.items.push({ type: 'mixed', toks: lt, ln: i }); continue; }
    cur.items.push({ type: 'lyric', text: line.trim(), ln: i });
  }
  secs.forEach(s => { while (s.items.length && s.items[s.items.length - 1].type === 'gap') s.items.pop(); });
  return { meta, secs: secs.filter(s => s.items.length || s.title) };
}
// Todos los acordes de una canción (o sección) en orden
function chordsOf(items) {
  const out = [];
  const add = t => { const k = tokInfo(t); if (k && k.kind === 'chord') out.push(k.c); };
  for (const it of items) {
    if (it.type === 'pair' || it.type === 'chords' || it.type === 'mixed') it.toks.forEach(k => add(k.t));
    if (it.type === 'inline') it.segs.forEach(s => s.c && add(s.c));
  }
  return out;
}

/* ---------- Tonalidad ---------- */
const DIA_MAJ = [[0,''],[2,'m'],[4,'m'],[5,''],[7,''],[9,'m'],[11,'dim']];
const DIA_MIN = [[0,'m'],[2,'dim'],[3,''],[5,'m'],[7,'m'],[8,''],[10,'']];
function detectKey(chs) {
  chs = chs.filter(Boolean);
  if (!chs.length) return 'C';
  let best = null;
  for (let pc = 0; pc < 12; pc++) for (const minor of [false, true]) {
    const dia = minor ? DIA_MIN : DIA_MAJ; let s = 0;
    chs.forEach((c, ix) => {
      const iv = mod(c.root - pc); const d = dia.find(x => x[0] === iv); const cm = c.Q.minor;
      if (d) { const dm = d[1] !== ''; s += (dm === cm || (minor && iv === 7)) ? 1 : 0.3; } else s -= 0.6;
      if (iv === 0 && cm === minor) s += 0.15 + (ix === 0 ? 2 : 0) + (ix === chs.length - 1 ? 1.5 : 0);
    });
    if (!minor) s += 0.3;
    if (!best || s > best.s) best = { s, pc, minor };
  }
  return keyName(best.pc, best.minor);
}

/* ---------- Digitaciones (voicings) ---------- */
const TUN = [4, 9, 2, 7, 11, 4]; // E A D G B E (6ª a 1ª)
const vCache = new Map();
function voicings(root, Q, bass, maxFret = 12) {
  const bassPc = bass == null ? mod(root) : mod(bass);
  const key = mod(root) + '|' + Q.pcs.join(',') + '|' + bassPc + '|' + maxFret;
  if (vCache.has(key)) return vCache.get(key);
  const allowed = new Array(12).fill(false);
  Q.pcs.forEach(p => allowed[mod(p + root)] = true); allowed[bassPc] = true;
  const req = Q.req.map(p => mod(p + root));
  const opts = TUN.map(t => { const o = [-1]; for (let f = 0; f <= maxFret; f++) if (allowed[mod(t + f)]) o.push(f); return o; });
  const out = []; const fr = [0,0,0,0,0,0];
  function rec(s, lo, hi, started, inner) {
    if (s === 6) { evaluate(); return; }
    for (const f of opts[s]) {
      if (f < 0) {
        if (!started) { if (s >= 2) continue; fr[s] = -1; rec(s + 1, lo, hi, false, inner); }
        else { if (inner >= 1) continue; fr[s] = -1; rec(s + 1, lo, hi, true, inner + 1); }
        continue;
      }
      if (!started && mod(TUN[s] + f) !== bassPc) continue;
      let nlo = lo, nhi = hi;
      if (f > 0) { nlo = Math.min(lo, f); nhi = Math.max(hi, f); if (nhi - nlo > 3) continue; }
      fr[s] = f; rec(s + 1, nlo, nhi, true, inner);
    }
  }
  function evaluate() {
    // un silencio interior al final (cuerda 1 muda) no cuenta como interior
    let last = 5; while (last >= 0 && fr[last] < 0) last--;
    const low = fr.findIndex(f => f >= 0);
    let count = 0, inner = 0, opens = 0; const has = new Array(12).fill(false);
    for (let i = 0; i < 6; i++) {
      if (fr[i] >= 0) { count++; has[mod(TUN[i] + fr[i])] = true; if (fr[i] === 0) opens++; }
      else if (i > low && i < last) inner++;
    }
    if (count < 4) return;
    for (const r of req) if (!has[r]) return;
    let fretted = 0, minF = 99, maxF = 0;
    for (const f of fr) if (f > 0) { fretted++; if (f < minF) minF = f; if (f > maxF) maxF = f; }
    if (!fretted) minF = 0;
    let fingers = fretted, barre = null;
    if (fretted > 4 || (fretted === 4 && fr.filter(f => f === minF).length >= 3)) {
      const first = fr.findIndex(f => f === minF);
      let ok = true; for (let i = first; i < 6; i++) if (fr[i] === 0) ok = false;
      const nMin = fr.filter(f => f === minF).length;
      if (ok && nMin >= 2) { fingers = fretted - nMin + 1; barre = { fret: minF, from: first }; }
    }
    if (fingers > 4) return;
    const span = fretted ? maxF - minF : 0;
    let sc = fingers * 0.55 + (barre ? 1.7 : 0) + inner * 2.2 - opens * 0.65 - count * 0.35
      + (span >= 3 ? 1.1 : span * 0.15) + (minF > 0 ? (minF - 1) * 0.3 : 0)
      + (opens && maxF >= 6 ? 0.18 * (maxF - 4) : 0)
      + (bass == null ? low * 0.35 : 0) + (last < 5 ? 1.4 : 0) + (fr[0] > 0 && fr[1] === 0 ? 0.6 : 0);
    out.push({ fr: fr.slice(), sc, barre, minF, maxF, opens, fingers });
  }
  rec(0, 99, 0, false, 0);
  out.sort((a, b) => a.sc - b.sc);
  const res = out.slice(0, 14);
  vCache.set(key, res);
  return res;
}
function center(v) { const f = v.fr.filter(x => x > 0); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; }
function common(a, b) { let n = 0; for (let i = 0; i < 6; i++) if (a.fr[i] >= 0 && a.fr[i] === b.fr[i]) n++; return n; }
// Costo de pasar de un acorde al siguiente: posición, cuerdas comunes
function moveCost(prev, v) { return prev ? 0.4 * Math.abs(center(v) - center(prev)) - 0.28 * common(v, prev) : 0; }
// Elige digitaciones para toda una secuencia pensando en el acorde anterior
function pathVoicings(list, maxFret) {
  let prev = null;
  return list.map(c => {
    const vs = voicings(c.root, c.Q, c.bass, maxFret);
    if (!vs.length) { prev = null; return { vs, pick: -1 }; }
    let bi = 0, bc = Infinity;
    vs.forEach((v, i) => { const cst = v.sc + moveCost(prev, v); if (cst < bc) { bc = cst; bi = i; } });
    prev = vs[bi];
    return { vs, pick: bi };
  });
}
function tagsFor(v, prev) {
  const t = [];
  if (v.opens >= 2) t.push('Cuerdas al aire');
  if (v.barre) t.push('Cejilla en ' + v.barre.fret);
  if (!v.barre && v.minF >= 5) t.push('Posición alta');
  if (prev && common(v, prev) >= 2) t.push(common(v, prev) + ' cuerdas iguales al anterior');
  if (v.fingers <= 2) t.push('Fácil');
  return t;
}

/* ---------- Capo ---------- */
function capoFeel(c) {
  return c === 0 ? 'Plena' : c <= 2 ? 'Cálida' : c <= 4 ? 'Brillante' : c <= 6 ? 'Cristalina' : 'Campanita';
}
function capoFeelText(c) {
  return c === 0 ? 'Graves completos, ideal si eres la única guitarra.'
    : c <= 2 ? 'Conserva cuerpo y gana un poco de brillo.'
    : c <= 4 ? 'Más aire y definición; se mezcla bien con banda.'
    : c <= 6 ? 'Sonido limpio y agudo, deja espacio al bajo y al piano.'
    : 'Timbre de mandolina; perfecto como segunda guitarra.';
}
// chords: acordes únicos tal como están escritos; t: semitonos de lo escrito a lo que suena
function capoSuggest(chords, t) {
  const res = [];
  for (let c = 0; c <= 9; c++) {
    const sh = t - c; let cost = 0, barres = 0;
    for (const ch of chords) {
      const v = voicings(mod(ch.root + sh), ch.Q, ch.bass == null ? null : mod(ch.bass + sh), Math.min(12, 15 - c))[0];
      if (!v) { cost += 9; barres++; continue; }
      cost += v.sc + (v.barre ? 1.2 : 0); if (v.barre) barres++;
    }
    res.push({ capo: c, cost: cost / Math.max(1, chords.length), barres });
  }
  const lo = Math.min(...res.map(r => r.cost)), hi = Math.max(...res.map(r => r.cost));
  res.forEach(r => r.ease = Math.round(100 - 75 * (r.cost - lo) / Math.max(0.01, hi - lo)));
  return res;
}

/* ---------- Progresiones ---------- */
const ROM = { i:1, ii:2, iii:3, iv:4, v:5, vi:6, vii:7 };
const D = (i, q = '', b = null) => ({ i: mod(i), q, b: b == null ? null : mod(b) });
const isMq = q => /^(m(?!aj)|min|-)/.test(q) || /dim|º|°|ø/.test(q);
function degTok(t, minor) {
  const scale = minor ? [0,2,3,5,7,8,10] : [0,2,4,5,7,9,11];
  const dia = minor ? DIA_MIN : DIA_MAJ;
  const accOf = a => a === 'b' ? -1 : a === '#' ? 1 : 0;
  const bassOf = s => { if (s == null) return null; const m = /^([b#]?)([1-7])$/.exec(s); return m ? scale[+m[2] - 1] + accOf(m[1]) : undefined; };
  let m = /^([b#]?)([1-7])([^/]*)(?:\/(.+))?$/.exec(t);
  if (m) {
    let q = m[3]; const n = +m[2];
    if (/^M(?![79])/.test(q)) q = q.slice(1); // "5M" = mayor explícito
    else if (!m[1] && (q === '' || /^\d/.test(q))) q = dia[n - 1][1] + q;
    const b = bassOf(m[4]); if (b === undefined || !quality(q)) return null;
    return D(scale[n - 1] + accOf(m[1]), q, b);
  }
  m = /^([b#]?)(vii|iii|vi|iv|ii|v|i|VII|III|VI|IV|II|V|I)([^/]*)(?:\/(.+))?$/.exec(t);
  if (m) {
    const lower = m[2] === m[2].toLowerCase(); let q = m[3];
    if (/^[°ºo]/.test(q)) q = 'dim' + q.slice(1);
    if (lower && !/^(m|dim|ø)/.test(q)) q = 'm' + q;
    const b = bassOf(m[4]); if (b === undefined || !quality(q)) return null;
    return D(scale[ROM[m[2].toLowerCase()] - 1] + accOf(m[1]), q, b);
  }
  return null;
}
function parseProg(text, keyPc, minor) {
  const out = [];
  let toks = text.trim().split(/[\s,→>|]+/).filter(Boolean);
  toks = toks.flatMap(t => /^[ivIV1-7b#m°º7-]+$/.test(t) && t.includes('-') ? t.split('-') : [t]).filter(t => t && !/^[-–]$/.test(t));
  for (const t of toks) {
    let d = degTok(t, minor);
    if (!d) { const c = parseChord(t); if (c) d = D(c.root - keyPc, c.q, c.bass == null ? null : c.bass - keyPc); }
    if (d) out.push(d);
  }
  return out;
}
function degName(d, keyPc, minor) { return chordName({ root: keyPc + d.i, q: d.q, bass: d.b == null ? null : keyPc + d.b }, 0, namer(keyPc, minor)); }
function degNum(d, minor) {
  const G = degs(minor), n = G[d.i];
  const dia = (minor ? DIA_MIN : DIA_MAJ).find(x => x[0] === d.i);
  const q = d.q === '' && dia && dia[1] !== '' && !/[b#]/.test(n) ? 'M' : d.q;
  return n + q + (d.b != null ? '/' + G[d.b] : '');
}
function toDegs(chs, keyPc) { return chs.filter(Boolean).map(c => D(c.root - keyPc, c.q, c.bass == null ? null : c.bass - keyPc)); }
function collapse(seq, max = 8) { const r = []; for (const d of seq) { const l = r[r.length - 1]; if (!l || l.i !== d.i || l.q !== d.q || l.b !== d.b) r.push(d); } return r.slice(0, max); }

const is = (d, i, min) => !!d && d.i === i && (min == null || isMq(d.q) === min);
const cp = s => s.map(d => ({ ...d }));

const R = {
  color(s, minor) {
    let ch = false;
    const r = s.map(d => {
      if (d.b != null) return d;
      let n = null;
      if (!minor) {
        if (is(d, 0, false) && d.q === '') n = D(0, 'add9');
        else if (is(d, 5, false) && d.q === '') n = D(5, 'maj7');
        else if (is(d, 7, false) && d.q === '') n = D(7, 'sus4');
        else if (d.q === 'm') n = D(d.i, 'm7');
      } else {
        if (is(d, 0, true) && d.q === 'm') n = D(0, 'm(add9)');
        else if (is(d, 8, false) && d.q === '') n = D(8, 'maj7');
        else if (is(d, 3, false) && d.q === '') n = D(3, 'add9');
        else if (d.q === 'm') n = D(d.i, 'm7');
        else if (is(d, 10, false) && d.q === '') n = D(10, 'sus4');
      }
      if (n) { ch = true; return n; } return d;
    });
    return ch ? r : null;
  },
  fluida(s) {
    const r = cp(s); let ch = false;
    for (let k = 0; k < r.length - 1; k++) if (is(r[k], 5, false) && is(r[k + 1], 7)) { r[k] = D(2, 'm7'); ch = true; }
    if (!ch) { const k = r.findIndex((d, j) => is(d, 7) && !(j > 0 && is(r[j - 1], 2))); if (k >= 0) { r.splice(k, 0, D(2, 'm7')); ch = true; } }
    return ch ? r : null;
  },
  nostalgica(s) {
    const r = []; let ch = false;
    for (let k = 0; k < s.length; k++) {
      r.push(s[k]);
      if (!ch && is(s[k], 5, false)) { r.push(D(5, 'm')); ch = true; if (is(s[k + 1], 7) && is(s[k + 2], 0)) k++; }
    }
    return ch ? r : null;
  },
  gospel(s) {
    const r = []; let ch = false;
    s.forEach((d, k) => {
      if (is(d, 7, false) && d.b == null) { r.push(D(5, '', 7)); if (is(s[k + 1], 0)) r.push(D(7)); ch = true; }
      else r.push(d);
    });
    return ch ? r : null;
  },
  enganosa(s) {
    const n = s.length; if (n < 2 || !is(s[n - 1], 0, false) || !is(s[n - 2], 7)) return null;
    const r = cp(s); r[n - 1] = D(9, 'm'); return r;
  },
  tension(s, minor) {
    const targets = minor ? [3, 5, 8] : [2, 4, 5, 9];
    const r = cp(s); let n = 0;
    for (let k = 1; k < r.length && n < 2; k++) {
      const t = r[k];
      if (!targets.includes(t.i)) continue;
      const dom = mod(t.i + 7);
      if (r[k - 1].i === dom) { if (r[k - 1].q === '7') continue; r[k - 1] = D(dom, '7', r[k - 1].b); n++; }
      else { r.splice(k, 0, D(dom, '7')); k++; n++; }
    }
    return n ? r : null;
  },
  escalonada(s) {
    const r = []; let ch = false;
    for (let k = 0; k < s.length; k++) {
      const a = s[k], b = s[k + 1]; r.push(a);
      if (!b || a.b != null) continue;
      const diff = mod(b.i - a.i), aMaj = !isMq(a.q);
      let ins = null;
      if (diff === 5 && aMaj) ins = D(a.i, a.q, a.i + 4);
      else if (diff === 9) ins = D(a.i, a.q, a.i + (aMaj ? 11 : 10));
      else if (diff === 3 && isMq(a.q)) ins = D(b.i + 7, '', b.i + 11);
      else if (diff === 8) ins = D(a.i, a.q, a.i + 10);
      if (ins) { r.push(ins); ch = true; }
    }
    return ch ? r : null;
  },
  epica(s, minor) {
    const n = s.length; if (!n || s[n - 1].i !== 0) return null;
    const r = cp(s);
    if (n >= 2 && (r[n - 2].i === 7 || r[n - 2].i === 5)) r.splice(n - 2, 1, D(8), D(10));
    else r.splice(n - 1, 0, D(8), D(10));
    return r;
  },
  pedal(s) {
    if (!s.some(d => d.i !== 0)) return null;
    return s.map(d => d.i === 0 ? d : D(d.i, d.q, 0));
  },
  cromatica(s) {
    const map = { '5>7': D(6, 'dim'), '0>2': D(1, 'dim'), '7>9': D(8, 'dim'), '2>4': D(3, 'dim') };
    const r = []; let ch = false;
    s.forEach((d, k) => { r.push(d); const b = s[k + 1]; const m = b && map[d.i + '>' + b.i]; if (m) { r.push({ ...m }); ch = true; } });
    return ch ? r : null;
  },
  introspectiva(s) {
    let ch = false;
    const r = s.map((d, k) => {
      if (is(d, 5, false) && d.b == null) { ch = true; return D(2, 'm7'); }
      if (is(d, 0, false) && d.b == null && k < s.length - 1) { ch = true; return D(9, 'm7'); }
      return d;
    });
    return ch ? r : null;
  },
  expectante(s) {
    const r = []; let ch = false;
    s.forEach(d => { if (is(d, 7, false) && d.q === '' && d.b == null) { r.push(D(7, 'sus4'), D(7)); ch = true; } else r.push(d); });
    return ch ? r : null;
  },
  picardia(s) { const n = s.length; if (!n || !is(s[n - 1], 0, true)) return null; const r = cp(s); r[n - 1] = D(0, ''); return r; },
  dramatica(s) {
    const r = cp(s); let ch = false;
    r.forEach((d, k) => { if (d.i === 7 && isMq(d.q)) { r[k] = D(7, '7'); ch = true; } });
    const n = r.length;
    if (!ch && n && is(r[n - 1], 0, true) && !(n > 1 && r[n - 2].i === 7)) { r.splice(n - 1, 0, D(7, '7')); ch = true; }
    return ch ? r : null;
  },
  dorica(s) {
    let ch = false; const r = s.map(d => { if (is(d, 5, true)) { ch = true; return D(5, d.q.replace(/^m/, '')); } return d; });
    return ch ? r : null;
  }
};

const RECIPES = [
  { id:'color', name:'Colores abiertos', feel:'Etérea', lvl:1, why:'Novenas, séptimas mayores y sus4 sobre los mismos grados. La función no cambia, pero suena amplio; con capo y cuerdas al aire brilla aún más.' },
  { id:'expectante', name:'Sus antes de resolver', feel:'Expectante', lvl:1, why:'El V se vuelve sus4 y luego resuelve. Crea una pequeña espera antes de llegar a casa: muy útil antes de que entre la congregación.' },
  { id:'fluida', name:'ii en lugar del IV', feel:'Fluida', lvl:2, why:'El ii menor comparte dos notas con el IV, pero empuja con más naturalidad hacia el V (cadencia ii–V–I).' },
  { id:'gospel', name:'IV sobre el bajo del V', feel:'Suspendida', lvl:2, why:'Tocas el IV con el bajo en el 5 (en tu canción: Bb/C). Suena a V sin tercera: suave, abierto, muy usado en adoración y gospel.' },
  { id:'escalonada', name:'Bajo caminante', feel:'Escalonada', lvl:2, why:'Inversiones entre acordes para que el bajo avance por grados conjuntos (C – C/E – F, o C – C/B – Am). Da sensación de movimiento sin cambiar la armonía.' },
  { id:'pedal', name:'Pedal en la tónica', feel:'Contemplativa', lvl:2, why:'Todos los acordes sobre la misma nota grave. Ideal para momentos de oración o lectura: la armonía se mueve arriba, el suelo no cambia.' },
  { id:'introspectiva', name:'Relativos menores', feel:'Introspectiva', lvl:2, why:'Cambia I por vi y IV por ii: los acordes relativos comparten notas, así la melodía sigue funcionando pero el color se vuelve más íntimo.' },
  { id:'nostalgica', name:'IV menor prestado', feel:'Nostálgica', lvl:3, why:'Después del IV, el iv menor (tomado del modo menor) y luego el I. Tiene un sabor agridulce y muy emotivo.' },
  { id:'enganosa', name:'Cadencia engañosa', feel:'Esperanza', lvl:3, why:'Cuando todos esperan el I después del V, va al vi. La frase queda abierta y pide repetir: perfecta para extender un coro.' },
  { id:'tension', name:'Dominantes secundarias', feel:'Tensión dirigida', lvl:3, why:'Antes de un acorde, su propio V7 (por ejemplo E7 antes de Am). Empuja con fuerza hacia el destino.' },
  { id:'cromatica', name:'Disminuido de paso', feel:'Cromática', lvl:3, why:'Un acorde disminuido entre dos grados vecinos (F – F#º – G). El bajo sube por semitonos; suena clásico, de himno.' },
  { id:'epica', name:'bVI – bVII – I', feel:'Triunfal', lvl:4, why:'Acordes prestados del modo menor que llegan al I por tonos enteros. Grande, de celebración y final de canción.' },
  { id:'picardia', name:'Tercera de picardía', feel:'Luminosa', lvl:2, minor:true, why:'Terminar una canción menor en el I mayor. Resuelve la tristeza en esperanza.' },
  { id:'dramatica', name:'V7 armónico', feel:'Dramática', lvl:2, minor:true, why:'En tonalidad menor, el v menor se vuelve V7 mayor: la sensible empuja fuerte hacia la tónica.' },
  { id:'dorica', name:'IV mayor (dórico)', feel:'Esperanzada', lvl:3, minor:true, why:'En menor, el iv se vuelve mayor. Ilumina la tonalidad sin dejar de ser menor.' }
];

function suggestReharm(seq, minor) {
  const out = [];
  const sig = s => s.map(d => d.i + d.q + '/' + d.b).join(' ');
  const base = sig(seq);
  for (const r of RECIPES) {
    if (r.minor && !minor) continue;
    if (!R[r.id]) continue;
    if (minor && ['fluida','gospel','enganosa','introspectiva','nostalgica','cromatica','expectante'].includes(r.id)) continue;
    const res = R[r.id](seq, minor);
    if (res && sig(res) !== base) out.push({ ...r, seq: res });
  }
  return out;
}

const VAMPS_MAJ = [
  { p:'1 5 6m 4', feel:'Congregacional', why:'La más cantable. Funciona sobre casi cualquier melodía de adoración.' },
  { p:'6m 4 1 5', feel:'Emotiva', why:'La misma de arriba, empezando en el relativo menor: más intensa.' },
  { p:'1 4/1', feel:'Íntima', why:'Dos acordes sobre la misma nota grave. Para orar o ministrar.' },
  { p:'4 5 6m', feel:'Ascendente', why:'Sube sin resolver; prepara la entrada de un coro o un grito de júbilo.' },
  { p:'4maj7 5 3m 6m', feel:'Cinematográfica', why:'IV–V–iii–vi: muy común en adoración contemporánea.' },
  { p:'1 1/3 4 5', feel:'Escalera', why:'El bajo sube 1–3–4–5. Energía creciente.' },
  { p:'1 3m 4 4m', feel:'Nostálgica', why:'Termina en el IV menor prestado: agridulce.' },
  { p:'b7 4 1', feel:'Celebración', why:'Sabor mixolidio, de alabanza alegre y festiva.' },
  { p:'2m7 5sus4 1add9', feel:'Etérea', why:'ii–V–I con colores abiertos.' }
];
const VAMPS_MIN = [
  { p:'1 6 3 7', feel:'Épica', why:'i–VI–III–VII: grande y solemne.' },
  { p:'1 7 6 5', feel:'Pasional', why:'Cadencia andaluza: el bajo baja por grados.' },
  { p:'1 4 57', feel:'Dramática', why:'i–iv–V7 con dominante armónica.' },
  { p:'6 7 1', feel:'Victoriosa', why:'VI–VII–i: llega a la tónica subiendo.' },
  { p:'1 1/b7 6 5', feel:'Lamento', why:'Línea de bajo descendente sobre la tónica.' }
];


/* ---------- Modulación ---------- */
function modulations(a, b) {
  const out = [];
  const A = (pc, q = '', bass = null) => ({ root: mod(pc), q, bass: bass == null ? null : mod(bass) });
  const T = b.pc, IB = A(T, b.minor ? 'm' : ''), IA = A(a.pc, a.minor ? 'm' : '');
  const kA = keyName(a.pc, a.minor), kB = keyName(b.pc, b.minor);
  const iv = mod(T - a.pc);
  const nmB = namer(b.pc, b.minor), nn2 = nmB;
  const N = c => chordName(c, 0, nmB);
  const add = (name, feel, lvl, how, seq) => out.push({ name, feel, lvl, how, seq: seq.filter((c, i) => !i || c.root !== seq[i - 1].root || c.q !== seq[i - 1].q || c.bass !== seq[i - 1].bass) });
  if (iv === 0 && a.minor === b.minor) {
    add('Mismo tono', 'Continuidad', 1, 'No hace falta modular: enlaza directo o mantén un vamp en ' + kA + ' mientras se anuncia la siguiente canción.', [IA]);
    return out;
  }
  // Relaciones especiales
  if (!a.minor && b.minor && iv === 9) add('Al relativo menor', 'Íntima', 1, kB + ' comparte todas las notas con ' + kA + '. Usa su dominante (' + N(A(a.pc + 4, '7')) + ') como puente.', [IA, A(a.pc + 4, '7'), IB]);
  if (a.minor && !b.minor && iv === 3) add('Al relativo mayor', 'Esperanzadora', 1, 'Mismas notas, nuevo centro. El VII de ' + kA + ' es el V de ' + kB + '.', [IA, A(T + 7), IB]);
  if (iv === 0 && a.minor !== b.minor) add(b.minor ? 'A la tonalidad paralela menor' : 'A la tonalidad paralela mayor', b.minor ? 'Sombría' : 'Luminosa', 2, 'Misma tónica, distinto modo. Pasa por el iv' + (b.minor ? ' menor' : '') + ' para preparar el cambio.', [IA, A(T + 5, b.minor ? 'm' : ''), IB]);
  if ((iv === 1 || iv === 2) && !a.minor && !b.minor) add('Subida en el último coro', 'Euforia', 4, 'El clásico subir ' + (iv === 1 ? 'medio tono' : 'un tono') + '. Un compás de ' + N(A(T + 7, 'sus4')) + ' y entra con fuerza.', [IA, A(T + 7, 'sus4'), IB]);
  // Pivote
  const diaA = (a.minor ? DIA_MIN : DIA_MAJ).map(([i, q]) => ({ root: mod(a.pc + i), q, dA: i }));
  const diaB = (b.minor ? DIA_MIN : DIA_MAJ).map(([i, q]) => ({ root: mod(T + i), q, dB: i }));
  const pre = b.minor ? [5, 8, 3, 2] : [2, 5, 9, 4];
  const commons = diaA.map(x => { const y = diaB.find(y => y.root === x.root && y.q === x.q && x.q !== 'dim'); return y ? { ...x, dB: y.dB } : null; }).filter(Boolean);
  commons.sort((x, y) => (pre.indexOf(x.dB) + 10) % 14 - (pre.indexOf(y.dB) + 10) % 14);
  if (commons.length) {
    const p = commons.find(c => c.dB !== 0 && c.dA !== 0) || commons[0];
    const rn = (d, min) => { const r = ['I','bII','II','bIII','III','IV','#IV','V','bVI','VI','bVII','VII'][d]; return /m|dim/.test(p.q) ? r.toLowerCase() : r; };
    add('Acorde pivote', 'Natural', 1, N(A(p.root, p.q)) + ' es ' + rn(p.dA) + ' en ' + kA + ' y ' + rn(p.dB) + ' en ' + kB + '. La congregación casi no nota el cambio.', [IA, A(p.root, p.q), A(T + 7, '7'), IB]);
  }
  add('Dominante del nuevo tono', 'Decidida', 2, 'Del último acorde de la canción 1 salta al V7 de ' + kB + ' (' + N(A(T + 7, '7')) + ') y resuelve.', [IA, A(T + 7, '7'), IB]);
  add('Sus4 y resolución', 'Expectante', 2, 'Sostén ' + N(A(T + 7, 'sus4')) + ' un compás o dos (buen momento para una palabra) y resuelve a ' + N(A(T + 7)) + ' → ' + kB + '.', [IA, A(T + 7, 'sus4'), A(T + 7), IB]);
  add('ii – V – I', 'Fluida', 2, 'Prepara el nuevo tono con su ii y su V: suena a camino conocido.', [IA, A(T + 2, b.minor ? 'm7b5' : 'm7'), A(T + 7, '7'), IB]);
  add('Bajo que sube', 'Ascendente', 3, 'Inversiones que hacen subir el bajo por grados hasta la nueva tónica (como tu Gmaj9/B – A/C# – D).',
    b.minor ? [IA, A(T + 8), A(T + 7, '', T + 11), IB] : [IA, A(T + 5, '', T + 9), A(T + 7, '', T + 11), IB]);
  add('Cadencia plagal', 'Reverente', 1, 'Llega por el IV del nuevo tono, como un "Amén". Suave y solemne.', [IA, A(T + 5, b.minor ? 'm' : ''), IB]);
  add('Préstamo bVI – bVII', b.minor ? 'Épica' : 'Triunfal', 4, 'Acordes prestados que suben por tonos enteros a ' + kB + '. Para un gran final o un coro de victoria.', [IA, A(T + 8), A(T + 10), IB]);
  add('Disminuido de la sensible', 'Dramática', 3, N(A(T + 11, 'dim7')) + ' contiene la sensible de ' + kB + ' y resuelve con tensión de himno.', [IA, A(T + 11, 'dim7'), IB]);
  const tri = (k) => [k.pc, k.pc + (k.minor ? 3 : 4), k.pc + 7].map(mod);
  const cmn = tri(a).filter(x => tri(b).includes(x));
  if (cmn.length && iv !== 0) {
    const third = [3, 4, 8, 9].includes(iv);
    add('Nota común', third ? 'Cinematográfica' : 'Flotante', 3, 'Sostén la nota ' + nn2(cmn[0]) + ' (voz, pad o cuerda al aire) y cambia el acorde debajo de ella. Sin preparación, pero sin brusquedad.', [IA, IB]);
  }
  // Cadena de dominantes desde un acorde del tono A
  const rootsA = new Set(diaA.map(x => x.root));
  const chain = []; let c = T;
  for (let n = 0; n < 4; n++) { const d = mod(c + 7); chain.unshift(A(d, '7')); if (rootsA.has(d)) break; c = d; }
  if (chain.length >= 3) add('Cadena de dominantes', 'Viaje', 4, 'Cada acorde es el V7 del siguiente: un recorrido que cruza tonalidades lejanas con lógica.', [IA, ...chain, IB]);
  add('Directa', 'Impactante', 5, 'Corta en seco: un golpe o un compás de silencio y entra en ' + kB + '. Funciona si el cambio de energía es intencional.', [IA, IB]);
  return out;
}

/* Igual que modulations, pero saliendo del acorde en que de verdad termina la canción 1
   y llegando al acorde en que de verdad empieza la 2. */
function modulationsFrom(a, b, last, first) {
  const nmB = namer(b.pc, b.minor), N = c => chordName({ ...c, src: null }, 0, nmB);
  const cl = c => c && { root: mod(c.root), q: c.q, bass: c.bass == null ? null : mod(c.bass) };
  last = cl(last); first = cl(first);
  const tri = c => { const Q = quality(c.q); const t = Q.pcs.includes(4) ? 4 : Q.pcs.includes(3) ? 3 : 0; return [...new Set([0, t, Q.pcs.includes(6) && !Q.pcs.includes(7) ? 6 : 7].map(x => mod(x + c.root)))]; };
  const cm = (x, y) => tri(x).filter(p => tri(y).includes(p));
  const eq = (x, y) => x.root === y.root && (x.bass == null ? x.root : x.bass) === (y.bass == null ? y.root : y.bass) && quality(x.q).minor === quality(y.q).minor;
  const diaB = (b.minor ? DIA_MIN : DIA_MAJ).map(d => mod(d[0] + b.pc));
  const isT = !last || (last.root === mod(a.pc) && quality(last.q).minor === !!a.minor);
  const out = [];
  modulations(a, b).forEach(m => {
    let seq = m.seq.slice(), note = '', how = m.how;
    if (last && isT) seq[0] = last;
    else if (last) {
      const nx = seq[1], tonic = seq[0];
      if (!nx) { seq = [last, tonic]; note = 'La canción termina en ' + N(last) + ': resuelve a ' + N(tonic) + ' y quédate ahí.'; }
      else {
        const c = cm(last, nx), iv = mod(nx.root - last.root), ok = eq(last, nx) || c.length > 0 && iv !== 6 || iv === 5 || (diaB.includes(last.root) && iv !== 6);
        if (m.name === 'Nota común') {
          if (!c.length) return;
          seq = [last, nx]; how = 'Sostén la nota ' + nmB(c[0]) + ' (voz, pad o cuerda al aire) y cambia el acorde debajo de ella.';
          note = N(last) + ' y ' + N(nx) + ' comparten ' + c.map(nmB).join(' y ') + '.';
        } else if (m.name === 'Directa') { seq = [last, nx]; note = 'Cortas en ' + N(last) + ', sin volver a la tónica.'; }
        else if (eq(last, nx)) { seq = [last, ...seq.slice(2)]; note = 'Tu último acorde ya es el primer paso de esta modulación.'; }
        else if (ok) { seq = [last, ...seq.slice(1)]; note = 'De ' + N(last) + ' pasas directo a ' + N(nx) + (c.length ? ': comparten ' + c.map(nmB).join(' y ') : '') + '.'; }
        else { seq = [last, ...seq]; note = N(last) + ' no conecta bien con ' + N(nx) + ': pasa primero por ' + N(tonic) + '.'; }
      }
    }
    const end = seq[seq.length - 1];
    if (first && !eq(first, end)) { seq = [...seq, first]; }
    out.push({ ...m, seq, how, note, starts: !!first });
  });
  return out;
}

function relDesc(a, b) {
  const iv = mod(b.pc - a.pc);
  if (iv === 0) return a.minor === b.minor ? 'mismo tono' : (b.minor ? 'al paralelo menor' : 'al paralelo mayor');
  if (!a.minor && b.minor && iv === 9) return 'a su relativo menor';
  if (a.minor && !b.minor && iv === 3) return 'a su relativo mayor';
  return { 1:'sube medio tono', 2:'sube un tono', 3:'sube una tercera menor', 4:'sube una tercera mayor', 5:'sube una cuarta', 6:'salta un tritono', 7:'sube una quinta', 8:'baja una tercera mayor', 9:'baja una tercera menor', 10:'baja un tono', 11:'baja medio tono' }[iv];
}
// Distancia en el círculo de quintas (0 = mismo tono o relativo)
function cofDist(a, b) { const pos = k => mod((k.minor ? k.pc + 3 : k.pc) * 7); const d = Math.abs(pos(a) - pos(b)); return Math.min(d, 12 - d); }
const IVN = { 0:'raíz', 1:'9ª menor', 2:'9ª', 3:'3ª menor', 4:'3ª mayor', 5:'4ª / 11ª', 6:'5ª disminuida', 7:'5ª', 8:'5ª aumentada', 9:'6ª / 13ª', 10:'7ª menor', 11:'7ª mayor' };

window.T = {
  relDesc, cofDist, IVN,
  SH, FL, mod, pcOf, flatPref, nn, namer, chordName, parseKey, keyName, ALL_KEYS, quality, parseChord, fmt, numberName, DEG,
  parseSong, chordsOf, isChordLine, chordTok, tokInfo, cleanChord, lineTokens, detectKey, DIA_MAJ, DIA_MIN,
  voicings, pathVoicings, moveCost, tagsFor, common, capoSuggest, capoFeel, capoFeelText,
  sectionTitle, parseProg, degName, degNum, toDegs, collapse, suggestReharm, RECIPES, VAMPS_MAJ, VAMPS_MIN, modulations, modulationsFrom
};
})();
