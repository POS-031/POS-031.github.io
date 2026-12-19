/* ================= íconos de producto (cuando no tienen foto) ================= */
const ESTILO = {
  'Whisky': { c: '#c8862e', f: 'cuadrada' }, 'Ron': { c: '#8a4a1f', f: 'redonda' }, 'Tequila': { c: '#e9dfc4', f: 'alta' },
  'Mezcal': { c: '#b9c4a0', f: 'chata' }, 'Gin': { c: '#5f9b86', f: 'cuadrada' }, 'Vodka': { c: '#dfe6ea', f: 'alta' },
  'Aguardiente': { c: '#d94a3a', f: 'redonda' }, 'Vino': { c: '#7b1f33', f: 'vino' }, 'Licor': { c: '#6d3b8e', f: 'redonda' },
  'Cerveza': { c: '#e0a72a', f: 'cerveza' }, 'Cóctel': { c: '#e05a7a', f: 'coctel' }, 'Shot': { c: '#f2c230', f: 'shot' },
  'Sin alcohol': { c: '#4fb0c6', f: 'vaso' }
};
function grupo(cat) {
  if (/whisk|single malt/i.test(cat)) return 'Whisky';
  if (/ron/i.test(cat)) return 'Ron'; if (/tequila/i.test(cat)) return 'Tequila'; if (/mezcal|flies/i.test(cat)) return 'Mezcal';
  if (/gin/i.test(cat)) return 'Gin'; if (/vodka/i.test(cat)) return 'Vodka'; if (/aguardiente/i.test(cat)) return 'Aguardiente';
  if (/vino|vermut/i.test(cat)) return 'Vino'; if (/cerve|combo/i.test(cat)) return 'Cerveza'; if (/cóctel|coctel/i.test(cat)) return 'Cóctel';
  if (/shot/i.test(cat)) return 'Shot'; if (/sin alcohol|mocteles|bebidas/i.test(cat)) return 'Sin alcohol'; return 'Licor';
}
function botella(f, c) {
  const vid = `fill="${c}" stroke="#0b0b0b" stroke-width="3"`;
  switch (f) {
    case 'cuadrada': return `<rect x="70" y="18" width="20" height="22" rx="3" fill="#222"/><path d="M60 40h40v10l8 8v92a8 8 0 0 1-8 8H60a8 8 0 0 1-8-8V58l8-8z" ${vid}/><rect x="56" y="88" width="48" height="36" rx="3" fill="#f1eee8"/>`;
    case 'alta': return `<rect x="72" y="10" width="16" height="22" rx="3" fill="#222"/><path d="M74 32h12v18c10 6 14 12 14 22v78a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8V72c0-10 4-16 14-22z" ${vid}/><rect x="62" y="92" width="36" height="34" rx="3" fill="#f1eee8"/>`;
    case 'chata': return `<rect x="70" y="30" width="20" height="18" rx="3" fill="#222"/><path d="M66 48h28v8c16 6 22 16 22 30v62a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8V86c0-14 6-24 22-30z" ${vid}/><rect x="52" y="96" width="56" height="34" rx="3" fill="#f1eee8"/>`;
    case 'vino': return `<rect x="73" y="8" width="14" height="26" rx="3" fill="#222"/><path d="M74 34h12v26c12 6 16 14 16 26v64a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8V86c0-12 4-20 16-26z" ${vid}/><rect x="60" y="100" width="40" height="30" rx="3" fill="#f1eee8"/>`;
    case 'cerveza': return `<path d="M50 40h52v110a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8z" ${vid}/><path d="M102 60h12a10 10 0 0 1 10 10v40a10 10 0 0 1-10 10h-12" fill="none" stroke="#0b0b0b" stroke-width="6"/><path d="M48 40c0-14 10-18 18-12 6-10 22-10 26 0 8-4 16 2 12 12z" fill="#f7f3ea" stroke="#0b0b0b" stroke-width="3"/>`;
    case 'coctel': return `<path d="M40 40h80L84 90v52h20v10H56v-10h20V90z" fill="none" stroke="#f1eee8" stroke-width="4"/><path d="M48 46h64L80 82z" fill="${c}"/><circle cx="108" cy="40" r="10" fill="#f2c230" stroke="#0b0b0b" stroke-width="2"/>`;
    case 'shot': return `<path d="M56 70h48l-6 78H62z" fill="${c}" stroke="#0b0b0b" stroke-width="3"/><path d="M56 70h48l-2 20H58z" fill="#f7f3ea"/>`;
    case 'vaso': return `<path d="M52 44h56l-8 106H60z" fill="${c}" opacity=".85" stroke="#0b0b0b" stroke-width="3"/><path d="M92 20l-10 60" stroke="#f1eee8" stroke-width="5"/>`;
    default: return `<rect x="70" y="24" width="20" height="18" rx="3" fill="#222"/><ellipse cx="80" cy="104" rx="36" ry="52" ${vid}/><rect x="56" y="94" width="48" height="30" rx="3" fill="#f1eee8"/>`;
  }
}
const escX = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function iconoProducto(p) {
  const g = grupo(p.cat || ''), e = ESTILO[g];
  const corto = (p.nombre || '').replace(/\(.*?\)/g, '').trim();
  const palabras = corto.split(' '); let l1 = '', l2 = '';
  for (const w of palabras) { if ((l1 + ' ' + w).trim().length <= 11 && !l2) l1 = (l1 + ' ' + w).trim(); else l2 = (l2 + ' ' + w).trim(); }
  if (l2.length > 12) l2 = l2.slice(0, 11) + '…';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#151515"/><rect x="0" y="0" width="160" height="200" fill="${e.c}" opacity=".16"/>
  <g transform="translate(0,16)">${botella(e.f, e.c)}</g>
  <text x="176" y="${l2 ? 86 : 100}" fill="#f1eee8" font-family="Playfair Display, Georgia, serif" font-weight="800" font-size="22">${escX(l1)}</text>
  ${l2 ? `<text x="176" y="116" fill="#f1eee8" font-family="Playfair Display, Georgia, serif" font-weight="800" font-size="22">${escX(l2)}</text>` : ''}
  <text x="176" y="${l2 ? 146 : 130}" fill="${e.c}" font-family="Inter, sans-serif" font-weight="700" font-size="13" letter-spacing="1">${escX(g.toUpperCase())}</text>
  <text x="300" y="186" text-anchor="end" fill="#555" font-family="Playfair Display, Georgia, serif" font-weight="800" font-size="14">031</text></svg>`;
}


const cacheIcono = new Map();
function imagenDe(p) { if (p.foto) return p.foto; const k = p.nombre + '|' + p.cat; if (!cacheIcono.has(k)) cacheIcono.set(k, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconoProducto(p))); return cacheIcono.get(k); }

/* ================= vender ================= */
const CATS = ['Shots', 'Combos', 'Cócteles', 'Cervezas', 'Cervezas artesanales', 'Cerveza de barril', 'Aguardiente', 'Ron', 'Tequila', 'Mezcal', 'Whiskey americano', 'Whiskey irlandés', 'Whisky escocés', 'Single malt', 'Whisky japonés', 'Whisky indio', 'Whisky', 'Vodka', 'Gin', 'Vino', 'Vino y espumoso', 'Vermut', 'Otros licores', 'Licores y aperitivos', 'Flies', 'Bebidas sin alcohol', 'Mocteles sin alcohol', 'Mezcladores', 'Café', 'Comida', 'Otros'];
const prod = id => DB.get('productos', id);
const productos = () => DB.all('productos').sort((a, b) => (a.cat || '').localeCompare(b.cat || '') || a.nombre.localeCompare(b.nombre));

function lugaresFijos() {
  const c = cfg(), l = [];
  if (c.barra) l.push({ id: 'barra', nombre: 'Barra' });
  for (let i = 1; i <= c.mesas; i++) l.push({ id: 'm' + i, nombre: 'Mesa ' + i });
  return l;
}
const cuentaDe = id => DB.get('cuentas', id);
function nombreLugar(id) { const c = cuentaDe(id); if (c && c.nombre) return c.nombre; const f = lugaresFijos().find(x => x.id === id); return f ? f.nombre : id; }

function presentaciones(p) {
  if (p.tipo === 'botella') { const o = [['trago', 'Trago', p.precios.trago], ['doble', 'Doble', p.precios.doble]]; if (p.precios.media) o.push(['media', 'Media', p.precios.media]); o.push(['botella', 'Botella', p.precios.botella]);
    const conPrecio = o.filter(x => x[2]); return conPrecio.length ? conPrecio : o; } // solo muestra lo que tiene precio
  return [['unidad', '', p.precios.unidad]];
}
function mlDe(p, pres) { const c = cfg(); return { trago: c.mlTrago, doble: c.mlDoble, media: p.ml / 2, botella: p.ml }[pres] || 0; }
function costoDe(p, pres) {
  if (!p) return 0;
  if (p.tipo === 'botella') return p.ml ? (p.costo || 0) * mlDe(p, pres) / p.ml : 0;
  if (p.tipo === 'preparado' && !p.costo) return (p.receta || []).reduce((a, r) => { const q = prod(r.id); if (!q) return a; return a + (q.tipo === 'botella' ? (q.costo || 0) * (r.ml || 0) / (q.ml || 750) : (q.costo || 0) * (r.u || 0)); }, 0);
  return p.costo || 0;
}
function consumo(it) {
  const p = prod(it.pid); if (!p) return [];
  if (p.tipo === 'botella') return p.inv !== false ? [{ id: p.id, ml: mlDe(p, it.pres) * it.cant }] : [];
  if (p.tipo === 'unidad') return p.inv !== false ? [{ id: p.id, u: it.cant }] : [];
  return (p.receta || []).map(r => ({ id: r.id, ml: (r.ml || 0) * it.cant, u: (r.u || 0) * it.cant })).filter(x => { const q = prod(x.id); return q && q.inv !== false; });
}
function mover(items, signo) { if (!cfg().inventario) return; items.forEach(it => consumo(it).forEach(x => { const d = {}; if (x.ml) d.stockMl = signo * x.ml; if (x.u) d.stock = signo * x.u; if (x.ml || x.u) DB.inc('productos', x.id, d); })); }
function quedan(p) { // para avisos "Quedan N" / "Agotado"
  if (!cfg().inventario) return { v: 1, txt: '' };
  if (p.tipo === 'botella' && p.inv !== false) { const b = (p.stockMl || 0) / (p.ml || 750); return { v: b, txt: b <= 0 ? 'Agotado' : b < (p.min ?? 1) ? `Quedan ${b.toFixed(1).replace('.0', '')} bot` : '' }; }
  if (p.tipo === 'unidad' && p.inv !== false) { const u = p.stock || 0; return { v: u, txt: u <= 0 ? 'Agotado' : u < (p.min ?? 6) ? `Quedan ${u}` : '' }; }
  return { v: 1, txt: '' };
}

function totales(c) {
  const sub = (c?.items || []).reduce((a, i) => a + i.precio * i.cant, 0);
  const d = c?.desc ? (c.desc.t === '%' ? red100(sub * c.desc.v / 100) : Math.min(sub, c.desc.v)) : 0;
  const base = sub - d, pct = c?.serv ?? cfg().servicio;
  const serv = red100(base * pct / 100);
  const dom = c?.domId ? (DB.get('domicilios', c.domId)?.valor || 0) : 0;
  return { sub, desc: d, base, pct, serv, dom, total: base + serv + dom, n: (c?.items || []).reduce((a, i) => a + i.cant, 0) };
}
function guardarCuenta(c) { if (!c.items.length && !c.domId && !c.atiende) DB.del('cuentas', c.id); else DB.put('cuentas', c.id, c); }
function cuentaActual(crear) {
  let c = cuentaDe(APP.lugar);
  if (!c && crear) c = { id: APP.lugar, nombre: nombreLugar(APP.lugar), items: [], abierta: Date.now(), atiende: null };
  return c ? JSON.parse(JSON.stringify(c)) : null;
}

VISTAS.vender = function () {
  const v = $('#v-vender');
  if (!APP.lugar) return pintarLugares(v);
  pintarVenta(v);
};

function pintarLugares(v) {
  const c = cfg(), abiertas = DB.all('cuentas');
  const tarjeta = (id, nombre, extra = '') => {
    const cu = cuentaDe(id), t = totales(cu), on = cu && (cu.items.length || cu.domId);
    return `<button class="lugar ${on ? 'abierta' : ''} ${extra}" data-l="${esc(id)}"><span class="n">${esc(nombre)}</span><span>${on ? `<b class="money">${fmt(t.total)}</b><br><span class="muted">${t.n} prod · ${esc(persona(cu.atiende)?.nombre || 'sin asignar')}</span>` : '<span class="muted">Libre</span>'}</span></button>`;
  };
  const fijos = lugaresFijos(), ids = new Set(fijos.map(x => x.id));
  const otras = abiertas.filter(x => !ids.has(x.id)).sort((a, b) => a.abierta - b.abierta);
  const resumen = abiertas.filter(x => x.items.length).length;
  v.innerHTML = `<div class="row" style="margin-bottom:12px"><h2 style="font-size:28px">¿Dónde es el pedido?</h2><span class="sp"></span><span class="muted">${resumen} cuenta(s) abiertas</span></div>
    ${!cajaAbierta() ? `<div class="card row" style="margin-bottom:12px;border-color:#6a5a2a"><span>La caja está cerrada: puedes tomar pedidos, pero no cobrar.</span><span class="sp"></span>${puede('caja') ? '<button class="pri" data-go="caja">Abrir caja</button>' : ''}</div>` : ''}
    <div class="lugares">${fijos.map(x => tarjeta(x.id, x.nombre)).join('')}
    ${otras.map(x => tarjeta(x.id, x.nombre)).join('')}
    <button class="lugar especial" data-nuevo="llevar"><span class="n">Para llevar</span><span class="muted">Nuevo pedido</span></button>
    ${c.domicilios.on ? '<button class="lugar especial" data-nuevo="dom"><span class="n">+ Domicilio</span><span class="muted">WhatsApp, teléfono o Rappi</span></button>' : ''}</div>`;
  v.onclick = e => {
    const g = e.target.closest('[data-go]'); if (g) return ir(g.dataset.go);
    const b = e.target.closest('[data-l]'); if (b) { APP.lugar = b.dataset.l; APP.catAct = 'Todos'; return render(); }
    const n = e.target.closest('[data-nuevo]'); if (!n) return;
    if (n.dataset.nuevo === 'llevar') { const k = DB.all('cuentas').filter(x => x.id.startsWith('L')).length + 1; const id = 'L' + uid().slice(-5); DB.put('cuentas', id, { id, nombre: 'Para llevar ' + k, items: [], abierta: Date.now(), atiende: null, llevar: true }); APP.lugar = id; render(); }
    else nuevoDomicilio();
  };
}

function pintarVenta(v) {
  const c = cuentaActual(false), t = totales(c), at = c && persona(c.atiende);
  const ps = productos().filter(p => p.activo !== false);
  const cats = ['Todos', ...CATS.filter(k => ps.some(p => p.cat === k)), ...[...new Set(ps.map(p => p.cat))].filter(k => !CATS.includes(k))];
  const q = (APP.busca || '').toLowerCase();
  const lista = ps.filter(p => (APP.catAct === 'Todos' || p.cat === APP.catAct) && (!q || p.nombre.toLowerCase().includes(q)));
  const turno = turnoHoy().map(persona).filter(Boolean).filter(p => p.rol !== 'domiciliario');
  v.innerHTML = `<div class="cartel"><span class="n">${esc(nombreLugar(APP.lugar)).toUpperCase()}</span>
      <span>Atiende: <b>${at ? esc(at.nombre) : '—'}</b> · ${t.n} productos · <b class="money">${fmt(t.total)}</b></span><span class="sp"></span>
      ${at ? '<button data-cambiar-at>Cambiar quien atiende</button>' : ''}<button data-cambiar-mesa>Cambiar mesa</button></div>
    <div class="venta" style="margin-top:12px"><div class="izq">
      ${!at ? `<div class="card"><b>¿Quién atiende este pedido?</b><p class="muted" style="margin:4px 0 8px">Obligatorio antes de agregar productos.${turno.length ? '' : ' Nadie está marcado de turno hoy: ' + (puede('turno') ? 'márcalo en Personal y turno.' : 'pídele al administrador que lo marque.')}</p>
        <div class="opts">${(turno.length ? turno : personal().filter(p => p.activo !== false && p.rol !== 'domiciliario')).map(p => `<button type="button" data-at="${p.id}"><b>${esc(p.nombre)}</b><span class="muted">${ROLES[p.rol].n}</span></button>`).join('')}</div></div>` : ''}
      <input id="busca" placeholder="Buscar producto…" value="${esc(APP.busca || '')}" autocomplete="off" ${at ? '' : 'disabled'}>
      <div class="cats">${cats.map(k => `<button class="${k === APP.catAct ? 'on' : ''}" data-c="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div class="prods">${lista.map(p => { const qd = quedan(p), pr = presentaciones(p), base = p.tipo === 'botella' ? (p.precios.trago || p.precios.botella) : p.precios.unidad;
        return `<button class="prod ${qd.v <= 0 ? 'agotado' : ''}" data-p="${p.id}" ${at ? '' : 'disabled'}><img src="${esc(imagenDe(p))}" alt="" loading="lazy"><b>${esc(p.nombre)}</b><span class="muted">${p.tipo === 'botella' ? [p.precios.trago ? 'Trago ' + fmt(p.precios.trago) : '', p.precios.botella ? 'Bot ' + fmt(p.precios.botella) : ''].filter(Boolean).join(' · ') || '<span class="pill warn">sin precio</span>' : base ? fmt(base) : '<span class="pill warn">sin precio</span>'}</span>${qd.txt ? `<span class="pill ${qd.v <= 0 ? 'bad' : 'warn'}">${qd.txt}</span>` : ''}</button>`; }).join('') || '<p class="muted">No hay productos. ' + (esAdmin() ? 'Impórtalos en Productos.' : '') + '</p>'}</div>
    </div>
    <div class="card cuentaPanel ${APP.cuentaFull ? 'full' : ''}" id="cuentaPanel">${panelCuenta(c, t)}</div></div>
    <button class="verCuenta" data-ver>Ver cuenta · ${esc(nombreLugar(APP.lugar))} · ${t.n} productos <span class="money">${fmt(t.total)}</span></button>`;
  const b = $('#busca'); b.oninput = () => { APP.busca = b.value; const pos = b.selectionStart; render(); requestAnimationFrame(() => { const n = $('#busca'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  v.onclick = clickVenta;
}

function panelCuenta(c, t) {
  const items = c?.items || [];
  return `<div class="row"><b style="font-size:18px">Cuenta</b><span class="sp"></span>${APP.cuentaFull ? '<button class="ghost" data-cerrar-full>Volver</button>' : `<span class="muted">${c ? 'Abierta ' + horaCorta(c.abierta) : ''}</span>`}</div>
  <div class="lines">${items.map((i, k) => `<div class="line"><div class="top"><div class="qty"><button type="button" data-q="${k}" data-d="-1" aria-label="Menos">−</button><b style="min-width:22px;text-align:center">${i.cant}</b><button type="button" data-q="${k}" data-d="1" aria-label="Más">+</button></div>
      <div>${esc(i.nombre)}${i.presNom ? ` <span class="muted">· ${esc(i.presNom)}</span>` : ''}${i.opts && i.opts.length ? `<div class="det">${esc(i.opts.map(o => o.n + (o.extra ? ' +' + fmt(o.extra) : '')).join(', '))}</div>` : ''}${i.nota ? `<div class="det">Nota: ${esc(i.nota)}</div>` : ''}</div>
      <b class="money">${fmt(i.precio * i.cant)}</b></div>
      <div class="acc"><button type="button" data-quitar="${k}">Quitar</button><button type="button" data-nota="${k}">+ nota</button></div></div>`).join('') || '<p class="muted">Toca un producto para agregarlo.</p>'}</div>
  <div style="font-size:14px">${t.desc ? `<div class="row"><span class="muted">Subtotal</span><span class="sp"></span><span class="money">${fmt(t.sub)}</span></div><div class="row"><span class="muted">Descuento ${c.desc.t === '%' ? c.desc.v + '%' : ''}</span><span class="sp"></span><span class="money">−${fmt(t.desc)}</span></div>` : ''}
    <div class="row"><span class="muted">Servicio voluntario ${t.pct}%</span><span class="sp"></span><span class="money">${fmt(t.serv)}</span></div>
    ${t.dom ? `<div class="row"><span class="muted">Domicilio</span><span class="sp"></span><span class="money">${fmt(t.dom)}</span></div>` : ''}</div>
  <div class="row"><span class="muted">Total</span><span class="sp"></span><span class="big money">${fmt(t.total)}</span></div>
  <div class="row" style="margin-top:8px;gap:6px">
    <button type="button" data-acc="imprimir" ${items.length ? '' : 'disabled'}>Imprimir cuenta</button>
    <button type="button" data-acc="mas" ${c ? '' : 'disabled'}>Más…</button><span class="sp"></span>
    ${puede('cobrar') ? `<button type="button" class="pri" data-acc="cobrar" ${items.length ? '' : 'disabled'} style="min-width:120px">Cobrar</button>` : ''}</div>`;
}

function clickVenta(e) {
  const T = e.target, g = s => T.closest(s);
  let b;
  if (g('[data-cambiar-mesa]')) { const c = cuentaDe(APP.lugar); if (c && !c.items.length && !c.domId) DB.del('cuentas', c.id); APP.lugar = null; APP.busca = ''; APP.cuentaFull = false; return render(); }
  if (g('[data-cambiar-at]')) { const c = cuentaActual(true); c.atiende = null; guardarCuenta(c); return render(); }
  if ((b = g('[data-at]'))) { const c = cuentaActual(true); c.atiende = b.dataset.at; DB.put('cuentas', c.id, c); return render(); }
  if ((b = g('[data-c]'))) { APP.catAct = b.dataset.c; return render(); }
  if (g('[data-ver]')) { APP.cuentaFull = true; return render(); }
  if (g('[data-cerrar-full]')) { APP.cuentaFull = false; return render(); }
  if ((b = g('[data-p]'))) return elegirProducto(prod(b.dataset.p));
  if ((b = g('[data-q]'))) { const c = cuentaActual(false), i = c.items[+b.dataset.q]; i.cant += +b.dataset.d; if (i.cant <= 0) return quitarItem(+b.dataset.q); guardarCuenta(c); return; }
  if ((b = g('[data-quitar]'))) return quitarItem(+b.dataset.quitar);
  if ((b = g('[data-nota]'))) return notaItem(+b.dataset.nota);
  if ((b = g('[data-acc]'))) { const a = b.dataset.acc; if (a === 'imprimir') return imprimirCuenta(); if (a === 'mas') return masCuenta(); if (a === 'cobrar') return cobrar(); }
}
function quitarItem(k) {
  const c = cuentaActual(false), it = c.items.splice(k, 1)[0]; guardarCuenta(c);
  toast(`Quitado: ${it.nombre}`, 'Deshacer', () => { const d = cuentaActual(true); d.items.splice(k, 0, it); DB.put('cuentas', d.id, d); });
}
function notaItem(k) {
  const c = cuentaActual(false), it = c.items[k];
  abrir(`<h3>Nota para ${esc(it.nombre)}</h3><label for="nt">Nota</label><input id="nt" value="${esc(it.nota || '')}" maxlength="80" placeholder="Ej: sin hielo, en copa">` + botonesPie(), f => {
    f.querySelector('[data-x]').onclick = cerrar; f.querySelector('[data-ok]').onclick = () => { it.nota = f.querySelector('#nt').value.trim(); guardarCuenta(c); cerrar(); };
  });
}

function elegirProducto(p) {
  if (!p) return;
  const c0 = cuentaActual(false); if (!c0 || !c0.atiende) return toast('Primero elige quién atiende');
  const pr = presentaciones(p);
  const conPrecio = (pres, precio) => precio ? conOpciones(p, pres, precio) : pedirPrecio(p, pres);
  if (pr.length === 1) return conPrecio(pr[0][0], pr[0][2]);
  abrir(`<h3>${esc(p.nombre)}</h3><p class="muted" style="margin:0">¿Cómo lo vas a vender?</p><div class="opts">${pr.map(([k, n, v]) => `<button type="button" data-k="${k}"><b>${n}</b><span class="money">${v ? fmt(v) : 'Sin precio'}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><span class="sp"></span><button type="button" data-x>Cancelar</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { const it = pr.find(y => y[0] === x.dataset.k); cerrar(); conPrecio(it[0], it[2]); });
  });
}
function pedirPrecio(p, pres) {
  abrir(`<h3>${esc(p.nombre)}</h3><p class="muted">Este producto no tiene precio${pres !== 'unidad' ? ' de ' + pres : ''}. ${esAdmin() ? 'Escríbelo para esta venta y fíjalo luego en Productos.' : 'Pídele al administrador que lo cargue en Productos.'}</p>
    ${esAdmin() ? '<label for="pp">Precio</label><input id="pp" type="number" min="0" step="500" inputmode="numeric">' : ''}` + (esAdmin() ? botonesPie('Agregar') : '<div class="row"><span class="sp"></span><button type="button" data-x>Entendido</button></div>'), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    const ok = f.querySelector('[data-ok]'); if (ok) ok.onclick = () => { const v = num(f.querySelector('#pp').value); if (v > 0) { cerrar(); conOpciones(p, pres, v); } };
  });
}
function conOpciones(p, pres, precio) {
  const grupos = (p.opciones || []).filter(g => g.items && g.items.length);
  if (!grupos.length) return agregar(p, pres, precio, []);
  const sel = grupos.map(() => []);
  const html = () => `<h3>${esc(p.nombre)}</h3>${grupos.map((g, gi) => `<label>${esc(g.n)}${g.oblig ? ' <span class="pill warn">obligatorio</span>' : ''}${g.multi ? ' <span class="pill">varias</span>' : ''}</label>
      <div class="opts">${g.items.map((o, oi) => `<button type="button" data-g="${gi}" data-o="${oi}" class="${sel[gi].includes(oi) ? 'sel' : ''}"><b>${esc(o.n)}</b>${o.extra ? `<span class="money">+${fmt(o.extra)}</span>` : ''}</button>`).join('')}</div>`).join('')}
    <p class="muted" id="oe" style="color:var(--bad)"></p>` + botonesPie('Agregar');
  const bind = f => {
    f.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const gi = +b.dataset.g, oi = +b.dataset.o, s = sel[gi]; if (grupos[gi].multi) s.includes(oi) ? s.splice(s.indexOf(oi), 1) : s.push(oi); else sel[gi] = s[0] === oi ? [] : [oi]; abrir(html(), bind); });
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      const falta = grupos.findIndex((g, i) => g.oblig && !sel[i].length); if (falta >= 0) return f.querySelector('#oe').textContent = 'Elige: ' + grupos[falta].n;
      const opts = grupos.flatMap((g, i) => sel[i].map(oi => ({ g: g.n, n: g.items[oi].n, extra: g.items[oi].extra || 0 }))); cerrar(); agregar(p, pres, precio, opts);
    };
  };
  abrir(html(), bind);
}
function agregar(p, pres, precio, opts) {
  const c = cuentaActual(true), extra = opts.reduce((a, o) => a + o.extra, 0), presNom = presentaciones(p).find(x => x[0] === pres)[1];
  const firma = JSON.stringify(opts);
  const ex = c.items.find(i => i.pid === p.id && i.pres === pres && i.precio === precio + extra && JSON.stringify(i.opts || []) === firma && !i.nota);
  if (ex) ex.cant++; else c.items.push({ k: uid(), pid: p.id, nombre: p.nombre, cat: p.cat, pres, presNom, precio: precio + extra, costo: costoDe(p, pres), cant: 1, opts, nota: '' });
  DB.put('cuentas', c.id, c); toast(`+1 ${p.nombre}${presNom ? ' (' + presNom + ')' : ''}`);
}

