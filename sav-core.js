/* Escritura segura de partidas de Boundless Black 2 (.sav). Sin interfaz: la usa sav-edit.js.
   Trabaja sobre una copia en memoria. Cada bloque lleva su suma de control (CRC16-CCITT); si la de un bloque no cuadra
   al abrir la partida, ese bloque queda bloqueado y no se escribe en él. */
(function (root) {
  const S = root.BB2Sav._, {ORDER, crypt, decode, expAt, mon, u16, u32, PARTY, BOXES, BOX_SIZE, NBOX} = S;
  const w16 = (b, o, v) => { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; };
  const w32 = (b, o, v) => { w16(b, o, v & 0xffff); w16(b, o + 2, v >>> 16); };
  const MON = 136, PMON = 220, EXT = PMON - MON, MONEY = 0x21100, MAX_MONEY = 9999999;
  const CHK = [0x25F00, 0x94, 0x25FA2, 0x25FA2], INV = [0x18400, 0x9EC, 0x18DEE, 0x25F32], PTY = [PARTY, 0x534, 0x19336, 0x25F34], MISC = [0x21100, 0xF0, 0x211F2, 0x25F68];
  const BOX = k => [BOXES + k * BOX_SIZE, 0xFF0, BOXES + k * BOX_SIZE + 0xFF2, 0x25F02 + 2 * k];

  function crc(b, o, n) {
    let c = 0xffff;
    for (let i = o; i < o + n; i++) { c ^= b[i] << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
    return c;
  }
  const good = (b, [o, n, c, m]) => { const v = crc(b, o, n); return u16(b, c) === v && u16(b, m) === v; };

  function encode(pl) {
    let sum = 0; for (let i = 8; i < MON; i += 2) sum = (sum + u16(pl, i)) & 0xffff;
    const out = new Uint8Array(MON), body = new Uint8Array(128), o = ORDER[((u32(pl, 0) >>> 13) & 31) % 24];
    out.set(pl.subarray(0, 8)); w16(out, 6, sum);
    for (let i = 0; i < 4; i++) { const k = 'ABCD'.indexOf(o[i]); body.set(pl.subarray(8 + k * 32, 40 + k * 32), i * 32); }
    out.set(crypt(body, sum), 8); return out;
  }

  // bolsillos: [clave, nombre, posición, huecos]
  const range = (a, b) => Array.from({length: b - a + 1}, (_, i) => a + i);
  const ITEMS = {
    items: [...range(1, 4), ...range(6, 15), ...range(55, 112), ...range(116, 119), 135, 136, ...range(213, 259), ...range(265, 327), ...range(537, 564), 571, 572, 573, 575, 577, ...range(580, 590)],
    med: [...range(17, 54), 134, 504, ...range(565, 570), 591],
    berry: range(149, 212),
  };
  const POUCH = [['items', 'Objetos', 0, 310], ['key', 'Objetos clave', 0x4D8, 83], ['tm', 'MT y MO', 0x624, 109], ['med', 'Medicinas', 0x7D8, 48], ['berry', 'Bayas', 0x898, 64]];

  class Save {
    constructor(bytes, MD) {
      if (bytes.length < 0x80000) throw new Error('El archivo es demasiado pequeño para ser una partida de Boundless Black 2.');
      this.MD = MD; this.orig = bytes.slice(); this.b = bytes.slice();
      if (!good(this.b, CHK)) throw new Error('No reconozco esta partida como de Boundless Black 2 (no cuadra la tabla de control). No voy a tocarla.');
      this.okParty = good(this.b, PTY) && u32(this.b, PARTY + 4) <= 6;
      this.okBox = range(0, NBOX - 1).map(k => good(this.b, BOX(k)));
      this.okMoney = good(this.b, MISC) && u32(this.b, MONEY) <= MAX_MONEY;
      if (this.okParty) for (let i = 0; i < u32(this.b, PARTY + 4); i++) if (!this.get({p: i})) this.okParty = false;
      this.bagErr = this.checkBag();
    }
    get dirty() { const a = this.b, o = this.orig; for (let i = 0; i < a.length; i++) if (a[i] !== o[i]) return true; return false; }
    fix(blk) { const v = crc(this.b, blk[0], blk[1]); w16(this.b, blk[2], v); w16(this.b, blk[3], v); w16(this.b, CHK[2], crc(this.b, CHK[0], CHK[1])); }

    /* ---- Pokémon: ref = {p: i} en el equipo o {b: caja, s: hueco} ---- */
    count() { return u32(this.b, PARTY + 4); }
    get(r) {
      if (r.p != null) {
        if (r.p >= this.count()) return null;
        const o = PARTY + 8 + r.p * PMON, raw = this.b.subarray(o, o + MON), pl = decode(raw);
        return pl && u16(pl, 8) ? {pl, ext: crypt(this.b.subarray(o + MON, o + PMON), u32(raw, 0))} : null;
      }
      const o = BOXES + r.b * BOX_SIZE + r.s * MON, raw = this.b.subarray(o, o + MON);
      if (raw.every(x => !x) || raw.every(x => x === 255)) return null;
      const pl = decode(raw); if (!pl) return {bad: true};
      return u16(pl, 8) ? {pl} : null;
    }
    info(r) { const m = this.get(r); return !m || m.bad ? null : mon(m.pl, this.MD, m.ext ? m.ext[4] : 0); }
    party() { return range(0, this.count() - 1).map(i => this.get({p: i})); }
    putParty(l) {
      if (!this.okParty) throw new Error('El equipo de esta partida no pasa la comprobación.');
      if (!l.some(m => !((u32(m.pl, 0x38) >>> 30) & 1))) throw new Error('El equipo tiene que tener al menos un Pokémon que no sea un huevo.');
      w32(this.b, PARTY + 4, l.length);
      for (let i = 0; i < 6; i++) {
        const o = PARTY + 8 + i * PMON, m = l[i];
        this.b.set(encode(m ? m.pl : new Uint8Array(MON)), o); this.b.set(crypt(m ? m.ext : new Uint8Array(EXT), m ? u32(m.pl, 0) : 0), o + MON);
      }
      this.fix(PTY);
    }
    putBox(r, m) {
      if (!this.okBox[r.b]) throw new Error(`La caja ${r.b + 1} de esta partida no pasa la comprobación.`);
      this.b.set(encode(m ? m.pl : new Uint8Array(MON)), BOXES + r.b * BOX_SIZE + r.s * MON); this.fix(BOX(r.b));
    }
    // cambia de sitio dos huecos (uno puede estar vacío)
    move(a, c) {
      const A = this.get(a), C = this.get(c); if (!A || A.bad || C && C.bad) throw new Error('Ese hueco no se puede mover.');
      const mail = m => { const it = m ? u16(m.pl, 0xA) : 0; return it >= 137 && it <= 148; };
      if (a.p != null && c.p != null) { const l = this.party(); if (C) [l[a.p], l[c.p]] = [l[c.p], l[a.p]]; else l.push(l.splice(a.p, 1)[0]); this.putParty(l); return; }
      if (a.p == null && c.p == null) {
        for (const r of [a, c]) if (!this.okBox[r.b]) throw new Error(`La caja ${r.b + 1} no pasa la comprobación.`);
        this.putBox(a, C); this.putBox(c, A); return;
      }
      const pr = a.p != null ? a : c, bx = a.p != null ? c : a, inP = a.p != null ? A : C, inB = a.p != null ? C : A;
      if (!this.okBox[bx.b]) throw new Error(`La caja ${bx.b + 1} no pasa la comprobación.`);
      if (mail(inP)) throw new Error('Lleva una carta: quítasela en el juego antes de dejarlo en el PC.');
      const l = this.party(), n = inB && {pl: inB.pl, ext: this.ext(inB.pl)};
      if (inP && n) l[pr.p] = n; else if (inP) l.splice(pr.p, 1); else l.push(n);
      if (l.length > 6) throw new Error('El equipo ya está completo.');
      this.putParty(l); this.putBox(bx, inP);
    }

    row(pl) { const f = pl[0x40] >> 3, k = this.MD.i[u16(pl, 8) + '-' + f] || this.MD.i[u16(pl, 8) + '-0']; return k ? this.MD.f[k] : null; }
    growth(pl) { const r = this.row(pl); return r ? +this.MD.g[r[0] - 1] : null; }
    // estadísticas en el orden del juego: PS, Ataque, Defensa, Velocidad, At. Esp., Def. Esp.
    stats(pl, L) {
      const r = this.row(pl), B = r[1], base = [B[0], B[1], B[2], B[5], B[3], B[4]], iv = u32(pl, 0x38), n = pl[0x41] < 25 ? pl[0x41] : u32(pl, 0) % 25, up = Math.floor(n / 5) + 1, dn = n % 5 + 1;
      return base.map((x, k) => {
        const v = Math.floor((2 * x + ((iv >>> (5 * k)) & 31) + (pl[0x18 + k] >> 2)) * L / 100);
        if (!k) return r[0] === 292 ? 1 : v + L + 10;
        return up === dn ? v + 5 : k === up ? Math.floor((v + 5) * 110 / 100) : k === dn ? Math.floor((v + 5) * 90 / 100) : v + 5;
      });
    }
    ext(pl, old) {
      const e = old ? old.slice() : new Uint8Array(EXT), L = mon(pl, this.MD, 0).level, st = this.stats(pl, L);
      const cur = old ? u16(old, 6) : 0, max = old ? u16(old, 8) : 0;
      e[4] = L; w16(e, 6, !old ? st[0] : !cur ? 0 : Math.max(1, st[0] - Math.max(0, max - cur)));
      st.forEach((v, k) => w16(e, 8 + 2 * k, v)); return e;
    }
    // habilidades que se le pueden poner (solo si la que lee la web es de verdad una de las suyas)
    abilities(pl) {
      const r = this.row(pl); if (!r) return [];
      const ids = [...new Set(r[3])].map((n, i) => ({n, i, id: +Object.keys(this.MD.ab).find(k => this.MD.ab[k] === n) || 0}));
      return ids.some(x => x.id === pl[0x15]) ? ids.filter(x => x.id && x.id < 256) : [];
    }
    edit(r, c) {
      const m = this.get(r); if (!m || m.bad) throw new Error('Ahí no hay ningún Pokémon.');
      if ((u32(m.pl, 0x38) >>> 30) & 1) throw new Error('Los huevos no se pueden editar.');
      if (!this.row(m.pl)) throw new Error('No reconozco esta especie del romhack: no la edito.');
      const pl = m.pl.slice(), int = (v, a, z, t) => { if (!Number.isInteger(v) || v < a || v > z) throw new Error(`${t}: tiene que ser un número entre ${a} y ${z}.`); return v; };
      if (c.nick != null) {
        const s = c.nick.trim(); if (!s || s.length > 10 || !/^[\p{L}\p{N} .,'’!?¡¿()\-:;~]+$/u.test(s)) throw new Error('Mote: de 1 a 10 caracteres, letras, números y signos normales.');
        for (let k = 0; k < 11; k++) w16(pl, 0x48 + 2 * k, k < s.length ? s.charCodeAt(k) : k === s.length ? 0xffff : 0);
        w32(pl, 0x38, (u32(pl, 0x38) | 0x80000000) >>> 0);
      }
      if (c.level != null) w32(pl, 0x10, c.level === 1 ? 0 : expAt(this.growth(pl), int(c.level, 1, 100, 'Nivel')));
      if (c.item != null) w16(pl, 0xA, int(c.item, 0, 2684, 'Objeto'));
      if (c.nature != null) pl[0x41] = int(c.nature, 0, 24, 'Naturaleza');
      if (c.ability != null) {
        const L = this.abilities(pl), a = L.find(x => x.id === c.ability); if (!a) throw new Error('Esa habilidad no es de esta especie.');
        pl[0x15] = a.id; pl[0x42] = (pl[0x42] & 254) | (a.i === 2 ? 1 : 0);
      }
      if (c.ivs) { let w = u32(pl, 0x38) & 0xC0000000; c.ivs.forEach((v, k) => { w |= int(v, 0, 31, 'IV') << (5 * k); }); w32(pl, 0x38, w >>> 0); }
      if (c.evs) { if (c.evs.reduce((a, v) => a + int(v, 0, 255, 'EV'), 0) > 510) throw new Error('Los EV no pueden sumar más de 510.'); c.evs.forEach((v, k) => { pl[0x18 + k] = v; }); }
      if (c.moves) {
        const l = c.moves.filter(Boolean); if (!l.length) throw new Error('Tiene que saber al menos un movimiento.');
        if (new Set(l).size !== l.length) throw new Error('Hay un movimiento repetido.');
        if (l.some(x => !this.MD.mv[x])) throw new Error('No conozco ese movimiento.');
        const old = range(0, 3).map(k => [u16(pl, 0x28 + 2 * k), pl[0x30 + k], pl[0x34 + k]]);
        for (let k = 0; k < 4; k++) { const id = l[k] || 0, o = old.find(x => x[0] === id); w16(pl, 0x28 + 2 * k, id); pl[0x30 + k] = !id ? 0 : o ? o[1] : 5; pl[0x34 + k] = id && o ? o[2] : 0; }
      }
      if (r.p != null) { const l = this.party(); l[r.p] = {pl, ext: this.ext(pl, m.ext)}; this.putParty(l); } else this.putBox(r, {pl});
    }

    /* ---- mochila y dinero ---- */
    pouch(k) {
      const p = POUCH.find(x => x[0] === k), out = [];
      for (let i = 0; i < p[3]; i++) { const o = INV[0] + p[2] + 4 * i, id = u16(this.b, o); if (!id) break; out.push({id, n: u16(this.b, o + 2)}); }
      return out;
    }
    checkBag() {
      if (!good(this.b, INV)) return 'La mochila no pasa la comprobación.';
      for (const [k, name, off, n] of POUCH) {
        const seen = new Set(); let end = false;
        for (let i = 0; i < n; i++) {
          const o = INV[0] + off + 4 * i, id = u16(this.b, o), c = u16(this.b, o + 2);
          if (!id) { end = true; continue; }
          if (end || id > 2684 || !c || c > 999 || seen.has(id)) return `El bolsillo «${name}» no está guardado como espero.`;
          for (const j in ITEMS) if (j !== k && ITEMS[j].includes(id)) return `El bolsillo «${name}» tiene objetos que esperaba en otro sitio.`;
          seen.add(id);
        }
      }
      return '';
    }
    setItem(k, id, n) {
      if (this.bagErr) throw new Error(this.bagErr);
      const p = POUCH.find(x => x[0] === k); if (!ITEMS[k]) throw new Error('Ese bolsillo no se puede editar.');
      if (!Number.isInteger(n) || n < 0 || n > 999) throw new Error('La cantidad va de 0 a 999.');
      const l = this.pouch(k), it = l.find(x => x.id === id);
      if (it) it.n = n; else { if (!ITEMS[k].includes(id)) throw new Error('Ese objeto no va en este bolsillo.'); if (n) l.push({id, n}); }
      const f = l.filter(x => x.n); if (f.length > p[3]) throw new Error('El bolsillo está lleno.');
      for (let i = 0; i < p[3]; i++) { const o = INV[0] + p[2] + 4 * i; w16(this.b, o, f[i] ? f[i].id : 0); w16(this.b, o + 2, f[i] ? f[i].n : 0); }
      this.fix(INV);
    }
    get money() { return this.okMoney ? u32(this.b, MONEY) : null; }
    set money(v) { if (!this.okMoney) throw new Error('El dinero de esta partida no se puede leer.'); if (!Number.isInteger(v) || v < 0 || v > MAX_MONEY) throw new Error('El dinero va de 0 a 9.999.999.'); w32(this.b, MONEY, v); this.fix(MISC); }

    // última comprobación antes de entregar el archivo
    finish() {
      const b = this.b, o = this.orig, bad = () => { throw new Error('La comprobación final ha fallado. No se ha escrito nada.'); };
      if (b.length !== o.length || !good(b, CHK)) bad();
      const ok = [];
      for (const [blk, was] of [[PTY, this.okParty], [INV, !this.bagErr], [MISC, this.okMoney], ...this.okBox.map((x, k) => [BOX(k), x])]) if (was) { if (!good(b, blk)) bad(); ok.push([blk[0], blk[0] + blk[1]], [blk[2], blk[2] + 2], [blk[3], blk[3] + 2]); }
      ok.push([CHK[2], CHK[2] + 2]);
      for (let i = 0; i < b.length; i++) if (b[i] !== o[i] && !ok.some(([x, y]) => i >= x && i < y)) bad();
      for (let i = 0; i < (this.okParty ? this.count() : 0); i++) if (!this.get({p: i})) bad();
      if (!this.bagErr && this.checkBag()) bad();
      root.BB2Sav.parse(b, this.MD);
      return b.slice();
    }
  }
  root.BB2Core = {Save, ITEMS, POUCH, NBOX, _: {encode, crc, good, CHK, INV, PTY, MISC, BOX, w16, w32, EXT}};
})(typeof window !== 'undefined' ? window : globalThis);
