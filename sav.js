/* Lector de partidas (.sav) de Pokémon Negro 2 / Boundless Black 2.
   Lee el equipo y las 24 cajas del PC. Usa la numeración interna del romhack (mondata.json → i). Solo lee; quien escribe es sav-core.js. */
(function (root) {
  const ORDER = ['ABCD','ABDC','ACBD','ACDB','ADBC','ADCB','BACD','BADC','BCAD','BCDA','BDAC','BDCA','CABD','CADB','CBAD','CBDA','CDAB','CDBA','DABC','DACB','DBAC','DBCA','DCAB','DCBA'];
  const PARTY = 0x18E00, BOXES = 0x400, BOX_SIZE = 0x1000, NBOX = 24;
  const NAT_EN = ['Hardy','Lonely','Brave','Adamant','Naughty','Bold','Docile','Relaxed','Impish','Lax','Timid','Hasty','Serious','Jolly','Naive','Modest','Mild','Quiet','Bashful','Rash','Calm','Gentle','Sassy','Careful','Quirky'];

  function crypt(src, seed) {
    const out = new Uint8Array(src.length);
    for (let i = 0; i < src.length; i += 2) {
      seed = (Math.imul(seed, 0x41C64E6D) + 0x6073) >>> 0;
      const w = (src[i] | (src[i + 1] << 8)) ^ (seed >>> 16);
      out[i] = w & 0xff; out[i + 1] = w >>> 8;
    }
    return out;
  }
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

  // descifra los 136 bytes de un Pokémon; null si está vacío o corrupto
  function decode(raw) {
    const pid = u32(raw, 0), chk = u16(raw, 6);
    const body = crypt(raw.subarray(8, 0x88), chk);
    let sum = 0; for (let i = 0; i < 128; i += 2) sum = (sum + u16(body, i)) & 0xffff;
    if (sum !== chk) return null;
    const o = ORDER[((pid >>> 13) & 31) % 24], pl = new Uint8Array(136);
    pl.set(raw.subarray(0, 8));
    for (let k = 0; k < 4; k++) { const i = o.indexOf('ABCD'[k]); pl.set(body.subarray(i * 32, i * 32 + 32), 8 + k * 32); }
    return pl;
  }

  // experiencia necesaria para cada nivel según el ritmo de crecimiento
  function expAt(g, n) {
    const n3 = n * n * n;
    switch (g) {
      case 1: return n <= 50 ? Math.floor(n3 * (100 - n) / 50) : n <= 68 ? Math.floor(n3 * (150 - n) / 100) : n <= 98 ? Math.floor(n3 * Math.floor((1911 - 10 * n) / 3) / 500) : Math.floor(n3 * (160 - n) / 100);
      case 2: return n <= 15 ? Math.floor(n3 * (Math.floor((n + 1) / 3) + 24) / 50) : n <= 36 ? Math.floor(n3 * (n + 14) / 50) : Math.floor(n3 * (Math.floor(n / 2) + 32) / 50);
      case 3: return n === 1 ? 0 : Math.floor(6 * n3 / 5 - 15 * n * n + 100 * n - 140);
      case 4: return Math.floor(4 * n3 / 5);
      case 5: return Math.floor(5 * n3 / 4);
      default: return n3;
    }
  }
  function levelFor(g, exp) { let L = 1; while (L < 100 && exp >= expAt(g, L + 1)) L++; return L; }

  const text = (b, o, max) => { let s = ''; for (let k = 0; k < max; k++) { const c = u16(b, o + 2 * k); if (c === 0xffff || c === 0) break; s += String.fromCharCode(c); } return s.trim(); };

  // nombre en formato Showdown: «Alolan Rattata» → «Rattata-Alola»
  function sdName(formName, base) {
    const m = (formName || '').match(/^(Alolan|Galarian|Hisuian|Paldean) (.+)$/);
    if (m) return m[2] + '-' + {Alolan: 'Alola', Galarian: 'Galar', Hisuian: 'Hisui', Paldean: 'Paldea'}[m[1]];
    return formName || base;
  }

  function mon(pl, MD, partyLevel) {
    const intSp = u16(pl, 0x08); if (!intSp) return null;
    const form = pl[0x40] >> 3, key = MD.i[intSp + '-' + form] || MD.i[intSp + '-0'];
    const row = key && MD.f[key]; const num = row ? row[0] : 0;
    const ivw = u32(pl, 0x38), egg = !!((ivw >>> 30) & 1);
    const iv6 = [0, 5, 10, 15, 20, 25].map(s => (ivw >>> s) & 31);       // PS, Atk, Def, Vel, AtE, DfE
    const ev6 = [0, 1, 2, 3, 4, 5].map(k => pl[0x18 + k]);
    const toStd = a => [a[0], a[1], a[2], a[4], a[5], a[3]];              // → PS, Atk, Def, AtE, DfE, Vel
    const pid = u32(pl, 0), tid = u16(pl, 0x0C), sid = u16(pl, 0x0E);
    const shiny = ((tid ^ sid ^ (pid >>> 16) ^ (pid & 0xffff)) & 0xffff) < 8;
    const g = (pl[0x40] >> 1) & 3, gender = g & 2 ? '' : g & 1 ? 'F' : 'M';
    const exp = u32(pl, 0x10), growth = num ? +MD.g[num - 1] : 0;
    const level = partyLevel || levelFor(growth, exp);
    const nature = pl[0x41] < 25 ? pl[0x41] : pid % 25;
    const moves = [0x28, 0x2A, 0x2C, 0x2E].map(o => u16(pl, o)).filter(Boolean).map(id => MD.mv[id] || ('Movimiento #' + id));
    const itemId = u16(pl, 0x0A), item = itemId ? (MD.it[itemId] || ('Objeto #' + itemId)) : '';
    const abId = pl[0x15], ability = MD.ab[abId] || (abId ? 'Habilidad #' + abId : '');
    const nickRaw = text(pl, 0x48, 11), nicked = !!((ivw >>> 31) & 1);
    const base = num ? MD.en[num - 1] : 'Pokémon #' + intSp;
    const formName = row ? row[4] : base;
    const evs = toStd(ev6), ivs = toStd(iv6);
    const nick = nicked && nickRaw && nickRaw !== base ? nickRaw : '';
    const STAT = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
    const evTxt = evs.map((v, k) => v ? v + ' ' + STAT[k] : '').filter(Boolean).join(' / ');
    const ivTxt = ivs.map((v, k) => v < 31 ? v + ' ' + STAT[k] : '').filter(Boolean).join(' / ');
    const spec = sdName(formName, base);
    const sdText = [
      (nick ? `${nick} (${spec})` : spec) + (gender ? ` (${gender})` : '') + (item ? ` @ ${item}` : ''),
      ability && `Ability: ${ability}`, `Level: ${level}`, shiny && 'Shiny: Yes',
      evTxt && `EVs: ${evTxt}`, `${NAT_EN[nature]} Nature`, ivTxt && `IVs: ${ivTxt}`,
      ...moves.map(m => '- ' + m)].filter(Boolean).join('\n');
    return {pid, intSp, form, key: key || '', num, formName, nick, level, shiny, egg, gender, nature, item, ability, moves, evs, ivs, sdText};
  }

  function parse(bytes, MD) {
    if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
    if (bytes.length < 0x80000) throw new Error('El archivo es demasiado pequeño para ser una partida de Negro 2.');
    const party = [], boxes = [];
    const cnt = u32(bytes, PARTY + 4);
    if (cnt > 6) throw new Error('No parece una partida de Negro 2 / Boundless 2.');
    for (let i = 0; i < cnt; i++) {
      const o = PARTY + 8 + i * 220, raw = bytes.subarray(o, o + 136), pl = decode(raw);
      if (!pl) continue;
      const ext = crypt(bytes.subarray(o + 0x88, o + 220), u32(raw, 0));
      const m = mon(pl, MD, ext[4]); if (m) party.push({...m, where: 'party', pos: i + 1});
    }
    for (let b = 0; b < NBOX; b++) for (let s = 0; s < 30; s++) {
      const o = BOXES + b * BOX_SIZE + s * 136, raw = bytes.subarray(o, o + 136);
      if (raw.every(x => x === 0) || raw.every(x => x === 0xff)) continue;
      const pl = decode(raw); if (!pl) continue;
      const m = mon(pl, MD, 0); if (m) boxes.push({...m, where: 'box', box: b + 1, pos: s + 1});
    }
    if (!party.length && !boxes.length) throw new Error('No he encontrado Pokémon en la partida.');
    return {party, boxes};
  }

  root.BB2Sav = {parse, _: {ORDER, PARTY, BOXES, BOX_SIZE, NBOX, crypt, decode, expAt, mon, u16, u32}}; // «_» lo usa sav-core.js
})(typeof window !== 'undefined' ? window : globalThis);
