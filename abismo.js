/* Òscar del abismo: bot de administración, solo para Òscar.
   La IA (Worker, body.admin) únicamente PROPONE acciones en JSON. Aquí se validan, se enseña lo que cambiaría de verdad
   y solo se escribe cuando Òscar pulsa «Aplicar». Cada cambio se puede deshacer mientras no se recargue la página. */
(() => {
  const X = window.LOCKE, A = X.admin, {$, esc, spr, DEX} = X, WHO = 'oscar';
  const IDS = A.PLAYERS.map(p => p.id), N = id => A.PLAYERS.find(p => p.id === id)?.name || id;
  const allowed = () => X.me && X.me.id === WHO && X.me.admin;
  const ref = path => A.hash(path).slice(0, 6), clone = v => JSON.parse(JSON.stringify(v));
  const stab = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);

  /* ---- foto de los datos: ruta de Firestore → documento ---- */
  function snapshot() {
    const D = new Map(), d = A.data, put = (c, l) => l.forEach(x => { const v = clone(x), id = v._id; delete v._id; D.set(c + '/' + id, v); });
    for (const id of IDS) D.set('players/' + id, clone(d.stats[id]));
    put('events', d.events); put('spins', d.spins); put('trades', d.trades); put('mons', X.mons);
    d.randoms.forEach(r => D.set(`randoms/${r.at}-${r.who}`, clone(r)));
    for (const k in d.draws) { const v = clone(d.draws[k]); v.matches = v.matches.map(m => ({a: m[0], b: m[1]})); D.set('draws/' + k, v); }
    if (d.rules) D.set('config/rules', {list: [...d.rules]}); if (d.rewards) D.set('config/rewards', {list: [...d.rewards]});
    return D;
  }
  const list = (D, c) => [...D].filter(([k]) => k.startsWith(c + '/'));
  const evTxt = e => e.type === 'pvp' ? `${N(e.winner)} gana a ${N(e.loser)}` : `${N(e.player)} · Gimnasio ${e.gym} · ${A.GYM[e.result]?.l || e.result}`;
  const monTxt = m => `${X.monName(m)}${m.species && m.nick ? ' (' + DEX[m.species - 1] + ')' : ''}${m.level ? ' Nv ' + m.level : ''}`;
  const trTxt = t => `${N(t.from)} ${t.type === 'trade' ? 'cambia ' + t.aLabel + ' a ' + N(t.to) + ' por ' + t.bLabel : 'pasa ' + t.aLabel + ' a ' + N(t.to)}`;
  const day = t => t ? new Date(t).toLocaleString('es-ES', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '';

  // lo que ve la IA (sin contraseñas ni archivos)
  function forAI() {
    const D = snapshot(), c = A.calc(), o = [], late = (l, n) => l.sort((a, b) => b[1].at - a[1].at).slice(0, n);
    o.push('JUGADORES (id | nombre | puntos | V-D | medallas | muertes | nombre en Showdown | nota de equipo)');
    for (const id of IDS) { const s = D.get('players/' + id); o.push(`${id} | ${N(id)} | ${c[id].pts} | ${c[id].w}-${c[id].l} | ${[...c[id].gyms].sort().join(',') || 'ninguna'} | ${s.deaths | 0} | ${s.sdName || '—'} | ${s.team || '—'}`); }
    const sec = (t, l, f) => { o.push('', t); if (!l.length) o.push('(vacío)'); l.forEach(([k, v]) => o.push(`[${ref(k)}] ${f(v, k)}`)); };
    sec('RESULTADOS', late(list(D, 'events'), 120), e => `${evTxt(e)} | ${day(e.at)}`);
    sec('TIRADAS DE RULETA', late(list(D, 'spins'), 60), s => `${N(s.who)}: ${s.reward}${s.grant ? ' (regalo)' : ''} | ${day(s.at)}`);
    sec('POKÉMON ALEATORIOS GENERADOS', late(list(D, 'randoms'), 40), r => `${N(r.who)}: ${r.name}${r.void ? ' (anulado)' : ''} | ${day(r.at)}`);
    sec('INTERCAMBIOS', late(list(D, 'trades'), 40), t => `${trTxt(t)} | ${t.status} | ${day(t.at)}`);
    o.push('', 'SORTEOS'); list(D, 'draws').forEach(([, d]) => o.push(`Gimnasio ${d.gym}: ${d.matches.map(m => N(m.a) + ' vs ' + N(m.b)).join(', ')}`));
    o.push('', 'NORMAS'); A.rules().forEach((r, i) => o.push(`${i + 1}. ${r}`));
    const n = {}; A.rewards().forEach(r => { n[r] = (n[r] || 0) + 1; }); o.push('', 'PREMIOS DE LA RULETA (veces)'); for (const r in n) o.push(`${r} ×${n[r]}`);
    for (const id of IDS) { o.push('', `CAJA DE ${id}`); X.ownMons(id).forEach(m => o.push(`#${m.slot} ${monTxt(m)}${m.team ? ' | equipo' : ''}${m.src === 'sav' ? ' | sav' : ''}`)); }
    return o.join('\n').slice(0, 44000);
  }

  /* ---- acciones ---- */
  const bad = t => { throw new Error(t); };
  const who = v => { const k = A.toKey(v), p = A.PLAYERS.find(p => p.id === k || A.toKey(p.name) === k); return p ? p.id : bad(`no conozco al jugador «${v}»`); };
  const int = (v, a, z, t) => { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return Number.isInteger(n) && n >= a && n <= z ? n : bad(`${t} tiene que ser un número entre ${a} y ${z}`); };
  const txt = (v, max, t) => { const s = typeof v === 'string' ? v.trim() : ''; return s && s.length <= max ? s : bad(`${t}: falta el texto o pasa de ${max} caracteres`); };
  const find = (D, c, id) => { const k = String(id || '').replace(/[[\]]/g, '').trim(); return list(D, c).find(([p]) => ref(p) === k) || bad(`no encuentro el registro «${id}»`); };
  const monAt = (D, a) => { const o = who(a.jugador), s = int(a.hueco, 1, 999, 'el hueco'); return list(D, 'mons').find(([, m]) => m.owner === o && m.slot === s) || bad(`${N(o)} no tiene Pokémon en el hueco ${s}`); };
  const free = (D, o) => { const u = new Set(list(D, 'mons').filter(([, m]) => m.owner === o).map(([, m]) => m.slot)); let n = 1; while (u.has(n)) n++; return n; };
  const SAV = ' (viene de su partida: al sincronizar el .sav volverá como estaba)';
  const dupGym = (D, e, skip) => { if (e.result !== 'wipe' && list(D, 'events').some(([k, x]) => k !== skip && x.type === 'gym' && x.player === e.player && x.gym === e.gym && x.result !== 'wipe')) bad(`${N(e.player)} ya tiene superado el gimnasio ${e.gym}`); };
  const res = v => A.GYM[v] ? v : bad('el resultado tiene que ser clean, low, high, wipe o retry (a la segunda)');
  const cfg = (D, k, def) => D.get('config/' + k)?.list || def();
  const setText = (m, nick, lv) => { if (!m.sd?.text) return; const L = m.sd.text.split('\n');
    if (nick) { const base = L[0].match(/^(.*?)((?: \([MF]\))?(?: @ .*)?)$/), sp = base[1].match(/\(([^()]+)\)$/); L[0] = `${nick} (${sp ? sp[1] : base[1].trim()})${base[2]}`; }
    if (lv) { const i = L.findIndex(x => /^Level:/.test(x)); if (i >= 0) L[i] = 'Level: ' + lv; else L.splice(1, 0, 'Level: ' + lv); m.sd.level = lv; }
    m.sd.text = L.join('\n'); };
  // cada acción cambia la copia D y devuelve la frase que se enseña
  const OPS = {
    gimnasio(D, a, id) { const e = {type: 'gym', player: who(a.jugador), gym: int(a.gimnasio, 1, 8, 'el gimnasio'), result: res(a.resultado), by: WHO, bot: true, at: id.at}; dupGym(D, e); D.set('events/' + id.key, e); return `Añadir: ${evTxt(e)} (${A.sgn(A.GYM[e.result].pts)})`; },
    combate(D, a, id) { const w = who(a.ganador), l = who(a.perdedor); if (w === l) bad('ganador y perdedor son el mismo'); const s = A.drawSlot(w, l), used = s && list(D, 'events').some(([, x]) => x.gymDraw === s.gymDraw && x.match === s.match);
      const e = {type: 'pvp', winner: w, loser: l, ...(s && !used ? s : {}), by: WHO, bot: true, at: id.at}; D.set('events/' + id.key, e); return `Añadir: ${evTxt(e)} (+1)${e.gymDraw ? ` · sorteo del gimnasio ${e.gymDraw}` : ''}`; },
    editar_resultado(D, a) { const [k, e] = find(D, 'events', a.id), was = evTxt(e), n = {...e};
      if (e.type === 'gym') { if (a.jugador != null) n.player = who(a.jugador); if (a.gimnasio != null) n.gym = int(a.gimnasio, 1, 8, 'el gimnasio'); if (a.resultado != null) n.result = res(a.resultado); dupGym(D, n, k); }
      else { if (a.ganador != null) n.winner = who(a.ganador); if (a.perdedor != null) n.loser = who(a.perdedor); if (n.winner === n.loser) bad('ganador y perdedor son el mismo'); }
      D.set(k, n); return `Cambiar: ${was} → ${evTxt(n)}`; },
    borrar_resultado(D, a) { const [k, e] = find(D, 'events', a.id); D.delete(k); return `Borrar resultado: ${evTxt(e)}, ${day(e.at)}`; },
    muertes(D, a, id) { const p = who(a.jugador), s = D.get('players/' + p), n = a.valor != null ? int(a.valor, 0, 999, 'las muertes') : int((s.deaths | 0) + int(a.suma, -999, 999, 'la suma'), 0, 999, 'las muertes'); D.set('players/' + p, {...s, id: p, deaths: n, at: id.at}); return `Muertes de ${N(p)}: ${s.deaths | 0} → ${n}`; },
    nota_equipo(D, a, id) { const p = who(a.jugador), s = D.get('players/' + p), t = String(a.texto ?? '').trim().slice(0, 160); D.set('players/' + p, {...s, id: p, team: t, at: id.at}); return `Nota de equipo de ${N(p)}: ${t || '(vacía)'}`; },
    nombre_showdown(D, a) { const p = who(a.jugador), s = D.get('players/' + p), t = txt(a.nombre, 18, 'el nombre de Showdown'), o = IDS.find(i => i !== p && A.toKey(D.get('players/' + i).sdName || '') === A.toKey(t)); if (o) bad(`ese nombre ya lo tiene ${N(o)}`); D.set('players/' + p, {...s, id: p, sdName: t}); return `Nombre en Showdown de ${N(p)}: ${t}`; },
    norma_nueva(D, a, id) { const l = [...cfg(D, 'rules', A.rules)], t = txt(a.texto, 500, 'la norma'), i = a.posicion != null ? int(a.posicion, 1, l.length + 1, 'la posición') - 1 : l.length; l.splice(i, 0, t); D.set('config/rules', {list: l, at: id.at}); return `Añadir norma ${i + 1}: ${t}`; },
    // «antes» evita equivocarse de norma cuando en la misma propuesta se borran varias
    norma_editar(D, a, id) { const l = [...cfg(D, 'rules', A.rules)], i = rule(l, a), t = txt(a.texto, 500, 'la norma'), was = l[i]; l[i] = t; D.set('config/rules', {list: l, at: id.at}); return `Cambiar norma: ${was} → ${t}`; },
    norma_borrar(D, a, id) { const l = [...cfg(D, 'rules', A.rules)], [was] = l.splice(rule(l, a), 1); if (!l.length) bad('tiene que quedar al menos una norma'); D.set('config/rules', {list: l, at: id.at}); return `Borrar norma: ${was}`; },
    premio_nuevo(D, a, id) { const l = [...cfg(D, 'rewards', A.rewards)], t = txt(a.premio, 60, 'el premio'), n = int(a.veces ?? 1, 1, 50, 'las veces'); if (l.length + n > 200) bad('la ruleta admite 200 casillas'); for (let i = 0; i < n; i++) l.push(t); D.set('config/rewards', {list: l, at: id.at}); return `Añadir a la ruleta: ${t} ×${n}`; },
    premio_borrar(D, a, id) { let l = [...cfg(D, 'rewards', A.rewards)]; const k = A.toKey(a.premio), hit = l.filter(x => A.toKey(x) === k); if (!k || !hit.length) bad(`no hay ningún premio «${a.premio}»`); let n = a.veces != null ? int(a.veces, 1, hit.length, 'las veces') : hit.length; const t = n; l = l.reverse().filter(x => !(A.toKey(x) === k && n-- > 0)).reverse(); if (l.length < 2) bad('la ruleta necesita al menos 2 casillas'); D.set('config/rewards', {list: l, at: id.at}); return `Quitar de la ruleta: ${hit[0]} ×${t}`; },
    regalar_uso(D, a, id) { const p = who(a.jugador), leg = a.tipo === 'legendario'; if (!leg && a.tipo !== 'random') bad('el tipo tiene que ser random o legendario'); D.set(`spins/${id.at}-regalo-${p}`, {who: p, reward: leg ? '⭐ LEGENDARIO' : '🎲 Pokémon Random', reason: 'regalo', grant: true, by: WHO, at: id.at}); return `Regalar a ${N(p)} un uso de ${leg ? '⭐ LEGENDARIO' : '🎲 Pokémon Random'}`; },
    tirada_nueva(D, a, id) { const p = who(a.jugador), t = txt(a.premio, 60, 'el premio'), r = A.rewards().find(x => A.toKey(x) === A.toKey(t)) || t; D.set(`spins/${id.at}-${p}`, {who: p, reward: r, reason: 'otro', by: WHO, bot: true, at: id.at}); return `Apuntar tirada de ${N(p)}: ${r}`; },
    borrar_tirada(D, a) { const [k, s] = find(D, 'spins', a.id); D.delete(k); return `Borrar tirada de ${N(s.who)}: ${s.reward}, ${day(s.at)}`; },
    anular_aleatorio(D, a) { const [k, r] = find(D, 'randoms', a.id), v = a.anulado !== false; D.set(k, {...r, void: v}); return `${v ? 'Anular' : 'Recuperar'} aleatorio de ${N(r.who)}: ${r.name}`; },
    borrar_aleatorio(D, a) { const [k, r] = find(D, 'randoms', a.id); D.delete(k); return `Borrar aleatorio de ${N(r.who)}: ${r.name} (recupera el uso)`; },
    sorteo(D, a, id) { const g = int(a.gimnasio, 1, 8, 'el gimnasio'), k = 'draws/gym-' + g, had = D.has(k), o = A.shuffle(IDS), p = A.shuffle(o); D.set(k, {gym: g, order: o, matches: [{a: p[0], b: p[1]}, {a: p[2], b: p[3]}], by: WHO, at: id.at}); return `${had ? 'Repetir' : 'Hacer'} el sorteo del gimnasio ${g} (saldrá al azar al aplicar)`; },
    borrar_sorteo(D, a) { const g = int(a.gimnasio, 1, 8, 'el gimnasio'); if (!D.delete('draws/gym-' + g)) bad(`el gimnasio ${g} no está sorteado`); return `Borrar el sorteo del gimnasio ${g}`; },
    pokemon_nuevo(D, a, id) { const p = who(a.jugador), [set] = A.parseShowdown(txt(a.texto, 1500, 'el Pokémon')), f = set && A.findSpecies(set.species); if (!f) bad(`no reconozco la especie «${set?.species || a.texto}»`); const m = {owner: p, slot: free(D, p), file: ((set.nick || set.species).replace(/[^\w\- ]+/g, '').slice(0, 40) || 'pokemon') + '.txt', ...A.sdFields(set, f), by: WHO, at: id.at}; D.set('mons/' + id.key, m); return `Añadir a la caja de ${N(p)}: ${monTxt(m)}, hueco ${m.slot}`; },
    pokemon_editar(D, a) { const [k, o] = monAt(D, a), m = clone(o), nick = a.mote != null ? txt(a.mote, 12, 'el mote') : '', lv = a.nivel != null ? int(a.nivel, 1, 100, 'el nivel') : 0; if (!nick && !lv) bad('di qué cambiar: mote o nivel'); if (nick) m.nick = nick; if (lv) m.level = lv; setText(m, nick, lv); D.set(k, m); return `Cambiar en la caja de ${N(o.owner)}: ${monTxt(o)} → ${monTxt(m)}${o.src === 'sav' ? SAV : ''}`; },
    pokemon_borrar(D, a) { const [k, m] = monAt(D, a); D.delete(k); return `Borrar de la caja de ${N(m.owner)}: #${m.slot} ${monTxt(m)}${m.src === 'sav' ? SAV : ''}`; },
    pokemon_mover(D, a) { const [k, m] = monAt(D, a), n = int(a.a_hueco, 1, 999, 'el hueco'), o = list(D, 'mons').find(([q, x]) => q !== k && x.owner === m.owner && x.slot === n); if (o) D.set(o[0], {...o[1], slot: m.slot}); D.set(k, {...m, slot: n}); return `Mover en la caja de ${N(m.owner)}: ${monTxt(m)}, hueco ${m.slot} → ${n}${o ? ` (se intercambia con ${monTxt(o[1])})` : ''}`; },
    pokemon_pasar(D, a, id) { const [k, m] = monAt(D, a), to = who(a.a_jugador); if (to === m.owner) bad(`ya es de ${N(to)}`); D.set(k, {...m, owner: to, slot: free(D, to)}); D.set('trades/' + id.key, {type: 'gift', from: m.owner, to, a: k.slice(5), aLabel: X.monLabel(m), status: 'done', by: WHO, at: id.at, doneAt: id.at}); return `Pasar ${monTxt(m)} de ${N(m.owner)} a ${N(to)}`; },
    cancelar_intercambio(D, a) { const [k, t] = find(D, 'trades', a.id); if (t.status !== 'pending') bad('ese intercambio ya no está pendiente'); D.set(k, {...t, status: 'cancelled'}); return `Cancelar propuesta: ${trTxt(t)}`; },
    borrar_intercambio(D, a) { const [k, t] = find(D, 'trades', a.id); D.delete(k); return `Borrar del registro (los Pokémon no se mueven): ${trTxt(t)}`; },
  };
  function rule(l, a) { const i = a.antes ? l.findIndex(x => A.toKey(x) === A.toKey(a.antes)) : -1; if (i >= 0) return i; if (a.antes) bad(`no encuentro la norma «${a.antes}»`); return int(a.numero, 1, l.length, 'el número de norma') - 1; }

  // valida todo sobre una copia: o sale entero o no sale nada
  function plan(acts) {
    const from = snapshot(), D = new Map(from), base = Date.now(), lines = [], errs = [];
    if (acts.length > 60) return {errs: ['Son demasiados cambios de golpe (máximo 60).'], lines, writes: []};
    acts.forEach((a, i) => { const at = base + i, f = a && Object.hasOwn(OPS, a.accion) && OPS[a.accion];
      try { if (!f) bad(`no sé hacer «${a?.accion}»`); const t = f(D, a, {at, key: at + '-' + WHO + '-' + Math.random().toString(36).slice(2, 6)}); lines.push({t, del: /^(Borrar|Quitar|Anular|Repetir)/.test(t)}); } catch (e) { errs.push(e.message); } });
    const writes = [...new Set([...from.keys(), ...D.keys()])].filter(k => stab(from.get(k)) !== stab(D.get(k))).map(k => ({k, was: from.get(k) ?? null, now: D.get(k) ?? null}));
    return {lines, errs, writes};
  }
  // escribe solo si nadie ha tocado esos datos entretanto; todo a la vez
  async function commit(ws) {
    if (!allowed()) throw new Error('Solo Òscar puede usar este bot.');
    if (!X.online) throw new Error('Sin conexión con la base de datos.');
    const cur = snapshot(); const same = (k, v) => stab(v && k.startsWith('config/') ? v.list : v ?? null); // normas y premios: la fecha no cuenta
    if (ws.some(w => same(w.k, cur.get(w.k)) !== same(w.k, w.was))) throw new Error('Los datos han cambiado mientras tanto. Pídemelo otra vez.');
    const b = X.db.batch(); for (const w of ws) { const r = X.db.doc(w.k); if (w.now === null) b.delete(r); else b.set(r, w.now); } await b.commit();
  }

  /* ---- interfaz ---- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#abBtn{position:fixed;left:18px;bottom:18px;z-index:30;display:flex;align-items:center;gap:6px;background:#1a0b2e;border:1px solid #8b3dff;color:#eadcff;border-radius:999px;padding:0 16px 0 8px;min-height:52px;box-shadow:0 0 18px #8b3dff66}
#abPanel{position:fixed;left:18px;bottom:82px;z-index:32;width:min(440px,calc(100vw - 24px));height:min(640px,calc(100vh - 110px));background:#0d0618;border:1px solid #8b3dff;border-radius:16px;box-shadow:0 12px 50px #000c;display:flex;flex-direction:column;overflow:hidden}
#abPanel header{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#1a0b2e;border-bottom:1px solid #45217a}#abPanel h2{font-size:20px;margin-right:auto}
#abLog{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
#abPanel .cb-m.bot{background:#1f1036}#abPanel .cb-m.me{background:#3b1d6b}
.ab-plan{border:1px solid #8b3dff;border-radius:12px;padding:12px;background:#150a26}.ab-plan ul{margin:8px 0;padding-left:18px}.ab-plan li{margin:4px 0;overflow-wrap:anywhere}.ab-plan .del{color:#ff9d94}
#abForm{display:flex;gap:8px;padding:10px;border-top:1px solid #45217a}#abForm textarea{flex:1;min-height:44px;height:44px;resize:none}
@media(max-width:600px){#abBtn span:last-child{display:none}#abBtn{padding:0 8px}#abPanel{left:8px;right:8px;width:auto;bottom:78px;height:calc(100vh - 100px)}}
</style>`);
  document.body.insertAdjacentHTML('beforeend', `<button id="abBtn" type="button" class="hidden" aria-expanded="false" aria-controls="abPanel" aria-label="Òscar del abismo">${spr(487, .45)}<span>Òscar del abismo</span></button>
<section id="abPanel" class="hidden" role="dialog" aria-labelledby="abTitle"><header>${spr(487, .5)}<h2 id="abTitle">Òscar del abismo</h2><button type="button" id="abClose" class="small" aria-label="Cerrar">✕</button></header>
<div id="abLog" aria-live="polite"></div><form id="abForm"><textarea id="abIn" maxlength="2000" rows="1" placeholder="Ordena, señor del abismo…" aria-label="Tu orden"></textarea><button class="primary">Enviar</button></form></section>`);
  const log = $('abLog'), md = t => window.BB2Bot.md(t); let history = [], busy = false, started = false, session = 0;
  const say = (h, c) => { const d = document.createElement('div'); d.className = 'cb-m ' + c; d.innerHTML = h; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
  const note = t => { const h = history[history.length - 1]; if (h && h.role === 'assistant') h.content += `\n[${t}]`; };

  function card(p) {
    const d = document.createElement('div'); d.className = 'ab-plan'; const dead = p.lines.some(l => l.del);
    if (p.errs.length) { d.innerHTML = `<b>No puedo hacerlo así</b><ul>${p.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul><span class="note">No se ha tocado nada.</span>`; note('La web rechazó la propuesta: ' + p.errs.join('; ') + '. No se aplicó nada'); }
    else if (!p.writes.length) { d.innerHTML = '<span class="note">Eso ya está así: no hay nada que cambiar.</span>'; note('Sin cambios'); }
    else {
      d.innerHTML = `<b>Voy a hacer esto:</b><ul>${p.lines.map(l => `<li class="${l.del ? 'del' : ''}">${esc(l.t)}</li>`).join('')}</ul><div class="row"><button type="button" class="primary small">${dead ? 'Aplicar (borra datos)' : 'Aplicar'}</button><button type="button" class="small">Cancelar</button></div><div class="note" role="status" style="margin-top:6px"></div>`;
      const [ok, no] = d.querySelectorAll('button'), st = d.querySelector('[role=status]'); let done = false;
      no.addEventListener('click', () => { ok.remove(); no.remove(); st.textContent = 'Cancelado. No se ha tocado nada.'; note('Òscar canceló la propuesta'); });
      ok.addEventListener('click', async () => {
        ok.disabled = no.disabled = true; st.textContent = done ? 'Deshaciendo…' : 'Aplicando…';
        try {
          if (!done) { await commit(p.writes); done = true; no.remove(); ok.textContent = 'Deshacer'; ok.className = 'small'; ok.disabled = false; st.textContent = 'Hecho ✓'; note('Aplicado'); }
          else { await commit(p.writes.map(w => ({k: w.k, was: w.now, now: w.was}))); ok.remove(); st.textContent = 'Deshecho ✓'; note('Òscar lo deshizo'); }
        } catch (e) { ok.disabled = no.disabled = false; st.textContent = /^(Los datos|Sin conexión|Solo)/.test(e.message) ? e.message : 'La base de datos no ha aceptado el cambio. No se ha tocado nada.'; }
      });
    }
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  const BLOCK = /```\w*\s*([[{][\s\S]*?)```/;
  async function ask(text) {
    text = text.trim(); if (!text || busy || !allowed()) return; busy = true; const mine = session;
    say(esc(text).replace(/\n/g, '<br>'), 'me'); const w = say('El abismo piensa', 'bot'); w.classList.add('cb-wait');
    try {
      await X.loadMD(); if (!X.online) throw new Error('Sin conexión con la base de datos.');
      let out = '';
      for (let t = 0; t < 2; t++) {
        const r = await fetch((window.BB2_AI_URL || '').trim(), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({q: text, history: history.slice(-8), admin: forAI()})});
        out = (await r.text()).trim(); if (!r.ok) throw new Error(out || 'La IA no responde.');
        if (out && !out.startsWith('⚠️')) break;
        if (t || !/no está disponible|saturad/.test(out)) throw new Error(out.replace(/^⚠️\s*/, '') || 'La IA no ha respondido.'); await new Promise(z => setTimeout(z, 2500));
      }
      if (mine !== session || !allowed()) return;
      const m = out.match(BLOCK); let acts = null; w.classList.remove('cb-wait');
      const words = out.replace(BLOCK, '').replace(/```[\s\S]*$/, '').trim(); w.innerHTML = md(words || 'El abismo ha hablado.');
      history.push({role: 'user', content: text}, {role: 'assistant', content: out.slice(0, 3500)});
      if (m) { try { const j = JSON.parse(m[1]); acts = Array.isArray(j) ? j : [j]; } catch (e) {} if (acts) { if (acts.length) card(plan(acts)); } else say('No he entendido bien mi propia propuesta. Pídemelo otra vez.', 'bot'); }
      else if (/```/.test(out)) say('La propuesta ha llegado cortada. Pídemelo en partes más pequeñas.', 'bot');
      log.scrollTop = log.scrollHeight;
    } catch (e) { w.classList.remove('cb-wait'); w.textContent = '⚠️ ' + (/fetch|NetworkError/i.test(e.message) ? 'No puedo contactar con la IA.' : e.message); }
    finally { if (mine === session) busy = false; }
  }
  function open(v) {
    if (v && !allowed()) return; $('abPanel').classList.toggle('hidden', !v); $('abBtn').setAttribute('aria-expanded', v); if (!v) { $('abBtn').focus(); return; }
    if (v && !$('cbPanel').classList.contains('hidden')) $('cbClose').click(); $('abIn').focus(); if (started) return; started = true;
    say('Has despertado a <b>Òscar del abismo</b>. Desde aquí gobierno el Locke: resultados, muertes, normas, ruleta, sorteos, cajas e intercambios.<br><br>Ordena y te enseñaré qué voy a cambiar. <b>Nada se mueve hasta que pulses Aplicar.</b>', 'bot');
    const s = document.createElement('div'); s.className = 'cb-sug'; s.innerHTML = ['Resúmeme cómo va el Locke', 'Suma una muerte a Isma', 'Añade una norma', 'Borra el último resultado', 'Regálale un Pokémon Random a Daniel'].map(t => `<button type="button">${t}</button>`).join('');
    s.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('abIn').value = b.textContent; $('abIn').focus(); } }); log.appendChild(s);
  }
  $('abBtn').addEventListener('click', () => open($('abPanel').classList.contains('hidden'))); $('abClose').addEventListener('click', () => open(false));
  $('abPanel').addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  $('abIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('abForm').requestSubmit(); } });
  $('abForm').addEventListener('submit', e => { e.preventDefault(); if (busy) return; const v = $('abIn').value; $('abIn').value = ''; ask(v); });
  $('cbBtn').addEventListener('click', () => { if (!$('abPanel').classList.contains('hidden')) $('abPanel').classList.add('hidden'); });
  const login = $('login'), sync = () => { const on = login.classList.contains('hidden') && allowed(); $('abBtn').classList.toggle('hidden', !on); if (!on) { $('abPanel').classList.add('hidden'); log.innerHTML = ''; history = []; started = false; busy = false; session++; } };
  new MutationObserver(sync).observe(login, {attributes: true, attributeFilter: ['class']}); sync();
  window.BB2Abismo = {plan, commit, forAI, ops: Object.keys(OPS)};
})();
