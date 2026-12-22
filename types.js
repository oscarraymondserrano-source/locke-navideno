/* Calculadora de tipos (tabla moderna, 6.ª generación en adelante, con Hada). */
(() => {
  const T = ['normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'];
  const ES = {normal:'Normal',fire:'Fuego',water:'Agua',electric:'Eléctrico',grass:'Planta',ice:'Hielo',fighting:'Lucha',poison:'Veneno',ground:'Tierra',flying:'Volador',psychic:'Psíquico',bug:'Bicho',rock:'Roca',ghost:'Fantasma',dragon:'Dragón',dark:'Siniestro',steel:'Acero',fairy:'Hada'};
  const COL = {normal:'#9fa19f',fire:'#e62829',water:'#2980ef',electric:'#fac000',grass:'#3fa129',ice:'#3dcef3',fighting:'#ff8000',poison:'#9141cb',ground:'#915121',flying:'#81b9ef',psychic:'#ef4179',bug:'#91a119',rock:'#afa981',ghost:'#704170',dragon:'#5060e1',dark:'#624d4e',steel:'#60a1b8',fairy:'#ef70ef'};
  // atacante: [súper eficaz], [poco eficaz], [sin efecto]
  const C = {
    normal:  [[], ['rock','steel'], ['ghost']],
    fire:    [['grass','ice','bug','steel'], ['fire','water','rock','dragon'], []],
    water:   [['fire','ground','rock'], ['water','grass','dragon'], []],
    electric:[['water','flying'], ['electric','grass','dragon'], ['ground']],
    grass:   [['water','ground','rock'], ['fire','grass','poison','flying','bug','dragon','steel'], []],
    ice:     [['grass','ground','flying','dragon'], ['fire','water','ice','steel'], []],
    fighting:[['normal','ice','rock','dark','steel'], ['poison','flying','psychic','bug','fairy'], ['ghost']],
    poison:  [['grass','fairy'], ['poison','ground','rock','ghost'], ['steel']],
    ground:  [['fire','electric','poison','rock','steel'], ['grass','bug'], ['flying']],
    flying:  [['grass','fighting','bug'], ['electric','rock','steel'], []],
    psychic: [['fighting','poison'], ['psychic','steel'], ['dark']],
    bug:     [['grass','psychic','dark'], ['fire','fighting','poison','flying','ghost','steel','fairy'], []],
    rock:    [['fire','ice','flying','bug'], ['fighting','ground','steel'], []],
    ghost:   [['psychic','ghost'], ['dark'], ['normal']],
    dragon:  [['dragon'], ['steel'], ['fairy']],
    dark:    [['psychic','ghost'], ['fighting','dark','fairy'], []],
    steel:   [['ice','rock','fairy'], ['fire','water','electric','steel'], []],
    fairy:   [['fighting','dragon','dark'], ['fire','poison','steel'], []],
  };
  const eff = (a, d) => C[a][0].includes(d) ? 2 : C[a][1].includes(d) ? .5 : C[a][2].includes(d) ? 0 : 1;

  const $ = id => document.getElementById(id);
  const badge = t => `<span class="tbadge" style="background:${COL[t]}">${ES[t]}</span>`;
  window.BB2Types = {T, ES, eff, badge}; // lo usa teambuilder.js
  const list = ts => ts.length ? ts.map(badge).join('') : '<span class="note">Ninguno</span>';
  let sel = [];

  $('typePick').innerHTML = T.map(t => `<button type="button" class="tbtn" data-t="${t}" aria-pressed="false" style="--c:${COL[t]}">${ES[t]}</button>`).join('');
  $('typePick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const t = b.dataset.t;
    sel = sel.includes(t) ? sel.filter(x => x !== t) : [...sel, t].slice(-2);
    $('typeMon').value = ''; $('typeMonMsg').textContent = '';
    render();
  });
  $('typeClear').addEventListener('click', () => { sel = []; $('typeMon').value = ''; $('typeMonMsg').textContent = ''; render(); });

  function render() {
    for (const b of $('typePick').children) b.setAttribute('aria-pressed', sel.includes(b.dataset.t));
    const out = $('typeOut');
    if (!sel.length) { out.innerHTML = '<p class="note">Elige uno o dos tipos (o busca un Pokémon) para ver sus debilidades y resistencias.</p>'; return; }
    const g = {4: [], 2: [], .5: [], .25: [], 0: []};
    for (const a of T) { const m = sel.reduce((x, d) => x * eff(a, d), 1); if (m !== 1) g[m].push(a); }
    const def = `<div class="card"><h3>Al defender (${sel.map(t => ES[t]).join(' / ')})</h3>
      <dl class="tgrid">
        <dt>Muy débil ×4</dt><dd>${list(g[4])}</dd>
        <dt>Débil ×2</dt><dd>${list(g[2])}</dd>
        <dt>Resiste ×½</dt><dd>${list(g[.5])}</dd>
        <dt>Resiste mucho ×¼</dt><dd>${list(g[.25])}</dd>
        <dt>Inmune ×0</dt><dd>${list(g[0])}</dd>
      </dl></div>`;
    const atk = sel.map(a => `<div class="card"><h3>Al atacar con ${badge(a)}</h3>
      <dl class="tgrid">
        <dt>Súper eficaz ×2</dt><dd>${list(C[a][0])}</dd>
        <dt>Poco eficaz ×½</dt><dd>${list(C[a][1])}</dd>
        <dt>Sin efecto ×0</dt><dd>${list(C[a][2])}</dd>
      </dl></div>`).join('');
    out.innerHTML = def + atk;
  }

  // Buscar un Pokémon: usa los datos de la wiki del chat (wiki-kb.json) para rellenar sus tipos
  let mons = null;
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  async function loadMons() {
    if (mons) return mons;
    const r = await fetch('wiki-kb.json'); const data = await r.json();
    mons = new Map();
    for (const d of data.docs) {
      if (d.k !== 'pokemon' || d.u.split('/').filter(Boolean).length < 2) continue;
      const line = d.x.split('\n').slice(0, 5).find(l => l.split(' ').every(w => T.includes(w.toLowerCase())));
      if (line) mons.set(norm(d.n || d.t), {name: d.n || d.t, types: line.toLowerCase().split(' ')});
    }
    const dl = $('typeMonList'); dl.innerHTML = [...mons.values()].map(m => `<option value="${m.name.replace(/"/g, '&quot;')}">`).join('');
    return mons;
  }
  $('typeMon').addEventListener('focus', () => loadMons().catch(() => {}), {once: true});
  $('typeMonForm').addEventListener('submit', async e => {
    e.preventDefault();
    const q = norm($('typeMon').value); if (!q) return;
    const msg = $('typeMonMsg');
    try { await loadMons(); } catch { msg.textContent = 'No he podido cargar la lista de Pokémon.'; return; }
    const m = mons.get(q) || [...mons.values()].find(v => norm(v.name).startsWith(q));
    if (!m) { msg.textContent = 'No encuentro ese Pokémon (los nombres van en inglés, como en la wiki).'; return; }
    sel = m.types.slice(0, 2); msg.textContent = `${m.name}: ${sel.map(t => ES[t]).join(' / ')}`;
    render();
  });
  render();
})();
