/* ================= cobrar ================= */
const METODOS = ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Código QR'];
function cobrar() {
  if (!puede('cobrar')) return toast('Tu rol no cobra. Pásale la cuenta al cajero.');
  const caja = cajaAbierta(); if (!caja) return toast('La caja está cerrada. Ábrela para cobrar.', puede('caja') ? 'Abrir caja' : null, () => ir('caja'));
  const c = cuentaActual(false), t = totales(c), dom = c.domId ? DB.get('domicilios', c.domId) : null;
  const S = { tab: 'uno', m: null, recibido: '', filas: [{ m: 'Efectivo', v: t.total }], tipo: 'cortesia', motivo: '', cliente: { n: '', doc: '', tel: dom?.tel || '' }, verCliente: false };
  const html = () => {
    let cuerpo = '';
    if (S.tab === 'uno') {
      const cambio = num(S.recibido) - t.total;
      cuerpo = `<div class="metodos">${METODOS.map(m => `<button type="button" data-m="${m}" class="${S.m === m ? 'sel' : ''}">${m}</button>`).join('')}${dom && dom.canal === 'Rappi' ? `<button type="button" data-m="Rappi" class="${S.m === 'Rappi' ? 'sel' : ''}" style="grid-column:1/-1">Pagado por Rappi</button>` : ''}</div>
        ${S.m === 'Efectivo' ? `<label for="rec">¿Con cuánto pagó?</label><input id="rec" type="number" inputmode="numeric" min="0" step="1000" value="${esc(S.recibido)}" placeholder="${t.total}">
          <div class="opts">${[t.total, Math.ceil(t.total / 10000) * 10000, Math.ceil(t.total / 50000) * 50000, Math.ceil(t.total / 100000) * 100000].filter((v, i, a) => a.indexOf(v) === i).map(v => `<button type="button" data-rec="${v}"><b class="money">${fmt(v)}</b></button>`).join('')}</div>
          <p class="big money" id="cambio" style="margin:10px 0 0">${S.recibido !== '' && cambio >= 0 ? 'Cambio: ' + fmt(cambio) : S.recibido !== '' ? 'Faltan ' + fmt(-cambio) : ''}</p>` : ''}`;
    } else if (S.tab === 'mixto') {
      const pag = S.filas.reduce((a, f) => a + num(f.v), 0), falta = t.total - pag;
      cuerpo = `<div class="row"><span class="muted">Partes iguales:</span>${[2, 3, 4, 5].map(n => `<button type="button" data-partes="${n}" style="min-height:36px">${n}</button>`).join('')}</div>
        ${S.filas.map((f, i) => `<div class="row" style="margin-top:8px"><select data-fm="${i}" style="flex:1">${METODOS.map(m => `<option ${m === f.m ? 'selected' : ''}>${m}</option>`).join('')}</select><input data-fv="${i}" type="number" inputmode="numeric" min="0" value="${f.v}" style="flex:1"><button type="button" class="ghost" data-fx="${i}" aria-label="Quitar">✕</button></div>`).join('')}
        <button type="button" class="ghost" data-fadd style="margin-top:8px">+ Otro pago</button>
        <p id="falta" style="color:${falta === 0 ? 'var(--ok)' : 'var(--bad)'}">${falta === 0 ? 'Pago completo' : falta > 0 ? 'Faltan ' + fmt(falta) : 'Sobran ' + fmt(-falta) + ' (el cambio se da en efectivo)'}</p>`;
    } else {
      cuerpo = `<div class="opts"><button type="button" data-tipo="cortesia" class="${S.tipo === 'cortesia' ? 'sel' : ''}"><b>Cortesía</b><span class="muted">Invita la casa</span></button><button type="button" data-tipo="empleado" class="${S.tipo === 'empleado' ? 'sel' : ''}"><b>Consumo de empleado</b></button></div>
        <p class="muted">No suma a ventas. Se guarda el costo (${fmt(c.items.reduce((a, i) => a + (i.costo || 0) * i.cant, 0))}) y se descuenta del inventario.${esAdmin() ? '' : ' Necesita PIN de un administrador.'}</p>
        <label for="mot">Motivo</label><input id="mot" value="${esc(S.motivo)}" placeholder="Ej: cumpleaños cliente frecuente">`;
    }
    return `<h3>Cobrar ${esc(nombreLugar(c.id))}</h3><div class="row"><span class="muted">${t.n} productos${t.desc ? ' · descuento ' + fmt(t.desc) : ''} · servicio ${fmt(t.serv)}${t.dom ? ' · domicilio ' + fmt(t.dom) : ''}</span><span class="sp"></span><span class="big money">${fmt(t.total)}</span></div>
      <div class="tabs" style="margin-top:10px"><button type="button" data-tab="uno" class="${S.tab === 'uno' ? 'on' : ''}">Un pago</button><button type="button" data-tab="mixto" class="${S.tab === 'mixto' ? 'on' : ''}">Mixto o partes iguales</button><button type="button" data-tab="cort" class="${S.tab === 'cort' ? 'on' : ''}">Cortesía o empleado</button></div>
      ${cuerpo}
      <details ${S.verCliente ? 'open' : ''} id="cli" style="margin-top:10px"><summary class="muted">Datos del cliente (opcional)</summary>
        <div class="row"><input id="cn" placeholder="Nombre" value="${esc(S.cliente.n)}" style="flex:1"><input id="cd" placeholder="Cédula o NIT" value="${esc(S.cliente.doc)}" style="flex:1"><input id="ct" placeholder="Celular (para enviarle el comprobante)" inputmode="tel" value="${esc(S.cliente.tel)}" style="flex:1"></div></details>
      <div class="row" style="margin-top:14px"><label class="row muted" style="margin:0;gap:6px"><input type="checkbox" id="imp" ${S.noImp ? '' : 'checked'}> Imprimir comprobante</label><span class="sp"></span><button type="button" data-x>Cancelar</button><button class="pri" data-ok id="okCobro">Confirmar</button></div>`;
  };
  const leerCliente = f => { const g = s => f.querySelector(s); if (g('#cn')) S.cliente = { n: g('#cn').value.trim(), doc: g('#cd').value.trim(), tel: g('#ct').value.trim() }; S.verCliente = g('#cli').open; S.noImp = !g('#imp').checked; };
  const valido = () => {
    if (S.tab === 'uno') return S.m && (S.m !== 'Efectivo' || S.recibido === '' || num(S.recibido) >= t.total);
    if (S.tab === 'mixto') { const pag = S.filas.reduce((a, f) => a + num(f.v), 0), efe = S.filas.filter(f => f.m === 'Efectivo').reduce((a, f) => a + num(f.v), 0); return pag >= t.total && pag - t.total <= efe; }
    return S.motivo.trim().length > 1;
  };
  const re = () => abrir(html(), bind);
  const bind = f => {
    f.querySelector('#okCobro').disabled = !valido();
    f.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { leerCliente(f); S.tab = b.dataset.tab; re(); });
    f.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { leerCliente(f); S.m = b.dataset.m; re(); if (S.m === 'Efectivo') setTimeout(() => $('#rec')?.focus(), 50); });
    f.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => { leerCliente(f); S.recibido = b.dataset.rec; re(); });
    const rec = f.querySelector('#rec'); if (rec) rec.oninput = () => { S.recibido = rec.value; const cb = num(S.recibido) - t.total; f.querySelector('#cambio').textContent = S.recibido === '' ? '' : cb >= 0 ? 'Cambio: ' + fmt(cb) : 'Faltan ' + fmt(-cb); f.querySelector('#okCobro').disabled = !valido(); };
    f.querySelectorAll('[data-partes]').forEach(b => b.onclick = () => { leerCliente(f); const n = +b.dataset.partes, p = Math.floor(t.total / n / 100) * 100; S.filas = Array.from({ length: n }, (_, i) => ({ m: S.filas[i]?.m || 'Efectivo', v: i === n - 1 ? t.total - p * (n - 1) : p })); re(); });
    f.querySelectorAll('[data-fm]').forEach(s => s.onchange = () => { S.filas[+s.dataset.fm].m = s.value; f.querySelector('#okCobro').disabled = !valido(); });
    f.querySelectorAll('[data-fv]').forEach(s => s.oninput = () => { S.filas[+s.dataset.fv].v = num(s.value); const pag = S.filas.reduce((a, x) => a + num(x.v), 0), falta = t.total - pag, p = f.querySelector('#falta'); p.textContent = falta === 0 ? 'Pago completo' : falta > 0 ? 'Faltan ' + fmt(falta) : 'Sobran ' + fmt(-falta) + ' (el cambio se da en efectivo)'; p.style.color = falta === 0 ? 'var(--ok)' : 'var(--bad)'; f.querySelector('#okCobro').disabled = !valido(); });
    f.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { leerCliente(f); S.filas.splice(+b.dataset.fx, 1); if (!S.filas.length) S.filas.push({ m: 'Efectivo', v: t.total }); re(); });
    const fa = f.querySelector('[data-fadd]'); if (fa) fa.onclick = () => { leerCliente(f); const pag = S.filas.reduce((a, x) => a + num(x.v), 0); S.filas.push({ m: 'Tarjeta débito', v: Math.max(0, t.total - pag) }); re(); };
    f.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => { leerCliente(f); S.tipo = b.dataset.tipo; re(); });
    const mot = f.querySelector('#mot'); if (mot) mot.oninput = () => { S.motivo = mot.value; f.querySelector('#okCobro').disabled = !valido(); };
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('#okCobro').onclick = () => {
      leerCliente(f); if (!valido()) return;
      const imp = !S.noImp;
      if (S.tab === 'cort') return pedirAdmin(aut => { cerrar(); registrarVenta(c, { tipo: S.tipo, pagos: [], motivo: S.motivo.trim(), autoriza: aut.nombre, cliente: S.cliente, imp }); });
      let pagos, recibido = 0, cambio = 0;
      if (S.tab === 'uno') { recibido = S.m === 'Efectivo' ? (num(S.recibido) || t.total) : t.total; cambio = recibido - t.total; pagos = [{ m: S.m, v: t.total }]; }
      else { const pag = S.filas.reduce((a, x) => a + num(x.v), 0); cambio = pag - t.total; let r = cambio; pagos = S.filas.filter(x => num(x.v) > 0).map(x => ({ m: x.m, v: num(x.v) })); for (const p of pagos) if (p.m === 'Efectivo' && r > 0) { const q = Math.min(r, p.v); p.v -= q; r -= q; } recibido = pag; pagos = pagos.filter(p => p.v > 0); }
      cerrar(); registrarVenta(c, { tipo: 'venta', pagos, recibido, cambio, cliente: S.cliente, imp });
    };
  };
  re();
}

