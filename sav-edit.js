/* Apartado «Editar partida»: equipo, cajas, mochila y dinero de un .sav de Boundless Black 2.
   Todo pasa en el navegador. Antes de escribir se guarda una copia del original (IndexedDB «locke-copias») y se descarga. */
(() => {
  const X = window.LOCKE, {$, esc, spr, sprPct, loadMD} = X, {Save, ITEMS, POUCH, NBOX} = window.BB2Core, KEEP = 15;
  const NAT = ['Fuerte', 'Huraña', 'Audaz', 'Firme', 'Pícara', 'Osada', 'Dócil', 'Plácida', 'Agitada', 'Floja', 'Miedosa', 'Activa', 'Seria', 'Alegre', 'Ingenua', 'Modesta', 'Afable', 'Mansa', 'Tímida', 'Alocada', 'Serena', 'Amable', 'Grosera', 'Cauta', 'Rara'];
  const ST = ['PS', 'Ataque', 'Defensa', 'Velocidad', 'At. Esp.', 'Def. Esp.'], ORD = [0, 1, 2, 5, 3, 4]; // orden del juego → orden de la web
  let sv = null, name = '', handle = null, IT = null, MD = null, box = 0, sel = null, moving = false, tab = 'mons', busy = false, user = null, undo = [];

  document.head.insertAdjacentHTML('beforeend', `<style>
.ed-tabs{grid-template-columns:repeat(3,1fr);max-width:520px;margin:16px 0}
.ed-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:start}
.ed-party{margin-bottom:12px}.ed-form{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ed-form label{font-size:14px;color:var(--soft)}
.ed-form .w{grid-column:1/-1}.ed-six{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ed-bag{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:6px}
.ed-bag li{display:grid;grid-template-columns:minmax(0,1fr) 92px 44px;gap:8px;align-items:center;background:#0e1630;border-radius:10px;padding:6px 6px 6px 12px;overflow-wrap:anywhere}
.ed-bag button{padding:0;background:none}
.ed-bar{position:sticky;bottom:0;z-index:5;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 84px 12px 14px;margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.ed-warn{border-left:4px solid var(--gold);max-width:80ch}.ed-warn li{margin:4px 0}
@media(max-width:820px){.ed-grid{grid-template-columns:minmax(0,1fr)}}
</style>`);
  $('v-editor').innerHTML = `<section class="band"><div class="wrap">
  <h2>Editar partida</h2>
  <p class="note" style="margin:8px 0 14px;max-width:70ch">Cambia tu <code>.sav</code> de Boundless Black 2: mete objetos en la mochila, mueve Pokémon entre el equipo y el PC o edita sus datos. El archivo no sale de tu ordenador.</p>
  <div class="card ed-warn"><b>Antes de guardar</b><ul style="margin:6px 0 0;padding-left:20px"><li>Guarda dentro del juego y <b>cierra melonDS</b>. Si está abierto, puede pisar los cambios.</li><li>No uses savestates antiguos después: te devolverían la partida de antes.</li><li>Los cambios en IV, naturaleza, habilidad, nivel o EV salen en <a href="#trampas">Trampas</a> cuando se actualicen tus cajas.</li></ul></div>
  <div class="row" style="margin-top:14px"><button type="button" class="primary" id="edOpen">Abrir partida</button><input type="file" id="edFile" accept=".sav,.dsv" class="hidden"><span class="note" id="edName"></span></div>
  <div class="msg" id="edMsg" role="status"></div>
  <div class="seg ed-tabs" id="edTabs" role="group" aria-label="Qué editar"><button type="button" data-t="mons">Pokémon</button><button type="button" data-t="bag">Mochila</button><button type="button" data-t="bk">Copias</button></div>
  <div id="edBody"></div>
  <div class="ed-bar hidden" id="edBar"><b id="edState"></b><button type="button" class="primary small" id="edSave">Guardar en la partida</button><button type="button" class="small" id="edDl">Descargar .sav</button><button type="button" class="small" id="edUndo">Deshacer</button></div>
</div></section>
<datalist id="edItems"></datalist><datalist id="edMoves"></datalist><datalist id="edBagItems"></datalist>`;
  const say = t => { $('edMsg').textContent = t; };

  /* ---- copias de seguridad ---- */
  const DB = () => new Promise((ok, ko) => { const r = indexedDB.open('locke-copias', 1); r.onupgradeneeded = () => r.result.createObjectStore('c', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  async function store(mode, f) { const d = await DB(); try { return await new Promise((ok, ko) => { const t = d.transaction('c', mode), r = f(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ko(t.error); }); } finally { d.close(); } }
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const mine = async () => (await store('readonly', s => s.getAll())).filter(c => c.who === X.me.id).sort((a, b) => b.at - a.at);
  async function backup(bytes, file) {
    const l = await mine(); if (l[0] && same(l[0].bytes, bytes)) return l[0];
    const c = {id: X.me.id + '-' + Date.now(), who: X.me.id, at: Date.now(), name: file, bytes: bytes.slice()};
    await store('readwrite', s => s.put(c));
    const r = await store('readonly', s => s.get(c.id)); if (!r || !same(r.bytes, bytes)) throw new Error('copia');
    for (const x of l.slice(KEEP - 1)) await store('readwrite', s => s.delete(x.id));
    return c;
  }
  const stamp = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}`; };
  const bkName = c => c.name.replace(/(\.\w+)?$/, m => ` (copia ${stamp(c.at)})${m || '.sav'}`);
  function download(bytes, file) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], {type: 'application/octet-stream'})); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  /* ---- abrir y guardar ---- */
  async function data() {
    MD = await loadMD(); if (IT) return;
    IT = await (await fetch('sav-items.json')).json();
    const opt = ids => ids.map(i => `<option value="${esc(label(i))}">`).join('');
    $('edItems').innerHTML = opt(Object.keys(MD.it)); $('edBagItems').innerHTML = opt([...ITEMS.med, ...ITEMS.items, ...ITEMS.berry]);
    $('edMoves').innerHTML = Object.values(MD.mv).sort().map(n => `<option value="${esc(n)}">`).join('');
  }
  const label = i => { const x = IT[i]; return !x ? 'Objeto #' + i : x[1] ? `${x[1]} (${x[0]})` : x[0]; };
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const findItem = (t, ids) => { const q = norm(t); return +(ids.find(i => IT[i] && [label(i), ...IT[i]].some(n => norm(n) === q)) || 0); };
  async function load(bytes, file, h) {
    await data(); const s = new Save(bytes, MD);
    let extra = ''; try { await backup(bytes, file); extra = 'Copia de seguridad guardada.'; } catch (e) { extra = 'No he podido guardar la copia en este navegador; se descargará al guardar.'; }
    user = X.me.id; sv = s; name = file; handle = h || null; sel = null; moving = false; undo = []; box = 0;
    const no = s.okBox.map((x, i) => x ? 0 : i + 1).filter(Boolean);
    say([extra, !s.okParty && 'El equipo no pasa la comprobación y queda bloqueado.', no.length && `Cajas bloqueadas: ${no.join(', ')}.`].filter(Boolean).join(' ')); render();
  }
  async function guard(f) { if (busy) return; busy = true; try { await f(); } catch (e) { if (e?.name !== 'AbortError') say(e?.message || 'Algo ha fallado. No se ha escrito nada.'); } finally { busy = false; } }
  const leave = () => !sv || !sv.dirty || confirm('Tienes cambios sin guardar. ¿Descartarlos?');
  $('edOpen').addEventListener('click', () => { if (!leave()) return;
    if (!window.showOpenFilePicker) { $('edFile').click(); return; }
    guard(async () => {
      let h = X.savHandle; if (h && !confirm(`¿Abrir la partida que tienes conectada (${h.name})? Pulsa Cancelar para elegir otra.`)) h = null;
      if (!h) [h] = await showOpenFilePicker({types: [{description: 'Partida de melonDS', accept: {'application/octet-stream': ['.sav', '.dsv']}}]});
      const f = await h.getFile(); await load(new Uint8Array(await f.arrayBuffer()), f.name, h);
    }); });
  $('edFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) guard(async () => load(new Uint8Array(await f.arrayBuffer()), f.name)); });
  const read = async h => new Uint8Array(await (await h.getFile()).arrayBuffer());
  // escribe y vuelve a leer para confirmar que ha quedado bien
  async function write(h, bytes) {
    if (await h.requestPermission({mode: 'readwrite'}) !== 'granted') throw new Error('Sin permiso para escribir en el archivo. Usa «Descargar .sav».');
    const w = await h.createWritable(); try { await w.write(bytes); await w.close(); } catch (e) { try { await w.abort(); } catch (x) {} throw new Error('No se ha podido escribir. Cierra melonDS y prueba otra vez.'); }
    if (!same(await read(h), bytes)) throw new Error('Lo escrito no coincide. Restaura la copia desde «Copias».');
  }
  $('edSave').addEventListener('click', () => guard(async () => {
    const out = sv.finish();
    if (await handle.requestPermission({mode: 'readwrite'}) !== 'granted') throw new Error('Sin permiso para escribir en el archivo. Usa «Descargar .sav».');
    if (!same(await read(handle), sv.orig)) throw new Error('La partida ha cambiado desde que la abriste (¿has guardado en el juego?). Ábrela otra vez para no perder progreso.');
    if (!confirm('¿Has cerrado melonDS? Se va a escribir en tu partida. Antes se descarga una copia de la original.')) return;
    let kept = true; try { await backup(sv.orig, name); } catch (e) { kept = false; }
    download(sv.orig, bkName({name, at: Date.now()}));
    if (!kept && !confirm('No he podido guardar la copia en el navegador. ¿Se ha descargado la copia y quieres seguir?')) return;
    await write(handle, out); sv = new Save(out, MD); undo = []; render(); say('Guardado en tu partida ✓ Ya puedes abrir melonDS. La original está en «Copias» y en tus descargas.');
  }));
  $('edDl').addEventListener('click', () => guard(async () => {
    const out = sv.finish(); let t = 'La original está en «Copias».'; try { await backup(sv.orig, name); } catch (e) { t = 'No he podido guardar copia en el navegador: conserva tu .sav original.'; }
    download(out, name); say(`Descargado. Cierra melonDS y pon este archivo en lugar de tu .sav, con el mismo nombre. ${t}`);
  }));
  $('edUndo').addEventListener('click', () => { if (undo.length) { sv.b = undo.pop(); sel = null; moving = false; say('Deshecho.'); render(); } });
  // aplica un cambio entero o ninguno
  function act(f, ok) { const was = sv.b.slice(); try { f(); } catch (e) { sv.b = was; say(e.message); return false; } if (!same(was, sv.b)) { undo.push(was); if (undo.length > 30) undo.shift(); } say(ok || ''); render(); return true; }
  addEventListener('beforeunload', e => { if (sv && sv.dirty) e.preventDefault(); });

  /* ---- pantalla ---- */
  const eq = (a, b) => a && b && a.p === b.p && a.b === b.b && a.s === b.s;
  function slot(r, no) {
    const g = sv.get(r), m = g && !g.bad && sv.info(r), at = r.p != null ? `p${r.p}` : `b${r.b}-${r.s}`;
    const t = m ? `${m.nick || m.formName}, nivel ${m.level}` : g ? 'Hueco dañado' : 'Hueco vacío';
    return `<button type="button" class="slot ${m ? 'full' : ''} ${eq(r, sel) ? 'sel' : ''}" data-at="${at}" aria-label="${esc(t)}" title="${esc(t)}"><span class="no">${no}</span>${m ? (m.egg ? '🥚' : m.num ? sprPct(m.num) : '?') + `<span class="nk">${esc(m.egg ? 'Huevo' : m.nick || m.formName)}</span>${m.shiny ? '<span class="shiny">✨</span>' : ''}` : g ? '⚠️' : ''}</button>`;
  }
  const field = (l, h, w) => `<label class="${w ? 'w' : ''}">${l}${h}</label>`;
  function detail() {
    if (!sel || !sv.get(sel)) return '<p class="note">Toca un Pokémon para editarlo o moverlo.</p>';
    const g = sv.get(sel); if (g.bad) return '<p class="note">Este hueco está dañado en tu partida. No lo toco.</p>';
    const m = sv.info(sel), pl = g.pl, mv = `<button type="button" class="small" id="edMove" aria-pressed="${moving}">${moving ? 'Cancelar' : 'Mover'}</button>`;
    if (m.egg || !m.num) return `<h3>${m.egg ? 'Huevo' : esc(m.formName)}</h3><p class="note">Este solo se puede mover.</p>${mv}`;
    const iv = ORD.map(k => m.ivs[k]), ev = ORD.map(k => m.evs[k]), ab = sv.abilities(pl), it = pl[0xA] | pl[0xB] << 8;
    const six = (id, v, z) => `<div class="ed-six">${ST.map((n, k) => `<label>${n}<input type="number" min="0" max="${z}" value="${v[k]}" data-${id}="${k}"></label>`).join('')}</div>`;
    return `<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px">${spr(m.num, .75)}<div style="flex:1"><b>${esc(m.nick || m.formName)}</b><div class="note">${esc(m.formName)}</div></div>${mv}</div>
<form id="edForm" class="ed-form" autocomplete="off">${field('Mote', `<input name="nick" maxlength="10" value="${esc(m.nick)}" placeholder="${esc(m.formName)}">`)}${field('Nivel', `<input name="level" type="number" min="1" max="100" value="${m.level}">`)}
${field('Objeto que lleva', `<input name="item" list="edItems" value="${it ? esc(label(it)) : ''}" placeholder="Ninguno">`, 1)}
${field('Naturaleza', `<select name="nature">${NAT.map((n, i) => `<option value="${i}" ${i === m.nature ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
${field('Habilidad', ab.length ? `<select name="ability">${ab.map(a => `<option value="${a.id}" ${a.id === pl[0x15] ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</select>` : `<input disabled value="${esc(m.ability || '—')}">`)}
${[0, 1, 2, 3].map(k => field('Movimiento ' + (k + 1), `<input name="m${k}" list="edMoves" value="${esc(m.moves[k] || '')}" placeholder="—">`)).join('')}
<div class="w"><b>IV</b> <span class="note">(0 a 31)</span>${six('iv', iv, 31)}</div><div class="w"><b>EV</b> <span class="note">(0 a 255, máximo 510 en total)</span>${six('ev', ev, 255)}</div>
<button class="primary w">Aplicar cambios</button><p class="note w" style="margin:0">Un movimiento nuevo entra con 5 PP: cúralo en un Centro Pokémon.</p></form>`;
  }
  function mons() {
    return `<div class="ed-grid"><div><h3>Equipo</h3>${sv.okParty ? `<div class="pcbox ed-party"><div class="slots">${[0, 1, 2, 3, 4, 5].map(i => slot({p: i}, i + 1)).join('')}</div></div>` : '<p class="note">Bloqueado: no pasa la comprobación.</p>'}
<div class="pcbox"><div class="boxhead"><button type="button" data-box="-1" aria-label="Caja anterior">◀</button><b>Caja ${box + 1}</b><button type="button" data-box="1" aria-label="Caja siguiente">▶</button></div><div class="slots">${sv.okBox[box] ? Array.from({length: 30}, (_, s) => slot({b: box, s}, s + 1)).join('') : '<p style="grid-column:1/-1">Caja bloqueada: no pasa la comprobación.</p>'}</div></div>
${moving ? '<p class="note" style="margin-top:10px"><b>Toca el hueco de destino.</b> Si está ocupado, se intercambian. Puedes cambiar de caja.</p>' : ''}</div><div class="card">${detail()}</div></div>`;
  }
  function bag() {
    if (sv.bagErr) return `<div class="card"><p class="note">${esc(sv.bagErr)} La dejo bloqueada para no romper tu partida.</p></div>`;
    const list = k => { const l = sv.pouch(k); return l.length ? `<ul class="ed-bag">${l.map(x => `<li><span>${esc(label(x.id))}</span><input type="number" min="0" max="999" value="${x.n}" data-k="${k}" data-id="${x.id}" aria-label="Cantidad de ${esc(label(x.id))}"><button type="button" data-rm="${k}" data-id="${x.id}" aria-label="Quitar ${esc(label(x.id))}">✕</button></li>`).join('')}</ul>` : '<p class="note">Vacío.</p>'; };
    return `<div class="ed-grid"><div class="card">${['med', 'items', 'berry'].map(k => `<h3>${POUCH.find(p => p[0] === k)[1]}</h3>${list(k)}`).join('')}</div>
<div class="stack-c"><div class="card"><h3>Añadir objeto</h3><form id="edAdd" class="ed-form" autocomplete="off">${field('Objeto', '<input name="it" list="edBagItems" required placeholder="Hiperpoción, Ultra Ball…">', 1)}${field('Cantidad', '<input name="n" type="number" min="1" max="999" value="10" required>')}<button class="primary" style="align-self:end">Añadir</button></form>
<div class="row" style="margin-top:12px">${[26, 25, 23, 28, 2, 50].map(i => `<button type="button" class="small" data-q="${i}">+10 ${esc(IT[i][1] || IT[i][0])}</button>`).join('')}</div>
<p class="note">Las megapiedras y los objetos nuevos del romhack se dan en Pokémon → «Objeto que lleva». Los objetos clave y las MT no se tocan.</p></div>
<div class="card"><h3>Dinero</h3>${sv.money == null ? '<p class="note">Bloqueado: no pasa la comprobación.</p>' : `<form id="edMoney" class="row"><input name="v" type="number" min="0" max="9999999" value="${sv.money}" aria-label="Dinero" style="flex:1 1 140px;width:auto"><button>Aplicar</button></form>`}</div></div></div>`;
  }
  async function copies() {
    let l; try { l = await mine(); } catch (e) { $('edBody').innerHTML = '<div class="card"><p class="note">Este navegador no deja guardar copias. Se descargan al guardar.</p></div>'; return; }
    if (tab !== 'bk') return;
    $('edBody').innerHTML = `<div class="card"><h3>Copias de seguridad</h3><p class="note">Se hace una al abrir una partida y otra antes de guardar. Se quedan las ${KEEP} últimas en este navegador; si borras sus datos, se pierden. Las descargadas las conservas tú.</p>
${l.length ? `<ul class="ed-bag">${l.map(c => `<li style="grid-template-columns:minmax(0,1fr) auto auto"><span>${new Date(c.at).toLocaleString('es-ES')}<br><small class="note">${esc(c.name)}</small></span><button type="button" class="small" style="padding:0 10px" data-bd="${esc(c.id)}">Descargar</button>${handle ? `<button type="button" class="small" style="padding:0 10px" data-br="${esc(c.id)}">Restaurar</button>` : ''}</li>`).join('')}</ul>${handle ? '' : '<p class="note">Para restaurar: descarga la copia y ponla en lugar de tu .sav con su nombre de siempre. En Chrome o Edge, abre antes tu partida y tendrás el botón «Restaurar».</p>'}` : '<p class="note">Todavía no hay copias.</p>'}</div>`;
  }
  function render() {
    if (X.me && user !== X.me.id) { user = X.me.id; sv = null; handle = null; name = ''; sel = null; undo = []; say(''); }
    document.querySelectorAll('#edTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab));
    const d = !!sv && sv.dirty; $('edName').textContent = sv ? name : ''; $('edBar').classList.toggle('hidden', !sv);
    $('edState').textContent = d ? 'Cambios sin guardar' : 'Sin cambios'; $('edSave').classList.toggle('hidden', !handle); $('edSave').disabled = $('edDl').disabled = !d; $('edUndo').disabled = !undo.length;
    if (tab === 'bk') { if (X.me) copies(); return; }
    $('edBody').innerHTML = !sv ? '<div class="card"><p class="note">Abre tu partida para empezar. El .sav de melonDS está junto al juego.</p></div>' : tab === 'bag' ? bag() : mons();
  }

  $('edTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; moving = false; render(); } });
  const addItem = (id, n) => { const k = ['med', 'items', 'berry'].find(k => ITEMS[k].includes(id)), h = sv.pouch(k).find(x => x.id === id), t = Math.min(999, (h ? h.n : 0) + n); act(() => sv.setItem(k, id, t), `${label(id)}: ahora tienes ${t}.`); };
  $('edBody').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.at) {
      const r = D.at[0] === 'p' ? {p: +D.at.slice(1)} : {b: +D.at.slice(1).split('-')[0], s: +D.at.split('-')[1]};
      if (moving && sel) { moving = false; if (eq(r, sel)) { render(); return; } const from = sel; if (act(() => sv.move(from, r), 'Movido.')) { sel = null; } render(); } else { sel = sv.get(r) ? r : null; render(); }
    } else if (D.box) { box = (box + +D.box + NBOX) % NBOX; if (!moving) sel = null; render(); }
    else if (b.id === 'edMove') { moving = !moving; render(); }
    else if (D.rm) act(() => sv.setItem(D.rm, +D.id, 0), `${label(D.id)}: quitado.`);
    else if (D.q) addItem(+D.q, 10);
    else if (D.bd) guard(async () => { const c = await store('readonly', s => s.get(D.bd)); download(c.bytes, bkName(c)); });
    else if (D.br) guard(async () => {
      const c = await store('readonly', s => s.get(D.br));
      if (!confirm(`¿Has cerrado melonDS? Tu partida volverá a como estaba el ${new Date(c.at).toLocaleString('es-ES')} y perderás lo jugado después. Antes se guarda una copia de la actual.`)) return;
      const now = await read(handle); await backup(now, handle.name); await write(handle, c.bytes); sv = new Save(c.bytes, MD); undo = []; sel = null; render(); say('Copia restaurada ✓');
    });
  });
  $('edBody').addEventListener('change', e => { const D = e.target.dataset; if (D.k && D.id && !act(() => sv.setItem(D.k, +D.id, e.target.value === '' ? NaN : +e.target.value), 'Cantidad cambiada.')) render(); });
  $('edBody').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => f.elements[n].value;
    if (f.id === 'edMoney') { act(() => { sv.money = v('v') === '' ? NaN : +v('v'); }, 'Dinero cambiado.'); return; }
    if (f.id === 'edAdd') { const id = findItem(v('it'), [...ITEMS.med, ...ITEMS.items, ...ITEMS.berry]); if (!id) { say('No encuentro ese objeto. Elígelo de la lista.'); return; } addItem(id, +v('n')); return; }
    const m = sv.info(sel), pl = sv.get(sel).pl, c = {}, num = x => x === '' ? NaN : +x;
    if (v('nick').trim() !== m.nick) { if (!v('nick').trim()) { say('Escribe un mote (de 1 a 10 caracteres).'); return; } c.nick = v('nick'); }
    if (num(v('level')) !== m.level) c.level = num(v('level'));
    const cur = pl[0xA] | pl[0xB] << 8, it = v('item').trim();
    if (it !== (cur ? label(cur) : '')) { const id = it ? findItem(it, Object.keys(MD.it)) : 0; if (it && !id) { say('No encuentro ese objeto. Elígelo de la lista.'); return; } c.item = id; }
    if (+v('nature') !== m.nature) c.nature = +v('nature');
    if (f.elements.ability && +v('ability') !== pl[0x15]) c.ability = +v('ability');
    const mvs = [0, 1, 2, 3].map(k => v('m' + k).trim());
    if (mvs.some((x, k) => x !== (m.moves[k] || ''))) {
      c.moves = []; for (const x of mvs) { if (!x) continue; const old = m.moves.indexOf(x), id = old >= 0 ? [0x28, 0x2A, 0x2C, 0x2E].map(o => pl[o] | pl[o + 1] << 8).filter(Boolean)[old] : +Object.keys(MD.mv).find(i => norm(MD.mv[i]) === norm(x)); if (!id) { say(`No conozco el movimiento «${x}». Elígelo de la lista.`); return; } c.moves.push(id); }
    }
    const six = k => [...f.querySelectorAll(`[data-${k}]`)].map(i => num(i.value)), iv = six('iv'), ev = six('ev');
    if (iv.some((x, k) => x !== m.ivs[ORD[k]])) c.ivs = iv; if (ev.some((x, k) => x !== m.evs[ORD[k]])) c.evs = ev;
    if (!Object.keys(c).length) { say('No has cambiado nada.'); return; }
    act(() => sv.edit(sel, c), 'Cambios aplicados. Falta guardarlos en la partida.');
  });
  addEventListener('hashchange', () => { if (location.hash === '#editor') render(); });
  render();
})();
