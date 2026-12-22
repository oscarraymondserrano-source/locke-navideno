/* Asistente de Boundless 2: responde preguntas con la información de boundlessblack2wiki.com
   (copiada en wiki-kb.json). Si hay un Worker configurado (ai-config.js), busca las páginas relevantes y
   se las pasa a la IA (Gemini, ChatGPT o Claude) para que responda; si no, responde con la búsqueda local. */
(() => {
  const WIKI = 'https://boundlessblack2wiki.com';
  const TYPES = 'normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ');
  const TYPE_ES = {normal:'Normal',fire:'Fuego',water:'Agua',grass:'Planta',electric:'Eléctrico',ice:'Hielo',fighting:'Lucha',poison:'Veneno',ground:'Tierra',flying:'Volador',psychic:'Psíquico',bug:'Bicho',rock:'Roca',ghost:'Fantasma',dragon:'Dragón',dark:'Siniestro',steel:'Acero',fairy:'Hada'};

  // Español -> términos de la wiki (en inglés). Se aplican sobre texto sin tildes y en minúsculas.
  const ES = [
    [/\bniveles? (maximo|max|tope|limite)s?\b|\blimites? de nivel\b|\btope de nivel\b|\bcap(s)? de nivel\b/g, ' level caps '],
    [/\bcalle victoria\b/g, ' victory road '], [/\balto mando\b/g, ' elite four '], [/\bmega ?piedras?\b/g, ' mega stone '],
    [/\btutor(es)? de movimientos?\b/g, ' move tutors '], [/\bcaramelos? raros?\b/g, ' rare candy '],
    [/\bmetro batalla\b/g, ' battle subway '], [/\btorneo mundial\b|\bpwt\b/g, ' pokemon world tournament '],
    [/\bforma(s)? regional(es)?\b/g, ' regional forms '], [/\bpiedra eterna\b/g, ' everstone '],
    [/\bcordon union\b/g, ' linking cord '], [/\bpiedra lunar\b/g, ' moon stone '], [/\bpiedra solar\b/g, ' sun stone '],
    [/\bpiedra fuego\b/g, ' fire stone '], [/\bpiedra trueno\b/g, ' thunder stone '], [/\bpiedra agua\b/g, ' water stone '],
    [/\bpiedra hoja\b/g, ' leaf stone '], [/\bpiedra hielo\b/g, ' ice stone '], [/\bpiedra alba\b/g, ' dawn stone '],
    [/\bpiedra noche\b/g, ' dusk stone '], [/\bpiedra dia\b/g, ' shiny stone '], [/\bpiedra activadora\b/g, ' key stone '],
    [/\bamuleto iris\b/g, ' shiny charm '], [/\bcapsula (de )?habilidad\b/g, ' ability capsule '], [/\bparche (de )?habilidad\b/g, ' ability patch '],
    [/\brestos\b/g, ' leftovers '], [/\bbanda focus\b/g, ' focus sash '], [/\bcinta eleccion\b/g, ' choice band '],
    [/\bgafas eleccion\b/g, ' choice specs '], [/\bpanuelo eleccion\b/g, ' choice scarf '], [/\bvidasfera\b/g, ' life orb '],
    [/\bmineral evolutivo\b/g, ' eviolite '], [/\bchapas?\b/g, ' bottle cap '], [/\bcaramelo raro infinito\b/g, ' inf rare candy '],
    [/\b(mt|tm|mo|hm) ?0*(\d{1,3})\b/g, (m, a, n) => ' ' + (/^(mo|hm)$/.test(a) ? 'hm' : 'tm') + n.padStart(2, '0') + ' '],
    [/\b(\w{4,})itas?\b/g, '$1ite'],
    [/\bmt(s)?\b/g, ' tm '], [/\bmo(s)?\b/g, ' hm '], [/\bvariocolor\b|\bshinys?\b/g, ' shiny '],
    [/\bmentas?\b/g, ' mint nature '], [/\bnaturalezas?\b/g, ' nature '], [/\bdescarga(r)?\b|\bparche\b/g, ' download patch '],
    [/\bgimnasios?\b/g, ' gym '], [/\blider(es)?\b/g, ' leader '], [/\bcampeon(a)?\b/g, ' champion '],
    [/\bruta\b/g, ' route '], [/\bciudad\b/g, ' city '], [/\bpueblo\b/g, ' town '], [/\bcueva\b/g, ' cave '],
    [/\bbosque\b/g, ' forest '], [/\bisla\b/g, ' island '], [/\btorre\b/g, ' tower '], [/\bpuente\b/g, ' bridge '],
    [/\bpuerto\b/g, ' port '], [/\bmonte\b/g, ' mount '], [/\bliga\b/g, ' league '],
    [/\bobjetos?\b/g, ' item '], [/\bmovimientos?\b|\bataques?\b/g, ' move '], [/\bhabilidad(es)?\b/g, ' ability '],
    [/\bevolucion(a|ar|es)?\b|\bevoluciona\b|\bevoluciones\b/g, ' evolution evolve '],
    [/\bentrenador(es)?\b/g, ' trainer '], [/\bequipos?\b/g, ' team '], [/\blegendarios?\b/g, ' legendary '],
    [/\beventos?\b/g, ' event '], [/\bintercambios?\b/g, ' trade '], [/\bdificultad\b/g, ' difficulty '],
    [/\bpiedras?\b/g, ' stone '], [/\bhuevos?\b/g, ' egg '], [/\bexperiencia\b|\brepartir? exp\b/g, ' exp share '],
  ];
  const STOP = new Set(('de del la el los las un una unos unas y o en a al que como cual cuales donde cuando quien quienes por para con sin es son esta estan hay se me mi te tu le lo su sus mas muy ya pero si no puedo puede consigo conseguir saber dime quiero necesito sobre info informacion pokemon boundless black negro 2 the of a an in on to is are how what where which who do does can i my at for and or with from it').split(' '));

  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9#%.\- ]+/g, ' ');
  const translate = q => { let s = ' ' + norm(q) + ' '; for (const [r, w] of ES) s = s.replace(r, w); return s; };
  const toks = s => norm(s).split(/[\s\-.]+/).filter(w => w && !STOP.has(w));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  let KB = null, loading = null;
  const load = () => loading || (loading = fetch('wiki-kb.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(build));

  function build(data) {
    const docs = data.docs;
    const df = new Map(); let total = 0;
    for (const d of docs) {
      d.nt = norm(d.n || d.t); d.tt = toks(d.n || d.t);
      const words = toks((d.n || d.t) + ' ' + (d.n || d.t) + ' ' + d.x);
      d.len = words.length; total += d.len;
      const tf = new Map(); for (const w of words) tf.set(w, (tf.get(w) || 0) + 1);
      d.tf = tf; for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
      d.lx = d.x.toLowerCase();
    }
    // nombres de Pokémon (página principal de cada especie), lugares y entrenadores
    const mons = new Map(), places = new Map(), trainers = new Map();
    for (const d of docs) {
      const parts = d.u.split('/').filter(Boolean);
      if (d.k === 'pokemon' && parts.length === 2) mons.set(norm(d.n || parts[1].replace(/-/g, ' ')).trim(), d);
      if (d.k === 'locations' && parts.length === 2) places.set(norm(d.n || d.t).trim(), d);
      if (d.k === 'battles' && parts.length === 2) {
        const m = (d.n || d.t).match(/^(.+?) at /); if (m) { const k = norm(m[1]).trim(); if (!trainers.has(k)) trainers.set(k, []); trainers.get(k).push(d); }
      }
    }
    KB = {docs, df, N: docs.length, avg: total / docs.length, mons, places, trainers};
    return KB;
  }

  function bm25(qt, pool) {
    const {df, N, avg} = KB, k1 = 1.2, b = 0.6, res = [];
    for (const d of pool || KB.docs) {
      let s = 0;
      for (const w of qt) {
        const f = d.tf.get(w); if (!f) continue;
        const idf = Math.log(1 + (N - df.get(w) + .5) / (df.get(w) + .5));
        s += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / avg));
        if (d.tt.includes(w)) s += idf * 1.5;
      }
      if (s > 0 && d.tt.length && d.tt.every(w => qt.includes(w))) s += 6;
      if (s > 0) res.push([s, d]);
    }
    return res.sort((a, b) => b[0] - a[0]);
  }

  // busca el nombre más largo de un diccionario que aparezca en la pregunta (con tolerancia a 1 error en nombres largos)
  function findName(q, map, fuzzy) {
    const s = ' ' + q.replace(/\s+/g, ' ') + ' ';
    let best = null;
    for (const [name, v] of map) if (name.length > 2 && s.includes(' ' + name + ' ') && (!best || name.length > best[0].length)) best = [name, v];
    if (best || !fuzzy) return best;
    const words = s.trim().split(' ');
    for (const w of words) {
      if (w.length < 6) continue;
      for (const [name, v] of map) if (!name.includes(' ') && Math.abs(name.length - w.length) <= 1 && lev(name, w) <= 1) return [name, v];
    }
    return null;
  }
  function lev(a, b) {
    const m = Array.from({length: a.length + 1}, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i-1][j] + 1, m[i][j-1] + 1, m[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return m[a.length][b.length];
  }

  const line = (x, label) => { const m = x.match(new RegExp('^' + label + '[^\\n]*', 'm')); return m ? m[0] : ''; };
  const section = (x, from, to) => { const i = x.indexOf(from); if (i < 0) return ''; const j = to ? x.indexOf(to, i + from.length) : -1; return x.slice(i, j < 0 ? i + 900 : j).trim(); };

  // lugares donde aparece un Pokémon en estado salvaje (tablas de encuentros)
  function whereWild(name) {
    const out = [];
    const re = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\| (Lv[^|]*)\\| ?([\\d.]+%)', 'im');
    for (const d of KB.places.values()) {
      const lines = d.x.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(re); if (!m) continue;
        let method = '';
        for (let j = i - 1; j >= 0; j--) if (!lines[j].includes('|') && !/^Same as/.test(lines[j])) { method = lines[j]; break; }
        out.push({place: d.n || d.t, u: d.u, lv: m[1].trim(), rate: m[2], method});
      }
    }
    const seen = new Set();
    return out.filter(o => { const k = o.place + o.method; if (seen.has(k)) return false; seen.add(k); return true; });
  }

  function answer(raw) {
    const q = translate(raw), qt = toks(q);
    const has = re => re.test(q);
    const W = {where: /\b(where|find|encounter|catch|captur\w*|atrap\w*|encuentr\w*|consig\w*|sale|salen|aparece\w*|ubicacion\w*|localiz\w*|obtener|obtengo)\b/,
               evo: /\bevol/, stats: /\b(stats?|estadisticas?|base|velocidad|speed|ataque|defensa)\b/, abil: /\bability\b/,
               moves: /\b(move|learnset|aprende\w*|nivel(es)?)\b/, team: /\b(team|leader|gym|trainer|combate|pelea|vencer|ganar|batalla)\b/};

    if (/^\s*(hola|buenas|hey|hi|hello)\b/.test(norm(raw)) && qt.length <= 2)
      return {html: '¡Hola! Pregúntame lo que quieras de <b>Pokémon Negro Boundless 2</b>: dónde capturar un Pokémon, el equipo de un líder, los niveles máximos, cómo evoluciona algo, dónde hay megapiedras…'};

    // 1) Pokémon
    const mon = findName(q, KB.mons, true);
    const place = findName(q, KB.places);
    const trainer = findName(q, KB.trainers);
    if (mon && !(place && place[0].length > mon[0].length) && !(trainer && has(W.team) && !has(W.where))) {
      const d = mon[1], x = d.x, name = d.n || d.t;
      const parts = [];
      const types = (x.split('\n').find(l => l.split(' ').every(w => TYPES.includes(w.toLowerCase()))) || '');
      const typesEs = types.split(' ').filter(Boolean).map(t => TYPE_ES[t.toLowerCase()] || t).join(' / ');
      if (has(W.where)) {
        const w = line(x, 'Where to find it');
        const wild = whereWild(name);
        parts.push(`<b>Dónde conseguir a ${esc(name)}</b>`);
        if (w) parts.push(esc(w.replace(/^Where to find it:?\s*/, 'Según su ficha: ')));
        if (wild.length) parts.push('<ul>' + wild.slice(0, 12).map(o => `<li><a href="${WIKI + o.u}" target="_blank" rel="noopener">${esc(o.place)}</a> — ${esc(o.method || 'salvaje')}: ${esc(o.lv)} (${o.rate})</li>`).join('') + '</ul>' + (wild.length > 12 ? `<p>…y ${wild.length - 12} sitios más.</p>` : ''));
        if (!w && !wild.length) parts.push('No aparece en ninguna tabla de encuentros salvajes: puede que se obtenga por evolución, evento, intercambio o regalo. Mira su ficha.');
      } else if (has(W.evo)) {
        const s = section(x, 'Evolution family', 'Forms');
        parts.push(`<b>Evolución de ${esc(name)}</b>`, s ? pre(s.replace(/^Evolution family\n?/, '')) : 'No tiene familia evolutiva en la wiki.');
      } else if (has(W.abil)) {
        parts.push(`<b>Habilidades de ${esc(name)}</b>`, pre(section(x, 'Abilities', 'Evolution family').replace(/^Abilities\n?/, '')));
      } else if (has(W.moves)) {
        const lv = line(x, 'Level-up moves');
        parts.push(`<b>Movimientos por nivel de ${esc(name)}</b>`, lv ? esc(lv.replace('Level-up moves: ', '')) : 'No encuentro su lista de movimientos.');
      } else {
        const st = section(x, 'Base stats', 'Height').replace(/^Base stats\n?(Game v[\d.]+\n)?/, '');
        const ab = section(x, 'Abilities', 'Evolution family').replace(/^Abilities\n?/, '').split('\n').filter(l => /^(Ability \d|Hidden ability)/.test(l)).join(' · ');
        const w = line(x, 'Where to find it');
        parts.push(`<b>${esc(name)}</b>${typesEs ? ' · ' + esc(typesEs) : ''}`);
        if (st) parts.push('<b>Estadísticas base:</b> ' + esc(st.split('\n').join(' · ')));
        if (ab) parts.push('<b>Habilidades:</b> ' + esc(ab));
        if (w) parts.push('<b>Dónde:</b> ' + esc(w.replace(/^Where to find it:?\s*/, '')));
        parts.push('<span class="cb-tip">Puedes preguntarme también cómo evoluciona, qué movimientos aprende o dónde capturarlo.</span>');
      }
      return {html: parts.join('<br>'), links: [d]};
    }

    // 2) Equipo de un entrenador / líder
    if (trainer) {
      const prio = d => /Gym\b/.test(d.n || d.t) ? 0 : /Pokemon League(?! rematch)/.test(d.n || d.t) ? 1 : /World Tournament|Battle Subway|rematch/.test(d.n || d.t) ? 3 : 2;
      const list = trainer[1].slice().sort((a, b) => prio(a) - prio(b));
      const extra = qt.filter(w => !trainer[0].split(' ').includes(w) && !['team', 'leader', 'gym', 'trainer', 'combate', 'equipo'].includes(w));
      const scored = extra.length ? bm25(extra, list) : [];
      const d = (scored[0] && scored[0][1]) || list[0];
      const more = list.filter(x => x !== d).slice(0, 6);
      return {html: `<b>${esc(d.n || d.t)}</b><br>` + pre(d.x.replace(/^Trainer Battle[^\n]*\n/, '')) + (more.length ? '<br><span class="cb-tip">Otros combates con este entrenador abajo; pregunta con el lugar para verlos (p. ej. «equipo de ' + esc(trainer[0]) + ' en …»).</span>' : ''), links: [d, ...more]};
    }

    // 3) Lugar: encuentros
    if (place && (has(W.where) || /\b(que|what|pokemon|hay|salvajes?|wild|encounters?)\b/.test(q) || qt.length <= 3)) {
      const d = place[1];
      return {html: `<b>${esc(d.n || d.t)}</b><br>` + pre(cut(d.x.replace(/^Location\n[^\n]*\n/, ''), 1600)), links: [d]};
    }

    // 4) Búsqueda general
    const r = bm25(qt);
    if (!r.length) return {html: 'No he encontrado nada sobre eso en la wiki. Prueba con el nombre de un Pokémon, un lugar, un líder o un objeto (en inglés suelen ir mejor: «Lucarionite», «Route 19»…).'};
    const d = r[0][1];
    return {html: `<b>${esc(d.n || d.t)}</b><br>` + pre(bestPassage(d, qt)), links: r.slice(0, 4).map(x => x[1])};
  }

  /* ---------- IA (vía el Worker) ---------- */
  // páginas de la wiki que se mandan a la IA con cada pregunta (las mismas búsquedas de arriba, juntas)
  function retrieve(raw, prev) {
    const out = [], seen = new Set();
    const add = (d, x) => { const k = d.u + (x ? '#w' : ''); if (seen.has(k)) return; seen.add(k); out.push({t: d.n || d.t, u: d.u, x: x || d.x}); };
    const gather = (text, deep) => {
      const q = translate(text), qt = toks(q);
      const mon = findName(q, KB.mons, true), place = findName(q, KB.places), trainer = findName(q, KB.trainers);
      if (mon) {
        const d = mon[1], name = d.n || d.t; add(d);
        const wild = whereWild(name);
        if (wild.length) add({n: 'Wild encounters of ' + name, u: d.u}, 'Wild encounters of ' + name + ' (from location pages):\n' + wild.slice(0, 40).map(o => `${o.place} (${o.u}) — ${o.method || 'wild'}: ${o.lv} (${o.rate})`).join('\n'));
        // evoluciones mencionadas en su ficha
        if (deep) { let n = 0;
          for (const l of d.x.split('\n')) { const m = l.match(/^National #\d+ (.+)$/); if (!m || n >= 4) continue;
            const w = norm(m[1]).trim().split(' ');
            for (let k = Math.min(3, w.length); k > 0; k--) { const e = KB.mons.get(w.slice(0, k).join(' ')); if (e) { if (e !== d && !seen.has(e.u)) { add(e); n++; } break; } } } }
      }
      if (trainer) {
        const prio = d => /Gym\b/.test(d.n || d.t) ? 0 : /Pokemon League(?! rematch)/.test(d.n || d.t) ? 1 : /World Tournament|Battle Subway|rematch/.test(d.n || d.t) ? 3 : 2;
        trainer[1].slice().sort((a, b) => prio(a) - prio(b)).slice(0, deep ? 4 : 2).forEach(d => add(d));
      }
      if (place) add(place[1]);
      bm25(qt).slice(0, deep ? 8 : 3).forEach(r => add(r[1]));
    };
    gather(raw, true);
    if (prev) gather(prev, false);
    // recorta para no pasar de ~38.000 caracteres
    let left = 38000; const ctx = [];
    for (const d of out) { if (left < 400) break; let x = d.x; if (x.length > Math.min(12000, left)) x = x.slice(0, Math.min(12000, left)) + '\n[…]'; left -= x.length; ctx.push({...d, x}); }
    return ctx;
  }

  /* ---------- ayuda para montar equipos: caja, medallas y teambuilder del jugador ---------- */
  const GYMS = [['Cheren', 'aspertia'], ['Roxie', 'virbank'], ['Burgh', 'castelia'], ['Elesa', 'nimbasa'], ['Clay', 'driftveil'], ['Skyla', 'mistralton'], ['Drayden', 'opelucid'], ['Marlon', 'humilau']];
  const GYM_ES = ['cheren|engobe|primero?', 'roxie|hiedra|hormigon|segundo', 'burgh|camus|porcelana|tercero?', 'elesa|camila|mayolica|cuarto', 'clay|yakon|fayenza|quinto', 'skyla|gerania|loza|sexto', 'drayden|lirio|caolin|septimo', 'marlon|ciprian|marga|octavo'];
  const GYM_NAME = ['Cheren, Ciudad Engobe', 'Hiedra, Ciudad Hormigón', 'Camus, Ciudad Porcelana', 'Camila, Ciudad Mayólica', 'Yakón, Ciudad Fayenza', 'Gerania, Ciudad Loza', 'Lirio, Ciudad Caolín', 'Ciprián, Ciudad Marga'];
  let teamTurn = false;
  // ¿hay que mandar la caja? Sí si habla de equipos, gimnasios, líderes o su caja, salvo que solo pida los datos de un entrenador («equipo de Cheren»)
  function wantsTeam(raw) {
    const q = norm(raw).trim(), mine = /\b(mi|mis|me|yo|tengo|nuestr[oa]s?|haz\w*|hac\w+|mont\w*|arm\w*|cre[ao]\w*|dame|ayud\w*|recom\w*|consej\w*|contra|para|venc\w*|gan\w*|derrot\w*|llev\w*|us[ao]\w*|prepar\w*)\b/.test(q);
    if (!mine && /\b(equipos?|team|pokemon) (de|del|que (tiene|lleva|usa))\b/.test(q)) return false;
    if (/\b(equipos?|equipazo|team|teambuilder|cajas?|gimnasios?|gyms?|medallas?|lider(es)?)\b/.test(q)) return true;
    if (/\bmis? (poke\w*|bichos?)\b/.test(q) || (/\bpoke\w*\b/.test(q) && /\b(tengo|llevo|llevar|uso|usar|contra)\b/.test(q))) return true;
    if (GYM_ES.some((r, i) => i && new RegExp('\\b(' + r.replace(/\|[^|]+$/, '') + ')\\b').test(q)) && mine) return true;
    // siguiendo con el equipo: «el segundo», «hazlo», «cambia a Snorlax»…
    return teamTurn && !/\b(donde|evoluciona\w*|hola|gracias)\b/.test(q) && (/^(si|vale|ok|venga|dale|adelante|hazlo|hazmelo|(y )?(el|la|al|para el|contra el) (primer|segund|tercer|cuart|quint|sext|septim|octav|siguiente|proxim|otr)\w*)\b/.test(q) || /\b(cambi\w*|quit\w*|pon\w*|met\w*|sustitu\w*|otr[oa]s?|mejor\w*|en vez|murio|muert[oa]s?|cayo|y (si|contra|para))\b/.test(q));
  }
  // líderes de los que habla la pregunta; si no dice cuál, el siguiente según las medallas
  function gymsFor(raw, prev) {
    const q = norm(raw), find = s => GYM_ES.map((r, i) => new RegExp('\\b(' + r + ')\\b').test(s) || new RegExp('\\b' + GYMS[i][1] + '\\b').test(s) || new RegExp('\\b(gimnasio|gym|lider|medalla) (n |numero )?' + (i + 1) + '\\b|\\b' + (i + 1) + '(o|er|do|to)? ?(gimnasio|gym|lider|medalla)\\b').test(s) ? i : -1).filter(i => i >= 0);
    const have = window.LOCKE ? LOCKE.badges : [], left = GYMS.map((g, i) => i).filter(i => !have.includes(i + 1));
    let l = find(q);
    if (!l.length && /\b(gimnasios|gyms|lideres|todos|que (me )?(quedan|faltan))\b/.test(q)) l = left;
    if (!l.length && prev && !/\b(siguiente|proximo)\b/.test(q)) l = find(norm(prev));
    if (!l.length && left.length) l = [have.length ? (Math.max(...have) < 8 ? Math.max(...have) : left[0]) : 0];
    return l.map(i => ({i, name: GYMS[i][0], d: KB.docs.find(d => d.u === '/battles/leader-' + GYMS[i][0].toLowerCase() + '-' + GYMS[i][1] + '-gym/')})).filter(g => g.d);
  }
  const TEAM_TAG = /\[\[\s*EQUIPO\s*:\s*([^|\]]*)\|([^\]]*)\]\]/i;
  const noTag = s => s.replace(/\[\[[\s\S]*$/, '').trimEnd();
  function teamCard(out, div) {
    const m = out.match(TEAM_TAG); if (!m || !window.BB2Team) return;
    const list = BB2Team.pick((m[2].match(/\d+/g) || []).map(Number)); if (!list.length) return;
    const name = m[1].trim() || 'Equipo de Òscarin', box = document.createElement('div'); box.className = 'cb-team';
    box.innerHTML = '<b>' + esc(name) + '</b><div class="cb-tm">' + list.map(p => '<span>' + p.html + esc(p.name) + '<small>Nv. ' + esc(p.level || '—') + '</small></span>').join('') + '</div><button type="button" class="primary small">Guardar en el Teambuilder</button><div class="cb-tip" role="status"></div>';
    const b = box.querySelector('button'), tip = box.querySelector('.cb-tip');
    b.addEventListener('click', async () => {
      if (b.dataset.ok) { open(false); BB2Team.open(); return; }
      b.disabled = true; tip.textContent = 'Guardando…';
      const err = await BB2Team.create(name, list.map(p => p.id)); b.disabled = false;
      if (err) { tip.textContent = err; return; }
      b.dataset.ok = '1'; b.textContent = 'Ver en el Teambuilder'; tip.textContent = '¡Guardado, senpai! :3';
    });
    div.appendChild(box);
  }

  // Markdown sencillo y seguro (negrita, cursiva, listas, enlaces http)
  function md(t) {
    const inline = s => esc(s)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, a, u) => `<a href="${u.replace(/"/g, '')}" target="_blank" rel="noopener">${a}</a>`)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,:;!?]|$)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    let html = '', list = null;
    for (const l of t.split('\n')) {
      const m = l.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/);
      if (m) { const k = m[1] ? 'ol' : 'ul'; if (list !== k) { if (list) html += `</${list}>`; html += `<${k}>`; list = k; } html += `<li>${inline(m[2])}</li>`; continue; }
      if (list) { html += `</${list}>`; list = null; }
      const h = l.match(/^#{1,6}\s+(.*)/);
      html += h ? `<b>${inline(h[1])}</b><br>` : l.trim() ? inline(l) + '<br>' : '<br>';
    }
    if (list) html += `</${list}>`;
    return html.replace(/(<br>){3,}/g, '<br><br>').replace(/^(<br>)+|(<br>)+$/g, '');
  }

  const AI = () => (window.BB2_AI_URL || '').trim();
  const history = []; let lastQ = '';
  async function askAI(text, div, again) {
    let ctx, box;
    const team = window.BB2Team && window.LOCKE?.me && wantsTeam(text);
    if (team) {
      const leads = gymsFor(text, teamTurn ? lastQ : ''), caps = KB.docs.find(d => d.u === '/guides/level-caps/');
      const first = [...leads.map(g => g.d), caps].filter(Boolean).map(d => ({t: d.n || d.t, u: d.u, x: d.x})), urls = new Set(first.map(d => d.u));
      ctx = [...first, ...retrieve(text, '').filter(d => !urls.has(d.u) && !(leads.length && /\bGym\b/.test(d.t))).slice(0, 3).map(d => ({...d, x: d.x.slice(0, 4000)}))];
      box = await BB2Team.forAI(leads.map(g => ({name: g.name, x: g.d.x}))).catch(() => null);
      if (box && leads.length) box = 'Líder o líderes de esta consulta: ' + leads.map(g => g.name + ' (en español ' + GYM_NAME[g.i] + '; gimnasio ' + (g.i + 1) + ')').join(', ') + '\n' + box;
    } else ctx = retrieve(text, lastQ);
    const res = await fetch(AI(), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({q: text, history: history.slice(-8), ctx, ...(box ? {box} : {})})});
    if (!res.ok || !res.body) throw new Error((await res.text().catch(() => '')) || 'HTTP ' + res.status);
    const reader = res.body.getReader(), dec = new TextDecoder(); let out = '', first = true;
    for (;;) {
      const {done, value} = await reader.read(); if (done) break;
      out += dec.decode(value, {stream: true});
      if (first && out.trim()) { first = false; div.classList.remove('cb-wait'); }
      if (!first) { div.innerHTML = md(noTag(out)); log.scrollTop = Math.max(log.scrollTop, div.offsetTop - log.offsetTop - 8 - (div.offsetHeight > log.clientHeight ? 0 : log.clientHeight - div.offsetHeight)); }
    }
    out = out.trim(); if (!out) throw new Error('vacío');
    // aviso del Worker (IA saturada…): se reintenta una vez y no entra en la conversación
    if (out.startsWith('⚠️')) {
      if (again || !/no está disponible|saturad/.test(out)) { div.innerHTML = md(out); return; }
      div.textContent = 'Pensando'; div.classList.add('cb-wait'); await new Promise(r => setTimeout(r, 2500)); return askAI(text, div, true);
    }
    div.innerHTML = md(noTag(out)); if (box) teamCard(out, div); teamTurn = !!box;
    const links = ctx.filter(d => !/^Wild encounters/.test(d.t)).slice(0, 4);
    if (links.length) div.insertAdjacentHTML('beforeend', '<div class="cb-links">' + links.map(d => `<a href="${WIKI + d.u}" target="_blank" rel="noopener">${esc(d.t)} ↗</a>`).join('') + '</div>');
    history.push({role: 'user', content: text}, {role: 'assistant', content: out.slice(0, 4000)}); lastQ = text;
  }

  function bestPassage(d, qt) {
    const lines = d.x.split('\n'); if (d.x.length < 1200) return d.x;
    let best = 0, bi = 0;
    for (let i = 0; i < lines.length; i++) {
      let s = 0; for (let j = i; j < Math.min(lines.length, i + 8); j++) { const l = norm(lines[j]); for (const w of qt) if (l.includes(w)) s++; }
      if (s > best) { best = s; bi = i; }
    }
    const start = Math.max(0, bi - 2);
    return (start ? '…\n' : '') + cut(lines.slice(start, start + 22).join('\n'), 1400);
  }
  const cut = (s, n) => s.length > n ? s.slice(0, n).replace(/\n[^\n]*$/, '') + '\n…' : s;
  const pre = s => '<div class="cb-pre">' + esc(s.trim()) + '</div>';

  /* ---------- interfaz ---------- */
  const css = `
#cbBtn{position:fixed;right:18px;bottom:18px;z-index:30;display:flex;align-items:center;gap:8px;background:var(--red);color:#fff;border-radius:999px;padding:0 18px 0 12px;min-height:52px;box-shadow:0 6px 20px #0008;font-size:16px}
.cb-av{flex:none;width:56px;height:56px;margin:-6px -4px -6px -6px}
#cbPanel{position:fixed;right:18px;bottom:82px;z-index:31;width:min(420px,calc(100vw - 24px));height:min(620px,calc(100vh - 110px));background:var(--band);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 40px #000a;display:flex;flex-direction:column;overflow:hidden}
#cbPanel header{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;border-bottom:1px solid var(--line);background:var(--card)}
#cbPanel header h2{font-size:20px;margin-right:auto}
#cbPanel header button{min-height:40px;padding:0 12px}
#cbLog{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.cb-m{max-width:92%;padding:10px 12px;border-radius:12px;line-height:1.45;font-size:15px;overflow-wrap:anywhere}
.cb-m.bot{background:var(--card);align-self:flex-start}
.cb-m.me{background:#22305a;align-self:flex-end}
.cb-m ul{margin:6px 0;padding-left:18px}
.cb-pre{white-space:pre-line;font-size:14px;margin-top:6px;color:var(--ink)}
.cb-tip{color:var(--soft);font-size:13px}
.cb-m code{background:#0e1630;padding:0 4px;border-radius:4px}
.cb-m ol{margin:6px 0;padding-left:20px}
.cb-wait{color:var(--soft);font-style:italic}
.cb-wait::after{content:'';animation:cbdots 1.2s steps(4) infinite}@keyframes cbdots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
.cb-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.cb-links a{font-size:13px;background:#0e1630;border-radius:999px;padding:4px 10px;text-decoration:none}
.cb-team{margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:10px;background:#0e1630}
.cb-tm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}
.cb-tm span{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:13px}.cb-tm small{color:var(--soft)}
.cb-sug{display:flex;flex-wrap:wrap;gap:6px}
.cb-sug button{min-height:34px;font-size:13px;padding:0 10px;background:#0e1630;border:1px solid var(--line);font-weight:500}
#cbForm{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}
#cbForm input{flex:1}
@media(max-width:600px){#cbBtn span{display:none}#cbBtn{padding:0 14px}#cbPanel{right:8px;left:8px;width:auto;bottom:78px;height:calc(100vh - 100px)}}`;
  document.head.insertAdjacentHTML('beforeend', '<style>' + css + '</style>');
  document.body.insertAdjacentHTML('beforeend', `
<button id="cbBtn" type="button" aria-expanded="false" aria-controls="cbPanel" aria-label="Pregunta a Òscarin Chispin" class="hidden"><img class="cb-av" src="raichu-alola.png" width="56" height="56" alt=""><span>Pregunta a Òscarin Chispin</span></button>
<section id="cbPanel" class="hidden" role="dialog" aria-labelledby="cbTitle">
  <header><img class="cb-av" src="raichu-alola.png" width="56" height="56" alt=""><h2 id="cbTitle">Òscarin Chispin</h2><button type="button" id="cbClose" aria-label="Cerrar">✕</button></header>
  <div id="cbLog" aria-live="polite"></div>
  <form id="cbForm" autocomplete="off"><input id="cbIn" maxlength="600" placeholder="Pregunta sobre Boundless 2…" aria-label="Tu pregunta"><button class="primary" type="submit">Enviar</button></form>
</section>`);
  const $ = id => document.getElementById(id);
  const log = $('cbLog');
  function say(html, who, links) {
    const div = document.createElement('div'); div.className = 'cb-m ' + who; div.innerHTML = html;
    if (links && links.length) div.insertAdjacentHTML('beforeend', '<div class="cb-links">' + links.map(d => `<a href="${WIKI + d.u}" target="_blank" rel="noopener">${esc(d.n || d.t)} ↗</a>`).join('') + '</div>');
    log.appendChild(div); log.scrollTop = who === 'bot' ? div.offsetTop - log.offsetTop - 8 : log.scrollHeight; return div;
  }
  const SUG = ['Hazme un equipo para el próximo gimnasio', '¿Dónde capturo a Riolu?', 'Niveles máximos', 'Equipo de Cheren', '¿Cómo evoluciona Eevee?', '¿Qué hay en la ruta 19?', 'Megapiedras'];
  let started = false;
  function open(v) {
    $('cbPanel').classList.toggle('hidden', !v); $('cbBtn').setAttribute('aria-expanded', v);
    if (!v) return $('cbBtn').focus();
    $('cbIn').focus();
    if (started) return; started = true;
    say(AI() ? '¡Konnichiwa, senpai! :3 Soy <b>Òscarin Chispin</b>, tu guía kawaii de <b>Boundless 2</b> con <b>inteligencia artificial</b> uwu. Pregúntame lo que quieras del romhack… ¡p-pero no es que me haga ilusión ayudarte ni nada, hmpf! Respondo con la información de <a href="' + WIKI + '" target="_blank" rel="noopener">boundlessblack2wiki.com</a> y me acuerdo de lo que hablamos.'
      : '¡Konnichiwa, senpai! :3 Soy <b>Òscarin Chispin</b>, tu guía kawaii de <b>Boundless 2</b> uwu. Respondo con la información de <a href="' + WIKI + '" target="_blank" rel="noopener">boundlessblack2wiki.com</a> (los datos están en inglés).', 'bot');
    const s = document.createElement('div'); s.className = 'cb-sug';
    s.innerHTML = SUG.map(t => `<button type="button">${esc(t)}</button>`).join('');
    s.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
    log.appendChild(s);
    load().catch(() => say('No he podido cargar los datos de la wiki. Recarga la página.', 'bot'));
  }
  async function ask(text) {
    text = text.trim(); if (!text) return;
    say(esc(text), 'me');
    const wait = say(AI() ? 'Pensando' : 'Buscando…', 'bot'); if (AI()) wait.classList.add('cb-wait');
    try { await load(); } catch (e) { wait.classList.remove('cb-wait'); wait.textContent = 'No he podido cargar los datos de la wiki. Recarga la página.'; return; }
    if (AI()) {
      try { await askAI(text, wait); return; }
      catch (e) { wait.classList.remove('cb-wait'); wait.innerHTML = '<span class="cb-tip">La IA no responde ahora' + (e && e.message && e.message.length < 120 && !/fetch|HTTP|vacío/i.test(e.message) ? ' (' + esc(e.message.trim()) + ')' : '') + '. Te contesto con la búsqueda básica:</span>'; }
      const a = answer(text); say(a.html, 'bot', a.links); return;
    }
    const a = answer(text); wait.remove(); say(a.html, 'bot', a.links);
  }
  $('cbBtn').addEventListener('click', () => open($('cbPanel').classList.contains('hidden')));
  $('cbClose').addEventListener('click', () => open(false));
  $('cbPanel').addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  $('cbForm').addEventListener('submit', e => { e.preventDefault(); const v = $('cbIn').value; $('cbIn').value = ''; ask(v); });

  // el botón solo se muestra con la sesión iniciada (cuando se oculta la pantalla de entrada)
  const login = $('login');
  const sync = () => { const out = !login || login.classList.contains('hidden'); $('cbBtn').classList.toggle('hidden', !out); if (!out) $('cbPanel').classList.add('hidden'); };
  if (login) new MutationObserver(sync).observe(login, {attributes: true, attributeFilter: ['class']});
  sync();

  window.BB2Bot = {answer: q => load().then(() => answer(q)), retrieve: (q, p) => load().then(() => retrieve(q, p)), md};
})();