async function registrarVenta(c, o) {
  const t = totales(c), caja = cajaAbierta(), dom = c.domId ? DB.get('domicilios', c.domId) : null, ahora = Date.now();
  const venta = {
    id: uid(), dev: DB.devId, num: null, prov: 'P-' + uid().slice(-5).toUpperCase(), fecha: ahora, dia: diaDe(ahora), tipo: o.tipo,
    lugar: c.id, lugarNom: nombreLugar(c.id), atiende: c.atiende, atiendeNom: persona(c.atiende)?.nombre || '', cajero: APP.yo.id, cajeroNom: APP.yo.nombre, cajaId: caja?.id || null,
    items: c.items.map(i => ({ pid: i.pid, nombre: i.nombre, cat: i.cat, pres: i.pres, presNom: i.presNom, precio: i.precio, costo: i.costo || 0, cant: i.cant, opts: i.opts || [], nota: i.nota || '' })),
    sub: t.sub, desc: t.desc, descMot: c.desc?.m || '', base: t.base, serv: o.tipo === 'venta' ? t.serv : 0, dom: o.tipo === 'venta' && dom ? { id: dom.id, num: dom.num, valor: t.dom, canal: dom.canal, domiciliario: dom.domiciliario || null } : null,
    total: o.tipo === 'venta' ? t.total : 0, pagos: o.pagos, recibido: o.recibido || 0, cambio: o.cambio || 0,
    costo: c.items.reduce((a, i) => a + (i.costo || 0) * i.cant, 0), motivo: o.motivo || '', autoriza: o.autoriza || '', cliente: o.cliente && (o.cliente.n || o.cliente.doc || o.cliente.tel) ? o.cliente : null
  };
  // número consecutivo (si no hay internet queda provisional y se cambia al volver)
  const n = o.tipo === 'venta' ? await DB.siguienteNumero() : null;
  if (n) venta.num = n; else if (o.tipo === 'venta') guardarProvisional(venta.id);
  DB.put('ventas', venta.id, venta);
  mover(venta.items, -1);
  DB.inc('dias', venta.dia, deltasDia(venta, 1));
  if (caja && o.tipo === 'venta') { const d = { n: 1, serv: venta.serv, pagos: {} }; venta.pagos.forEach(p => d.pagos[p.m] = (d.pagos[p.m] || 0) + p.v); if (venta.dom) { d.domEfe = venta.dom.valor; d.domPor = { [venta.dom.domiciliario || 'sin']: venta.dom.valor }; } DB.inc('caja', 'actual', { tot: d }); }
  if (dom) DB.patch('domicilios', dom.id, { ventaId: venta.id, pagado: true, cerrado: dom.estado === 'Entregado' });
  DB.del('cuentas', c.id); APP.lugar = null; APP.cuentaFull = false; render();
  toast(o.tipo === 'venta' ? `Venta ${numVenta(venta)} registrada${venta.cambio ? ' · Cambio ' + fmt(venta.cambio) : ''}` : 'Registrado: ' + (o.tipo === 'cortesia' ? 'cortesía' : 'consumo de empleado'));
  if (o.imp) imprimirComprobante(venta);
  if (venta.cliente?.tel && o.tipo === 'venta') setTimeout(() => toast('¿Enviar comprobante por WhatsApp?', 'Enviar', () => enviarComprobante(venta)), 2600);
}
function deltasDia(v, s) { // resumen del día: así las estadísticas leen 1 documento por día
  const d = {};
  if (v.tipo !== 'venta') { d.cort = { n: s, costo: s * v.costo, v: s * v.base }; d.costoCort = s * v.costo; return d; }
  Object.assign(d, { n: s, ventas: s * v.base, sub: s * v.sub, desc: s * v.desc, serv: s * v.serv, costo: s * v.costo, pagos: {}, cats: {}, gente: {}, horas: {}, prods: {} });
  v.pagos.forEach(p => d.pagos[p.m] = (d.pagos[p.m] || 0) + s * p.v);
  const factor = v.sub ? v.base / v.sub : 1; // reparte el descuento
  v.items.forEach(i => {
    const val = i.precio * i.cant * factor;
    d.cats[i.cat || 'Otros'] = (d.cats[i.cat || 'Otros'] || 0) + s * val;
    const k = i.pid + '_' + (i.pres || 'u'); const pr = d.prods[k] = d.prods[k] || { nom: i.nombre + (i.presNom ? ' · ' + i.presNom : ''), q: 0, v: 0, c: 0 };
    pr.q += s * i.cant; pr.v += s * val; pr.c += s * (i.costo || 0) * i.cant;
  });
  d.gente[v.atiende || 'sin'] = { nom: v.atiendeNom || 'Sin asignar', n: s, v: s * v.base };
  d.horas[pad2(new Date(v.fecha).getHours())] = s * v.base;
  if (v.dom) d.doms = { n: s, valor: s * v.dom.valor, rappi: v.dom.canal === 'Rappi' ? s * v.base : 0 };
  if (s < 0) d.anul = { n: 1, v: v.base };
  return d;
}
const numVenta = v => v.num ? cfg().prefijo + '-' + String(v.num).padStart(6, '0') : v.prov;
function guardarProvisional(id) { try { const l = JSON.parse(localStorage.getItem('pos031_prov') || '[]'); l.push(id); localStorage.setItem('pos031_prov', JSON.stringify(l)); } catch (e) {} }
let asignando = false;
async function asignarNumerosPendientes() {
  if (asignando || DB.modo !== 'nube' || !navigator.onLine) return; asignando = true;
  try {
    let l = []; try { l = JSON.parse(localStorage.getItem('pos031_prov') || '[]'); } catch (e) {}
    for (const id of [...l]) { const n = await DB.siguienteNumero(); if (!n) break; DB.patch('ventas', id, { num: n }); l = l.filter(x => x !== id); localStorage.setItem('pos031_prov', JSON.stringify(l)); }
  } finally { asignando = false; }
}
setInterval(asignarNumerosPendientes, 30000);