function masCuenta() {
  const c = cuentaActual(false), t = totales(c);
  abrir(`<h3>${esc(nombreLugar(c.id))}</h3><div class="opts">
    <button type="button" data-m="desc"><b>Descuento</b><span class="muted">${c.desc ? (c.desc.t === '%' ? c.desc.v + '%' : fmt(c.desc.v)) : '$ o %'}</span></button>
    <button type="button" data-m="serv"><b>Servicio</b><span class="muted">${t.pct}% voluntario</span></button>
    <button type="button" data-m="mover"><b>Mover o unir</b><span class="muted">Pasar a otra mesa</span></button>
    <button type="button" data-m="dividir" ${c.items.length > 0 ? '' : 'disabled'}><b>Dividir cuenta</b><span class="muted">Separar productos</span></button>
    <button type="button" data-m="vaciar"><b>Cerrar sin cobrar</b><span class="muted">Borra la cuenta</span></button></div>
    <div class="row" style="margin-top:12px"><span class="sp"></span><button type="button" data-x>Cerrar</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelectorAll('[data-m]').forEach(b => b.onclick = () => ({ desc: dlgDescuento, serv: dlgServicio, mover: dlgMover, dividir: dlgDividir, vaciar: dlgVaciar })[b.dataset.m](c));
  });
}
function dlgDescuento(c) {
  abrir(`<h3>Descuento</h3><div class="row"><select id="dt" style="width:auto"><option value="%">%</option><option value="$" ${c.desc?.t === '$' ? 'selected' : ''}>$</option></select><input id="dv" type="number" min="0" inputmode="numeric" value="${c.desc?.v || ''}" style="flex:1"></div>
    <label for="dm">Motivo</label><input id="dm" value="${esc(c.desc?.m || '')}">` + botonesPie('Aplicar', '<button type="button" class="ghost" data-q>Quitar descuento</button>'), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-q]').onclick = () => { delete c.desc; guardarCuenta(c); cerrar(); };
    f.querySelector('[data-ok]').onclick = () => { const v = num(f.querySelector('#dv').value), tt = f.querySelector('#dt').value; if (v <= 0 || (tt === '%' && v > 100)) return; c.desc = { t: tt, v, m: f.querySelector('#dm').value.trim() }; guardarCuenta(c); cerrar(); };
  });
}
function dlgServicio(c) {
  abrir(`<h3>Servicio voluntario</h3><p class="muted">El cliente puede pedir que no se cobre.</p><div class="opts">${[0, 5, cfg().servicio, 15].filter((v, i, a) => a.indexOf(v) === i).map(v => `<button type="button" data-s="${v}" class="${(c.serv ?? cfg().servicio) === v ? 'sel' : ''}"><b>${v ? v + '%' : 'Sin servicio'}</b></button>`).join('')}</div><div class="row" style="margin-top:12px"><span class="sp"></span><button type="button" data-x>Cerrar</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar; f.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { c.serv = +b.dataset.s; guardarCuenta(c); cerrar(); });
  });
}
function dlgMover(c) {
  const dest = lugaresFijos().concat(DB.all('cuentas').filter(x => !lugaresFijos().some(y => y.id === x.id)).map(x => ({ id: x.id, nombre: x.nombre }))).filter(x => x.id !== c.id);
  abrir(`<h3>Mover o unir</h3><p class="muted">Si el destino ya tiene cuenta, se suman los productos.</p><div class="opts">${dest.map(x => `<button type="button" data-d="${esc(x.id)}"><b>${esc(x.nombre)}</b><span class="muted">${cuentaDe(x.id)?.items.length ? 'Ocupada · se une' : 'Libre'}</span></button>`).join('')}</div><div class="row" style="margin-top:12px"><span class="sp"></span><button type="button" data-x>Cancelar</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const id = b.dataset.d, d = cuentaDe(id) ? JSON.parse(JSON.stringify(cuentaDe(id))) : { id, nombre: nombreLugar(id), items: [], abierta: c.abierta, atiende: c.atiende };
      c.items.forEach(i => d.items.push(i)); if (!d.atiende) d.atiende = c.atiende; if (c.domId && !d.domId) d.domId = c.domId;
      DB.put('cuentas', id, d); DB.del('cuentas', c.id); APP.lugar = id; cerrar(); toast('Cuenta pasada a ' + d.nombre);
    });
  });
}
function dlgDividir(c) {
  const q = c.items.map(() => 0);
  const html = () => `<h3>Dividir cuenta</h3><p class="muted">Elige qué pasa a una cuenta nueva. Luego se cobra cada una por separado.</p>
    ${c.items.map((i, k) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--ln)"><span style="flex:1">${esc(i.nombre)} <span class="muted">${esc(i.presNom || '')}</span><br><span class="muted">${i.cant} × ${fmt(i.precio)}</span></span>
      <div class="qty"><button type="button" data-k="${k}" data-d="-1">−</button><b style="min-width:28px;text-align:center">${q[k]}</b><button type="button" data-k="${k}" data-d="1">+</button></div></div>`).join('')}
    <p>Pasa a la nueva: <b class="money">${fmt(c.items.reduce((a, i, k) => a + i.precio * q[k], 0))}</b></p>` + botonesPie('Dividir');
  const bind = f => {
    f.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = +b.dataset.k; q[k] = Math.max(0, Math.min(c.items[k].cant, q[k] + +b.dataset.d)); abrir(html(), bind); });
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      if (!q.some(Boolean)) return;
      const nueva = { id: c.id + '-' + uid().slice(-3), nombre: nombreLugar(c.id) + ' · ' + String.fromCharCode(65 + DB.all('cuentas').filter(x => x.id.startsWith(c.id + '-')).length + 1), items: [], abierta: Date.now(), atiende: c.atiende };
      c.items.forEach((i, k) => { if (q[k]) { nueva.items.push({ ...i, k: uid(), cant: q[k] }); i.cant -= q[k]; } });
      c.items = c.items.filter(i => i.cant > 0); DB.put('cuentas', nueva.id, nueva); guardarCuenta(c); cerrar(); toast('Cuenta dividida: ' + nueva.nombre);
    };
  };
  abrir(html(), bind);
}
function dlgVaciar(c) {
  confirmar(`Se borra la cuenta de ${nombreLugar(c.id)} sin cobrar${c.items.length ? ' (' + c.items.length + ' productos)' : ''}.`, () => {
    if (c.domId) DB.patch('domicilios', c.domId, { cerrado: true, cancelado: true });
    DB.del('cuentas', c.id); APP.lugar = null; render();
  }, 'Cerrar sin cobrar');
}
function imprimirCuenta() {
  const c = cuentaActual(false), t = totales(c);
  imprimir(cabeceraTicket() + `<div class="g">CUENTA · ${esc(nombreLugar(c.id))}</div><div>${hora(Date.now())}</div><div>Atiende: ${esc(persona(c.atiende)?.nombre || '')}</div><hr>` + lineasTicket(c.items)
    + `<hr><table>${t.desc ? `<tr><td>Subtotal</td><td class="r">${fmt(t.sub)}</td></tr><tr><td>Descuento</td><td class="r">-${fmt(t.desc)}</td></tr>` : ''}<tr><td>Consumo</td><td class="r">${fmt(t.base)}</td></tr><tr><td>Servicio voluntario ${t.pct}%</td><td class="r">${fmt(t.serv)}</td></tr>${t.dom ? `<tr><td>Domicilio</td><td class="r">${fmt(t.dom)}</td></tr>` : ''}<tr><td class="g">TOTAL</td><td class="r g">${fmt(t.total)}</td></tr></table><hr><div class="c">No es comprobante de pago</div><div class="c">El servicio es voluntario</div>`);
}
const lineasTicket = items => `<table>${items.map(i => `<tr><td>${i.cant} ${esc(i.nombre)}${i.presNom ? ' ' + esc(i.presNom) : ''}${i.opts?.length ? '<br>&nbsp; ' + esc(i.opts.map(o => o.n).join(', ')) : ''}${i.nota ? '<br>&nbsp; ' + esc(i.nota) : ''}</td><td class="r">${fmt(i.precio * i.cant)}</td></tr>`).join('')}</table>`;
