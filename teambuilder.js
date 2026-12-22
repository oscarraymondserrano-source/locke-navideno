/* Teambuilder: equipos de hasta 6 Pokémon con los que hay en la caja del jugador (pestaña dentro de Cajas).
   Los equipos se guardan en config/equipos-<jugador>; sin conexión se quedan en este navegador.
   Usa lo que index.html deja en window.LOCKE y la tabla de tipos de types.js (BB2Types). */
(() => {
  const {T, ES, eff, badge} = window.BB2Types;
  const X = window.LOCKE, {$, esc, fmt, store, DEX, slug, spr, sprPct, monName, monLabel, ownMons, isMine, calcStats, loadMD} = X;
  const MAX = 6;
  // habilidades que cambian el daño recibido de un tipo
  const ABIL = {levitate: {ground: 0}, 'earth-eater': {ground: 0}, 'flash-fire': {fire: 0}, 'well-baked-body': {fire: 0}, 'volt-absorb': {electric: 0},
    lightningrod: {electric: 0}, 'lightning-rod': {electric: 0}, 'motor-drive': {electric: 0}, 'water-absorb': {water: 0}, 'storm-drain': {water: 0},
    'dry-skin': {water: 0, fire: 1.25}, 'sap-sipper': {grass: 0}, 'thick-fat': {fire: .5, ice: .5}, heatproof: {fire: .5}, 'water-bubble': {fire: .5}, 'purifying-salt': {ghost: .5}};

  let user = null, unsub = null, ready = false, localOnly = false, teams = [], cur = null, query = '', MV = null, mvFail = false, on = false;

  /* ---------- interfaz ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#cajaTabs{max-width:420px;margin:12px 0 4px}
#v-cajas.tb-on .wrap>:not(h2):not(#cajaTabs):not(#tb){display:none}
#v-cajas:not(.tb-on) #tb{display:none}
.tb-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0}
.tb-bar select{width:auto;flex:1 1 180px;max-width:280px}.tb-bar input{width:auto;flex:1 1 180px;max-width:280px}
.tb-team{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr))}
.tb-mon{background:var(--card);border-radius:14px;padding:12px;min-height:190px;display:flex;flex-direction:column;gap:6px;font-size:14px}
.tb-mon.empty{border:2px dashed var(--line);background:none;align-items:center;justify-content:center;color:var(--soft);text-align:center}
.tb-top{display:flex;gap:8px;align-items:center}.tb-top b{display:block;font-size:16px;overflow-wrap:anywhere}
.tb-top>div{flex:1}
.tb-mon ul{margin:0;padding:0;list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:4px}
.tb-mon li{background:#0e1630;border-radius:6px;padding:3px 8px;font-size:13px;overflow-wrap:anywhere}
.tb-acts{display:flex;gap:6px;margin-top:auto}
.tb-acts button{min-height:36px;padding:0 12px;font-size:14px;background:#0e1630}
.tb-pick{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));max-height:420px;overflow:auto;margin-top:10px;padding:2px}
.tb-grid{display:grid;gap:20px;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:20px;align-items:start}
.tb-tab th,.tb-tab td{padding:4px 6px;text-align:center;font-size:13px}
.tb-tab th:first-child,.tb-tab td:first-child{text-align:left}
.tb-tab .bad{color:#ff8a80;font-weight:700}.tb-tab .good{color:#7ee787}.tb-tab tr.warn{background:#e8392b26}
@media(max-width:820px){.tb-team{grid-template-columns:repeat(2,minmax(0,1fr))}.tb-grid{grid-template-columns:minmax(0,1fr)}}
@media(max-width:480px){.tb-team{grid-template-columns:minmax(0,1fr)}.tb-mon.empty{min-height:70px}}
</style>`);
  const view = $('v-cajas');
  view.querySelector('h2').insertAdjacentHTML('afterend', `
<div class="seg" id="cajaTabs" role="group" aria-label="Sección de Cajas"><button type="button" data-tb="0" aria-pressed="true">Cajas</button><button type="button" data-tb="1" aria-pressed="false">Teambuilder</button></div>
<div id="tb">
  <p class="note" style="margin:8px 0 0;max-width:70ch">Monta equipos de hasta 6 con los Pokémon de tu caja. No cambia nada en tu partida ni en tus cajas.</p>
  <div class="tb-bar">
    <select id="tbSel" aria-label="Equipo"></select><input id="tbName" maxlength="30" aria-label="Nombre del equipo" placeholder="Nombre del equipo">
    <button type="button" class="small" id="tbNew">Nuevo</button><button type="button" class="small" id="tbFrom">Copiar mi equipo 🎒</button><button type="button" class="small" id="tbDel">Borrar</button>
  </div>
  <div class="tb-team" id="tbTeam"></div>
  <div class="row" style="margin-top:12px"><button type="button" class="primary" id="tbCopy">Copiar para Showdown</button><a class="note" href="https://play.pokemonshowdown.com/teambuilder" target="_blank" rel="noopener">Abrir Showdown ↗</a></div>
  <div class="msg" id="tbMsg" role="status"></div>
  <div class="card" style="margin-top:12px"><h3>Tu caja</h3><input id="tbQ" type="search" placeholder="Buscar por nombre, tipo o movimiento…" aria-label="Buscar en tu caja" autocomplete="off"><div class="tb-pick" id="tbPick"></div></div>
  <div class="tb-grid"><div class="card" id="tbDef"></div><div class="card" id="tbAtk"></div></div>
</div>`);
  const say = t => { $('tbMsg').textContent = t; };

  /* ---------- datos ---------- */
  const key = () => 'rl-equipos-' + user;
  const clean = l => (Array.isArray(l) ? l : []).filter(t => t && t.id).slice(0, 30)
    .map(t => ({id: String(t.id), name: String(t.name || 'Equipo').slice(0, 30), mons: [...new Set((Array.isArray(t.mons) ? t.mons : []).map(String))].slice(0, MAX)}));
  const localGet = () => { try { return clean(JSON.parse(store.get(key()) || '[]')); } catch (e) { return []; } };
  const team = () => teams.find(t => t.id === cur) || null;
  const mon = id => X.mons.find(m => m._id === id && isMine(m));

  function watch() {
    const id = X.me ? X.me.id : null;
    if (id !== user) { if (unsub) unsub(); unsub = null; user = id; teams = []; cur = null; ready = false; localOnly = false; query = ''; $('tbQ').value = ''; say(''); }
    if (!user || unsub || localOnly) return;
    if (!X.db || !X.online) return;
    const mine = user;
    const fail = () => { if (mine !== user) return; localOnly = true; ready = true; teams = localGet(); say('No puedo leer tus equipos guardados: los cambios se quedan solo en este navegador.'); render(); };
    try {
      unsub = X.db.doc('config/equipos-' + mine).onSnapshot(s => {
        if (mine !== user) return;
        const l = clean(s.exists ? s.data().list : []), same = ready && JSON.stringify(l) === JSON.stringify(teams);
        teams = l; ready = true; if (!same) render();
      }, fail);
    } catch (e) { fail(); }
  }
  async function save(okMsg) {
    render();
    const list = clean(teams);
    if (localOnly) { store.set(key(), JSON.stringify(list)); say((okMsg ? okMsg + ' ' : '') + 'Guardado solo en este navegador.'); return; }
    try { await X.db.doc('config/equipos-' + user).set({list, at: Date.now()}); say(okMsg || 'Guardado ✓'); }
    catch (e) { say('No se pudo guardar el equipo. Comprueba la conexión.'); }
  }
  function addTeam(name, ids) {
    if (teams.length >= 30) { say('Has llegado al máximo de 30 equipos.'); return null; }
    const t = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, mons: ids}; teams.push(t); cur = t.id; return t;
  }
  const nextName = () => { let n = teams.length + 1; while (teams.some(t => t.name === 'Equipo ' + n)) n++; return 'Equipo ' + n; };

  // tipo y categoría de los movimientos, de los datos de la wiki
  const mk = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  async function loadMoves() {
    if (MV || mvFail) return;
    try {
      const j = await (await fetch('wiki-kb.json')).json(), m = new Map();
      for (const d of j.docs) if (d.k === 'moves') { const [t, c] = d.x.split(' · '); if (T.includes(t.toLowerCase())) m.set(mk(d.n || d.t), {t: t.toLowerCase(), c}); }
      MV = m;
    } catch (e) { mvFail = true; }
    render();
  }
  function row(m) {
    const MD = X.MD; if (!MD || !m.species) return null;
    return MD.f[m.form] || MD.f[slug(MD.en[m.species - 1] || '')] || MD.f[MD.i[m.species + '-0']] || null;
  }
  const typesOf = m => row(m)?.[2] || [];
  function taken(a, m) {
    let x = typesOf(m).reduce((v, d) => v * eff(a, d), 1);
    const ab = m.sd && ABIL[slug(m.sd.ability || '')]; if (ab && a in ab) x *= ab[a];
    return x;
  }

  /* ---------- pintar ---------- */
  function card(id, i) {
    const m = mon(id);
    const acts = `<div class="tb-acts">${i ? `<button type="button" data-left="${i}" aria-label="Mover antes">◀</button>` : ''}<button type="button" data-rm="${esc(id)}">Quitar</button></div>`;
    if (!m) return `<div class="tb-mon"><p class="note">Este Pokémon ya no está en tu caja.</p>${acts}</div>`;
    const sd = m.sd, r = row(m), sp = m.species ? DEX[m.species - 1] : 'Especie no reconocida';
    const spe = sd && r ? calcStats(r[1], sd)[5] : null;
    return `<div class="tb-mon"><div class="tb-top">${m.species ? spr(m.species, .7) : ''}<div><b>${esc(monName(m))}${m.shiny ? ' ✨' : ''}</b><span class="note">${esc(m.formName || sp)} · Nv. ${esc(m.level || '—')}</span></div></div>
      <div>${typesOf(m).map(badge).join(' ')}</div>
      ${sd ? `<div class="note">${esc(sd.ability || 'Sin habilidad')} · ${esc(sd.item || 'Sin objeto')}${spe ? ' · Vel. ' + spe : ''}</div><ul>${(sd.moves || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<div class="note">Sin movimientos ni objeto: añade sus datos de Showdown en Cajas.</div>'}
      ${acts}</div>`;
  }
  const fmtX = x => x === 1 ? '·' : x === 0 ? '0' : x === .5 ? '½' : x === .25 ? '¼' : '×' + fmt(x);
  function renderDef(L) {
    if (!L.length) { $('tbDef').innerHTML = '<h3>Defensa</h3><p class="note">Añade Pokémon para ver las debilidades del equipo.</p>'; return; }
    const rows = T.map(a => { const v = L.map(m => taken(a, m)); return {a, v, w: v.filter(x => x > 1).length, r: v.filter(x => x < 1).length}; });
    const bad = rows.filter(x => x.w >= 2 && x.w > x.r);
    $('tbDef').innerHTML = `<h3>Defensa</h3><p class="note">${bad.length ? 'Cuidado con: ' + bad.map(x => badge(x.a)).join(' ') : 'Ningún tipo destaca como debilidad del equipo.'}</p>
      <div class="scroll"><table class="tb-tab"><thead><tr><th>Ataque</th>${L.map(m => `<th title="${esc(monName(m))}">${m.species ? spr(m.species, .35) : '?'}</th>`).join('')}<th>Débiles</th><th>Resisten</th></tr></thead><tbody>
      ${rows.map(x => `<tr class="${bad.includes(x) ? 'warn' : ''}"><td>${badge(x.a)}</td>${x.v.map(n => `<td class="${n > 1 ? 'bad' : n < 1 ? 'good' : ''}">${fmtX(n)}</td>`).join('')}<td class="${x.w ? 'bad' : ''}">${x.w}</td><td class="${x.r ? 'good' : ''}">${x.r}</td></tr>`).join('')}</tbody></table></div>
      <p class="note" style="margin-top:8px">Tiene en cuenta los tipos de Boundless 2 y habilidades como Levitate o Flash Fire.</p>`;
  }
  function renderAtk(L) {
    const head = '<h3>Ataque</h3>';
    if (!L.length) { $('tbAtk').innerHTML = head + '<p class="note">Añade Pokémon para ver a qué tipos pegáis fuerte.</p>'; return; }
    if (!MV) { $('tbAtk').innerHTML = head + `<p class="note">${mvFail ? 'No he podido cargar los datos de los movimientos. Recarga la página.' : 'Cargando movimientos…'}</p>`; return; }
    const by = new Map(), unk = new Set();
    for (const m of L) for (const n of m.sd?.moves || []) { const d = MV.get(mk(n)); if (!d) unk.add(n); else if (d.c !== 'Status') by.set(d.t, [...(by.get(d.t) || []), `${n} (${monName(m)})`]); }
    if (!by.size) { $('tbAtk').innerHTML = head + '<p class="note">Ningún Pokémon del equipo tiene movimientos de ataque guardados.</p>'; return; }
    const hit = T.filter(d => [...by.keys()].some(a => eff(a, d) > 1)), no = T.filter(d => !hit.includes(d));
    $('tbAtk').innerHTML = head + `<p class="note">Según los movimientos de ataque del equipo, contra Pokémon de un solo tipo.</p>
      <dl class="tgrid"><dt>Súper eficaz contra</dt><dd>${hit.map(badge).join('') || '—'}</dd><dt>Sin cubrir</dt><dd>${no.map(badge).join('') || '¡Nada! Lo cubrís todo.'}</dd></dl>
      <h3 style="margin-top:14px">Tipos de ataque</h3><dl class="tgrid">${T.filter(t => by.has(t)).map(t => `<dt>${badge(t)}</dt><dd class="note">${esc(by.get(t).join(', '))}</dd>`).join('')}</dl>
      ${unk.size ? `<p class="note">Sin datos de: ${esc([...unk].join(', '))}.</p>` : ''}`;
  }
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function renderPick() {
    const all = X.me ? ownMons(X.me.id) : [], t = team(), q = norm(query.trim());
    const L = q ? all.filter(m => norm([m.nick, m.species ? DEX[m.species - 1] : '', m.formName, ...typesOf(m).flatMap(x => [x, ES[x]]), ...(m.sd?.moves || [])].join(' | ')).includes(q)) : all;
    $('tbPick').innerHTML = L.map(m => { const s = !!t && t.mons.includes(m._id);
      return `<button type="button" class="slot full${s ? ' sel' : ''}" data-add="${esc(m._id)}" aria-pressed="${s}" title="${esc(monLabel(m))}" ${ready ? '' : 'disabled'}><span class="no">${esc(m.slot)}</span>${m.species ? sprPct(m.species) : '?'}${m.shiny ? '<span class="shiny">✨</span>' : ''}<span class="nk">${esc(monName(m))}</span></button>`; }).join('')
      || `<p class="note" style="grid-column:1/-1">${all.length ? 'Ningún Pokémon coincide con la búsqueda.' : 'Tu caja está vacía. Añade Pokémon en la pestaña Cajas.'}</p>`;
  }
  function render() {
    if (!on) return;
    watch();
    if (!team()) cur = teams[0]?.id || null;
    const t = team(), ids = t ? t.mons : [];
    $('tbSel').innerHTML = teams.length ? teams.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)} (${x.mons.length}/${MAX})</option>`).join('') : `<option>${ready ? 'Sin equipos todavía' : 'Cargando equipos…'}</option>`;
    $('tbSel').disabled = !teams.length;
    if (document.activeElement !== $('tbName')) $('tbName').value = t ? t.name : '';
    $('tbName').disabled = !t; $('tbNew').disabled = $('tbFrom').disabled = !ready;
    const del = $('tbDel'); del.disabled = !t; del.dataset.c = ''; del.textContent = 'Borrar';
    $('tbTeam').innerHTML = Array.from({length: MAX}, (_, i) => ids[i] ? card(ids[i], i) : `<div class="tb-mon empty">Hueco ${i + 1}<br>Elige un Pokémon de tu caja</div>`).join('');
    const L = ids.map(mon).filter(Boolean); $('tbCopy').disabled = !L.length;
    renderPick();
    if (!X.MD) { $('tbDef').innerHTML = $('tbAtk').innerHTML = '<p class="note">Cargando datos…</p>'; return; }
    renderDef(L); renderAtk(L);
  }

  /* ---------- acciones ---------- */
  $('cajaTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    on = b.dataset.tb === '1'; view.classList.toggle('tb-on', on);
    for (const x of $('cajaTabs').children) x.setAttribute('aria-pressed', x === b);
    if (!on) return;
    render(); loadMD().then(render).catch(() => say('No se pudieron cargar los datos de Pokémon. Recarga la página.')); loadMoves();
  });
  $('tbSel').addEventListener('change', e => { cur = e.target.value; say(''); render(); });
  $('tbName').addEventListener('change', e => { const t = team(); if (!t) return; t.name = e.target.value.trim().slice(0, 30) || t.name; e.target.value = t.name; save(); });
  $('tbNew').addEventListener('click', () => { if (addTeam(nextName(), [])) save('Equipo creado.'); });
  $('tbFrom').addEventListener('click', () => {
    const ids = ownMons(X.me.id).filter(m => m.team).slice(0, MAX).map(m => m._id);
    if (!ids.length) { say('No sé cuál es tu equipo de la partida: conecta tu .sav en la pestaña Cajas.'); return; }
    if (addTeam(nextName(), ids)) save('Equipo creado con el de tu partida.');
  });
  $('tbDel').addEventListener('click', e => {
    const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = '¿Seguro? Pulsa otra vez'; return; }
    teams = teams.filter(t => t.id !== cur); cur = null; save('Equipo borrado.');
  });
  $('tbPick').addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b || !ready) return;
    const id = b.dataset.add, t = team() || addTeam(nextName(), []); if (!t) return;
    if (t.mons.includes(id)) t.mons = t.mons.filter(x => x !== id);
    else if (t.mons.length >= MAX) { say('El equipo ya tiene 6 Pokémon: quita uno antes.'); return; }
    else t.mons.push(id);
    save();
  });
  $('tbTeam').addEventListener('click', e => {
    const b = e.target.closest('button'), t = team(); if (!b || !t) return;
    if (b.dataset.rm) t.mons = t.mons.filter(x => x !== b.dataset.rm);
    else if (b.dataset.left) { const i = +b.dataset.left; [t.mons[i - 1], t.mons[i]] = [t.mons[i], t.mons[i - 1]]; }
    save();
  });
  $('tbQ').addEventListener('input', e => { query = e.target.value; renderPick(); });
  $('tbCopy').addEventListener('click', async () => {
    const L = (team()?.mons || []).map(mon).filter(Boolean), ok = L.filter(m => m.sd?.text), skip = L.length - ok.length;
    if (!ok.length) { say('Estos Pokémon no tienen datos de Showdown. Añádelos en la pestaña Cajas.'); return; }
    try { await navigator.clipboard.writeText(ok.map(m => m.sd.text.trim()).join('\n\n') + '\n'); say(`Copiado${skip ? ` (${skip} sin datos de Showdown no van)` : ''}. En Showdown: New Team → Import from text → pega.`); }
    catch (e) { say('El navegador no ha dejado copiar. Usa «Exportar a Showdown» en la pestaña Cajas.'); }
  });

  // se repinta cuando cambian las cajas o se entra con otro jugador
  window.BB2Team = {render};
})();
