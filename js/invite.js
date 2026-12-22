/* Tarjeta de invitación: se dibuja en un lienzo y se guarda como PDF de una página,
   con el servicio completo dentro para que Tono y Capo lo importe. */
(function () {
'use strict';
const T = window.T;
const LOOKS = {
  madera: { n: 'Madera', a: '#4a2618', b: '#170c08', bg: '#120b09', pan: '#201613', ink: '#fbf3ea', mut: '#bba99c', key: '#f2b64e', keyInk: '#231403', acc: '#ff9a7c', line: '#3b2a22', wood: '#5d3422' },
  noche: { n: 'Noche', a: '#23386b', b: '#0b1226', bg: '#0a0f1d', pan: '#141c33', ink: '#eef3ff', mut: '#a3b0cf', key: '#8fd3ff', keyInk: '#06182b', acc: '#b9c7ff', line: '#25304f', wood: '#2d4277' },
  alba: { n: 'Alba', a: '#ffcf9f', b: '#ff9d85', bg: '#fff6ec', pan: '#ffffff', ink: '#3a1c17', mut: '#8a6459', key: '#b83c26', keyInk: '#ffffff', acc: '#a5301b', line: '#efd9c8', wood: '#e98a6c' }
};
const W = 1080, P = 72;
const F = (w, s, f) => `${w} ${s}px ${f || 'Sora'}, system-ui, sans-serif`;
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrap(c, t, w, max) {
  const out = []; let l = '';
  String(t).split(/\s+/).filter(Boolean).forEach(x => { while (c.measureText(x).width > w && x.length > 4) { let k = x.length - 1; while (k > 1 && c.measureText(x.slice(0, k)).width > w) k--; if (l) out.push(l); l = ''; out.push(x.slice(0, k)); x = x.slice(k); } const n = l ? l + ' ' + x : x; if (l && c.measureText(n).width > w) { out.push(l); l = x; } else l = n; });
  if (l) out.push(l); if (out.length > max) { out.length = max; out[max - 1] = fit(c, out[max - 1] + '…', w, true); } return out;
}
function fit(c, t, w, dots) { if (c.measureText(t).width <= w) return t; t = t.replace(/…$/, ''); while (t && c.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; }
// Mástil con capo, de lado a lado, que se desvanece hacia el texto
function neck(c, L, y, h) {
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, L.wood); g.addColorStop(1, L.a); c.fillStyle = g; c.fillRect(0, y, W, h);
  const fr = [0, 150, 292, 426, 552, 671, 783, 889, 989, 1083];
  c.fillStyle = 'rgba(255,255,255,.38)'; fr.slice(1).forEach(x => c.fillRect(x, y, 5, h));
  c.fillStyle = 'rgba(255,255,255,.55)'; [3, 5, 7, 9].forEach(f => { c.beginPath(); c.arc((fr[f - 1] + fr[f]) / 2, y + h / 2, 10, 0, 7); c.fill(); });
  for (let i = 0; i < 6; i++) { const s = y + h * (i + 0.5) / 6; c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, s + 3, W, 3); c.fillStyle = 'rgba(255,248,236,.8)'; c.fillRect(0, s, W, 2 + i * 0.7); }
  c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, 340, y - 14, 50, h + 34, 22); c.fill(); c.fillStyle = '#f2b64e'; rr(c, 334, y - 20, 50, h + 34, 22); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, 344, y - 8, 9, h + 10, 4); c.fill();
  [[5, 1], [6, 3], [7, 2]].forEach(([f, s]) => { const x = (fr[f - 1] + fr[f]) / 2, z = y + h * (s + 0.5) / 6; c.fillStyle = '#ff7f5e'; c.beginPath(); c.arc(x, z, 19, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x - 6, z - 6, 5, 0, 7); c.fill(); });
}
/* d: { from, name, when, note, look, rows: [{ title, artist, key, order, trans }] } */
async function card(d) {
  try { await Promise.all(['800 60px Sora', '700 40px Sora', '600 30px Sora', '400 30px Inter', '600 30px Inter', '700 30px Inter'].map(f => document.fonts.load(f))); } catch (e) {}
  const L = LOOKS[d.look] || LOOKS.madera, cv = document.createElement('canvas'), c = cv.getContext('2d'), paint = dry => {
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    const tx = (t, x, y) => { if (!dry) c.fillText(t, x, y); }, set = (f, col) => { c.font = f; c.fillStyle = col; };
    // Encabezado: queda en la parte de arriba porque es lo que WhatsApp muestra de vista previa
    set(F(800, 88), L.ink); const nm = wrap(c, d.name, W - P * 2, 3), hero = 196 + 92 + nm.length * 98 + 92;
    if (!dry) {
      const g = c.createLinearGradient(0, 0, W * 0.7, hero); g.addColorStop(0, L.a); g.addColorStop(1, L.b); c.fillStyle = g; c.fillRect(0, 0, W, hero);
      c.save(); neck(c, L, 34, 132); c.restore();
    }
    let y = 262; set(F(700, 40), L.acc); tx(fit(c, d.from ? d.from + ' te invita a tocar' : 'Te invito a tocar', W - P * 2), P, y);
    y += 100; set(F(800, 88), L.ink); nm.forEach(t => { tx(t, P, y); y += 98; });
    y -= 28; set(F(600, 42, 'Inter'), L.ink); tx(fit(c, d.when, W - P * 2), P, y); y = hero; if (d.hero) return hero;
    if (!dry) { c.fillStyle = L.bg; c.fillRect(0, hero, W, cv.height - hero); }
    if (d.note) { set(F(400, 38, 'Inter'), L.ink); const ls = wrap(c, d.note, W - P * 2, 6); y += 76; ls.forEach(t => { tx(t, P, y); y += 54; }); y -= 40; }
    y += 84; set(F(700, 40), L.ink); const cnt = d.count || d.rows.length; tx(cnt === 1 ? 'Una canción' : cnt + ' canciones', P, y); y += 30;
    if (d.count) { set(F(400, 36, 'Inter'), L.mut); wrap(c, 'Ábrela en Tono y Capo para ver la lista, los tonos y las transiciones.', W - P * 2, 3).forEach(t => { y += 50; tx(t, P, y); }); }
    d.rows.forEach((r, i) => {
      set(F(700, 40), L.key); const kw = Math.max(100, c.measureText(r.key).width + 48), kx = W - P - kw + 4, tw = kx - P - 76 - 28;
      set(F(600, 29, 'Inter'), L.mut); const od = r.order ? wrap(c, r.order, tw, 4) : [], h = 112 + (r.artist ? 40 : 0) + (od.length ? od.length * 40 + 12 : 0);
      if (!dry) { c.fillStyle = L.pan; rr(c, P - 24, y, W - P * 2 + 48, h, 28); c.fill(); }
      const mid = y + 56;
      c.font = F(700, 40); if (!dry) { c.fillStyle = L.key; rr(c, kx, y + 20, kw, 72, 22); c.fill(); c.fillStyle = L.keyInk; c.textAlign = 'center'; } tx(r.key, kx + kw / 2, y + 71); c.textAlign = 'left';
      set(F(700, 34), L.mut); tx(String(i + 1), P + 8, mid + 13);
      let ty = mid + 14; set(F(700, 40), L.ink); tx(fit(c, r.title, tw), P + 76, ty);
      if (r.artist) { ty += 44; set(F(400, 30, 'Inter'), L.mut); tx(fit(c, r.artist, tw), P + 76, ty); }
      set(F(600, 29, 'Inter'), L.mut); od.forEach((t, k) => { ty += k ? 40 : 50; tx(t, P + 76, ty); });
      y += h;
      if (r.trans) { set(F(600, 30, 'Inter'), L.acc); y += 48; if (!dry) { c.strokeStyle = L.line; c.lineWidth = 5; c.beginPath(); c.moveTo(P + 18, y - 42); c.lineTo(P + 18, y + 16); c.stroke(); } tx(fit(c, r.trans, W - P * 2 - 76), P + 76, y); y += 26; } else y += 18;
    });
    if (d.plain) { y += 60; set(F(700, 32), L.mut); c.textAlign = 'center'; tx('Tono y Capo', W / 2, y); return y + 52; }
    y += 50; const st = ['Toca este archivo en WhatsApp y elige Tono y Capo.', 'Di si tocas guitarra o bajo. Queda todo listo.'], alt = '¿Se abrió como documento? Toca Compartir y elige Tono y Capo.', bh = 296;
    if (!dry) { c.strokeStyle = L.key; c.lineWidth = 4; rr(c, P - 24, y, W - P * 2 + 48, bh, 28); c.stroke(); }
    set(F(700, 38), L.ink); tx('Para recibirla en tu app', P + 8, y + 64); st.forEach((t, i) => { set(F(700, 34), L.key); tx(String(i + 1), P + 8, y + 128 + i * 54); set(F(400, 33, 'Inter'), L.ink); tx(t, P + 52, y + 128 + i * 54); });
    set(F(400, 28, 'Inter'), L.mut); tx(alt, P + 8, y + 252); y += bh + 74;
    set(F(700, 32), L.mut); c.textAlign = 'center'; tx('Tono y Capo', W / 2, y); return y + 52;
  };
  cv.width = W; cv.height = 10; cv.height = Math.ceil(paint(true)); paint(false); return cv;
}
// Imagen que WhatsApp muestra en el enlace (1200 × 630). Es la misma para todas las invitaciones de ese estilo.
async function og(look) {
  try { await Promise.all(['800 60px Sora', '700 40px Sora', '600 30px Inter'].map(f => document.fonts.load(f))); } catch (e) {}
  const L = LOOKS[look], cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 1200; cv.height = 630;
  const g = c.createLinearGradient(0, 0, 900, 630); g.addColorStop(0, L.a); g.addColorStop(1, L.b); c.fillStyle = g; c.fillRect(0, 0, 1200, 630);
  c.save(); c.scale(1200 / W, 1200 / W); neck(c, L, 40, 170); c.restore();
  const t = (f, col, s, x, y) => { c.font = f; c.fillStyle = col; c.fillText(s, x, y); };
  t(F(800, 104), L.ink, 'Te invitaron', 76, 372); t(F(800, 104), L.ink, 'a tocar', 76, 480);
  c.font = F(700, 38); const s = 'Abrir invitación', w = c.measureText(s).width + 76; c.fillStyle = L.key; rr(c, 1124 - w, 412, w, 84, 26); c.fill(); t(F(700, 38), L.keyInk, s, 1124 - w + 38, 467);
  t(F(600, 34, 'Inter'), L.acc, 'Tono y Capo: canciones, tonos y transiciones listos', 78, 562); return cv;
}
const bin = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
const ascii = o => JSON.stringify(o).replace(/[\u007f-\uffff]/g, x => '\\u' + x.charCodeAt(0).toString(16).padStart(4, '0'));
/* PDF mínimo: la imagen a página completa y, en otro objeto, los datos del servicio */
async function pdf(cv, inv) {
  const jpg = bin(atob(cv.toDataURL('image/jpeg', 0.9).split(',')[1])); let data; try { data = await T.S.encode(inv); } catch (e) { data = 'TYCJ' + ascii(inv) + 'TYCJ'; }
  const w = 540, h = Math.round(cv.height * w / cv.width), draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`, parts = [], off = []; let n = 0;
  const add = x => { const u = typeof x === 'string' ? bin(x) : x; parts.push(u); n += u.length; }, obj = (i, head, body) => { off[i] = n; add(`${i} 0 obj\n${head}\n`); if (body != null) { add('stream\n'); add(body); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R/TonoYCapo 6 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  obj(4, `<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
  obj(5, `<</Length ${draw.length}>>`, draw); obj(6, `<</Type/TonoYCapo/Length ${data.length}>>`, data);
  const x = n; add('xref\n0 7\n0000000000 65535 f \n' + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size 7/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`);
  const out = new Uint8Array(n); let p = 0; parts.forEach(u => { out.set(u, p); p += u.length; }); return out;
}
// Devuelve el servicio guardado en una tarjeta, como texto, o null si es un PDF cualquiera
function extract(u) {
  const mark = '/Type/TonoYCapo/Length '; let at = -1;
  for (let i = u.length - mark.length; i >= 0 && at < 0; i--) { let k = 0; while (k < mark.length && u[i + k] === mark.charCodeAt(k)) k++; if (k === mark.length) at = i; }
  if (at < 0) return null; let s = ''; for (let i = at; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, i + 32768)));
  const m = /stream\n([\s\S]*?)\nendstream/.exec(s); return m ? m[1].replace(/^TYCJ|TYCJ$/g, '') : null;
}
T.Inv = { LOOKS, card, og, pdf, extract };
})();