function imprimirComprobante(v) {
  const c = cfg();
  imprimir(cabeceraTicket() + `<div class="g">${v.tipo === 'venta' ? 'COMPROBANTE ' + esc(numVenta(v)) : v.tipo === 'cortesia' ? 'CORTESÍA' : 'CONSUMO EMPLEADO'}</div><div>${hora(v.fecha)} · ${esc(v.lugarNom)}</div><div>Atendió: ${esc(v.atiendeNom)} · Caja: ${esc(v.cajeroNom)}</div>
    ${v.cliente ? `<div>Cliente: ${esc(v.cliente.n || '')} ${esc(v.cliente.doc || '')}</div>` : ''}${v.dom ? `<div>Domicilio #${v.dom.num} (${esc(v.dom.canal)})</div>` : ''}<hr>${lineasTicket(v.items)}<hr>
    <table>${v.desc ? `<tr><td>Subtotal</td><td class="r">${fmt(v.sub)}</td></tr><tr><td>Descuento</td><td class="r">-${fmt(v.desc)}</td></tr>` : ''}
    ${v.tipo === 'venta' ? `<tr><td>Consumo</td><td class="r">${fmt(v.base)}</td></tr><tr><td>Servicio voluntario</td><td class="r">${fmt(v.serv)}</td></tr>${v.dom ? `<tr><td>Domicilio</td><td class="r">${fmt(v.dom.valor)}</td></tr>` : ''}<tr><td class="g">TOTAL</td><td class="r g">${fmt(v.total)}</td></tr>
      ${v.pagos.map(p => `<tr><td>${esc(p.m)}</td><td class="r">${fmt(p.v)}</td></tr>`).join('')}${v.cambio ? `<tr><td>Recibido</td><td class="r">${fmt(v.recibido)}</td></tr><tr><td>Cambio</td><td class="r">${fmt(v.cambio)}</td></tr>` : ''}` : `<tr><td>Motivo</td><td class="r">${esc(v.motivo)}</td></tr><tr><td>Autorizó</td><td class="r">${esc(v.autoriza)}</td></tr>`}</table>
    <hr><div class="c">Comprobante interno, no es factura electrónica</div><div class="c">${esc(c.pie)}</div>`);
}
function textoComprobante(v) {
  const c = cfg();
  return `${c.nombre}\nComprobante ${numVenta(v)} · ${hora(v.fecha)}\n` + v.items.map(i => `${i.cant} ${i.nombre}${i.presNom ? ' ' + i.presNom : ''}: ${fmt(i.precio * i.cant)}`).join('\n')
    + `\nServicio: ${fmt(v.serv)}${v.dom ? '\nDomicilio: ' + fmt(v.dom.valor) : ''}\nTOTAL: ${fmt(v.total)}\nPago: ${v.pagos.map(p => p.m).join(' + ')}\n${c.pie}`;
}
function enviarComprobante(v) { const a = document.createElement('a'); a.href = waLink(v.cliente?.tel, textoComprobante(v)); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
