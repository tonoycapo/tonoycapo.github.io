/* Muestra la invitación que viaja en el enlace. Todo se dibuja como imagen: nada de lo recibido se inserta como HTML. */
(async () => {
  const code = T.S.linkCode(location.href, location.host), look = document.body.dataset.look, m = document.getElementById('m');
  const say = t => { const p = document.createElement('p'); p.textContent = t; m.append(p); };
  if (!code) return say('Este enlace está incompleto o no es válido. Pide que te lo envíen de nuevo.');
  try {
    const p = await T.S.readCode(code, new Map()), s = (x, n) => T.S.line(x, n), u = T.S.unpackInvite(p, { get: () => null }); if (!u || !p.q.length) throw 0;
    const d = /^20\d\d-\d\d-\d\d$/.test(p.d) ? new Date(p.d + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) : '', h = /^(\d\d):(\d\d)$/.exec(p.t || '');
    const when = [d && d[0].toUpperCase() + d.slice(1), h && `${+h[1] % 12 || 12}:${h[2]} ${+h[1] < 12 ? 'a. m.' : 'p. m.'}`].filter(Boolean).join(' · ');
    const rows = p.q.slice(0, 60).filter(r => Array.isArray(r) && Array.isArray(p.s[r[0]])).map((r, i) => ({ title: s(p.s[r[0]][1], 120) || 'Canción', artist: '', key: /^[A-G][#b]?m?$/.test(r[1]) ? r[1] : '?', order: Array.isArray(r[3]) ? r[3].slice(0, 40).filter(Array.isArray).map(x => s(x[0], 24) + (x[2] > 1 && x[2] < 10 ? ' ×' + (x[2] | 0) : '')).join(' → ') : '', trans: Array.isArray(r[2]) && p.q[i + 1] ? 'Transición: ' + s(r[2][2], 120).split(' ').join(' – ') : '' }));
    if (!rows.length) throw 0;
    const names = p.s.some(x => x[1]); // el enlace corto no trae los títulos: están en la app
    const cv = await T.Inv.card({ plain: 1, count: names ? 0 : rows.length, look, from: s(p.f, 60), name: s(p.n, 80) || 'Servicio', when, note: s(p.o, 240), rows: names ? rows : [] });
    m.replaceChildren(cv); document.getElementById('go').href = 'tonoycapo://i/' + code; document.getElementById('b').hidden = false;
  } catch (e) { say('Esta invitación está dañada. Pide que te la envíen de nuevo.'); }
})();
