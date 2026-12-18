/* ================= caja con cierre ciego ================= */
const DENOM = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
VISTAS.caja = function () {
  const v = $('#v-caja'), c = cajaAbierta();
  const hist = esAdmin() ? DB.all('cierres').sort((a, b) => b.fin - a.fin).slice(0, 20) : [];
  if (!c) {
    v.innerHTML = `<h2 style="font-size:28px">Caja cerrada</h2><p class="muted">Abre la caja con la base en efectivo para poder cobrar.</p>
      <form id="fAbrir" class="card" style="max-width:420px"><label for="base">Base en efectivo</label><input id="base" type="number" inputmode="numeric" min="0" step="1000" value="0">
      <button class="pri" style="width:100%;margin-top:12px">Abrir caja</button></form>${hist.length ? historialCierres(hist) : ''}`;
    $('#fAbrir').onsubmit = e => { e.preventDefault(); DB.put('caja', 'actual', { abierta: true, id: uid(), inicio: Date.now(), base: num($('#base').value), abre: APP.yo.id, abreNom: APP.yo.nombre, movs: [], tot: {} }); toast('Caja abierta'); };
    pintarHist(v); return;
  }
  const t = c.tot || {}, cuad = cuadre(c);
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Caja abierta</h2><span class="sp"></span><span class="muted">Desde ${hora(c.inicio)} · abrió ${esc(c.abreNom)}</span></div>
    <div class="grid2" style="margin-top:12px">
      <div class="card"><b>Movimientos de efectivo</b><p class="muted" style="margin:4px 0">Base: ${fmt(c.base)}</p>
        ${(c.movs || []).map(m => `<div class="row" style="border-bottom:1px solid var(--ln);padding:6px 0"><span>${m.t === 'entrada' ? 'Entrada' : 'Salida'}: ${esc(m.motivo)}<br><span class="muted" style="font-size:13px">${horaCorta(m.fecha)} · ${esc(m.quien)}</span></span><span class="sp"></span><b class="money">${m.t === 'entrada' ? '+' : '−'}${fmt(m.v)}</b></div>`).join('') || '<p class="muted">Sin entradas ni salidas.</p>'}
        <div class="row" style="margin-top:10px"><button data-mov="entrada">+ Entrada</button><button data-mov="salida">− Salida</button></div></div>
      ${esAdmin() ? `<div class="card"><b>Cuadre en vivo (solo administrador)</b>${tablaCuadre(cuad)}</div>` : `<div class="card"><b>Cierre ciego</b><p class="muted">Al cerrar cuentas el efectivo y declaras lo que marcan el datáfono y el QR. El cuadre lo revisa el administrador.</p></div>`}
    </div>
    <button class="pri" data-cerrar style="margin-top:14px;min-height:56px;width:100%;max-width:420px">Cerrar caja</button>${hist.length ? historialCierres(hist) : ''}`;
  v.onclick = e => {
    const m = e.target.closest('[data-mov]'); if (m) return dlgMovimiento(m.dataset.mov);
    if (e.target.closest('[data-cerrar]')) return dlgCerrarCaja();
    const h = e.target.closest('[data-hc]'); if (h) return verCierre(DB.get('cierres', h.dataset.hc));
  };
};
function pintarHist(v) { v.onclick = e => { const h = e.target.closest('[data-hc]'); if (h) verCierre(DB.get('cierres', h.dataset.hc)); }; }
function cuadre(c) {
  const t = c.tot || {}, p = t.pagos || {}, ent = (c.movs || []).filter(m => m.t === 'entrada').reduce((a, m) => a + m.v, 0), sal = (c.movs || []).filter(m => m.t === 'salida').reduce((a, m) => a + m.v, 0);
  const efe = p['Efectivo'] || 0, dom = t.domEfe || 0;
  return { n: t.n || 0, pagos: p, serv: t.serv || 0, base: c.base, ent, sal, dom, domPor: t.domPor || {}, esperado: c.base + ent - sal + efe - dom, datafono: (p['Tarjeta débito'] || 0) + (p['Tarjeta crédito'] || 0), qr: p['Código QR'] || 0, total: Object.values(p).reduce((a, b) => a + b, 0) };
}
function tablaCuadre(q, k) {
  return `<table>${METODOS.concat(Object.keys(q.pagos).filter(m => !METODOS.includes(m))).map(m => `<tr><td>${esc(m)}</td><td class="r money">${fmt(q.pagos[m] || 0)}</td></tr>`).join('')}
    <tr><td><b>Total cobrado (${q.n} ventas)</b></td><td class="r money"><b>${fmt(q.total)}</b></td></tr><tr><td class="muted">De eso, servicio</td><td class="r money">${fmt(q.serv)}</td></tr>
    <tr><td>Base</td><td class="r money">${fmt(q.base)}</td></tr><tr><td>Entradas / salidas</td><td class="r money">+${fmt(q.ent)} / −${fmt(q.sal)}</td></tr>
    ${q.dom ? `<tr><td>Domicilios pagados a domiciliarios</td><td class="r money">−${fmt(q.dom)}</td></tr>${Object.entries(q.domPor).map(([id, v]) => `<tr><td class="muted">&nbsp; ${esc(persona(id)?.nombre || 'Sin asignar')}</td><td class="r money">${fmt(v)}</td></tr>`).join('')}` : ''}
    <tr><td><b>Efectivo esperado</b></td><td class="r money"><b>${fmt(q.esperado)}</b></td></tr>
    ${k ? `<tr><td>Efectivo contado</td><td class="r money">${fmt(k.contado)}</td></tr><tr><td><b>${k.contado - q.esperado >= 0 ? 'Sobrante' : 'Faltante'}</b></td><td class="r money" style="color:${k.contado === q.esperado ? 'var(--ok)' : 'var(--bad)'}"><b>${fmt(Math.abs(k.contado - q.esperado))}</b></td></tr>
      <tr><td>Datáfono: sistema / declarado</td><td class="r money">${fmt(q.datafono)} / ${fmt(k.datafono)}</td></tr><tr><td>QR: sistema / declarado</td><td class="r money">${fmt(q.qr)} / ${fmt(k.qr)}</td></tr>` : ''}</table>`;
}
function historialCierres(h) { return `<h3 style="font-size:20px;margin:22px 0 8px">Historial de cierres</h3><div class="card scroll"><table><tr><th>Cierre</th><th>Cerró</th><th class="r">Esperado</th><th class="r">Contado</th><th class="r">Diferencia</th><th></th></tr>${h.map(c => `<tr><td>${hora(c.fin)}</td><td>${esc(c.cierraNom)}</td><td class="r money">${fmt(c.q.esperado)}</td><td class="r money">${fmt(c.k.contado)}</td><td class="r money" style="color:${c.k.contado - c.q.esperado < 0 ? 'var(--bad)' : c.k.contado - c.q.esperado > 0 ? 'var(--warn)' : 'var(--ok)'}">${fmt(c.k.contado - c.q.esperado)}</td><td class="r"><button class="ghost" data-hc="${c.id}">Ver</button></td></tr>`).join('')}</table></div>`; }
function dlgMovimiento(tipo) {
  abrir(`<h3>${tipo === 'entrada' ? 'Entrada' : 'Salida'} de efectivo</h3><label for="mv">Valor</label><input id="mv" type="number" inputmode="numeric" min="0" step="1000"><label for="mm">Motivo</label><input id="mm" placeholder="${tipo === 'entrada' ? 'Ej: cambio traído del banco' : 'Ej: compra de hielo'}">` + botonesPie(), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => { const v = num(f.querySelector('#mv').value), m = f.querySelector('#mm').value.trim(); if (v <= 0 || !m) return toast('Escribe valor y motivo');
      const c = cajaAbierta(); DB.patch('caja', 'actual', { movs: [...(c.movs || []), { t: tipo, v, motivo: m, quien: APP.yo.nombre, fecha: Date.now() }] }); cerrar(); toast('Movimiento guardado'); };
  });
}
function dlgCerrarCaja() {
  const abiertas = DB.all('cuentas').filter(c => c.items && c.items.length);
  if (abiertas.length) return toast(`Hay ${abiertas.length} cuenta(s) abiertas. Cóbralas o ciérralas primero.`);
  const cant = DENOM.map(() => '');
  let modoTotal = false;
  const html = () => { const suma = DENOM.reduce((a, d, i) => a + d * num(cant[i]), 0);
    return `<h3>Cerrar caja</h3><p class="muted" style="margin-top:0">Cuenta el efectivo que hay en la caja (incluida la base).${esAdmin() ? '' : ' Aquí no se muestran cifras de ventas.'}</p>
    <div class="tabs"><button type="button" data-mt="0" class="${!modoTotal ? 'on' : ''}">Contar billetes y monedas</button><button type="button" data-mt="1" class="${modoTotal ? 'on' : ''}">Escribir el total</button></div>
    ${modoTotal ? '<label for="ctot">Total de efectivo contado</label><input id="ctot" type="number" inputmode="numeric" min="0">' : `<div class="denoms">${DENOM.map((d, i) => `<div><span class="money">${fmt(d)}</span><input data-dn="${i}" type="number" inputmode="numeric" min="0" value="${cant[i]}" aria-label="Cantidad de ${fmt(d)}"></div>`).join('')}</div><p>Efectivo contado: <b class="money" id="sumaEf">${fmt(suma)}</b></p>`}
    <div class="row"><div style="flex:1"><label for="cdat">Lo que marca el datáfono</label><input id="cdat" type="number" inputmode="numeric" min="0" value="0"></div><div style="flex:1"><label for="cqr">Lo que marca el QR</label><input id="cqr" type="number" inputmode="numeric" min="0" value="0"></div></div>` + botonesPie('Cerrar caja'); };
  const bind = f => {
    f.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { modoTotal = b.dataset.mt === '1'; abrir(html(), bind); });
    f.querySelectorAll('[data-dn]').forEach(i => i.oninput = () => { cant[+i.dataset.dn] = i.value; f.querySelector('#sumaEf').textContent = fmt(DENOM.reduce((a, d, k) => a + d * num(cant[k]), 0)); });
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      const contado = modoTotal ? num(f.querySelector('#ctot').value) : DENOM.reduce((a, d, i) => a + d * num(cant[i]), 0);
      const c = cajaAbierta(), q = cuadre(c);
      const cierre = { id: uid(), cajaId: c.id, inicio: c.inicio, fin: Date.now(), abreNom: c.abreNom, cierra: APP.yo.id, cierraNom: APP.yo.nombre, movs: c.movs || [], q,
        k: { contado, datafono: num(f.querySelector('#cdat').value), qr: num(f.querySelector('#cqr').value), denom: modoTotal ? null : DENOM.map((d, i) => [d, num(cant[i])]).filter(x => x[1]) } };
      DB.put('cierres', cierre.id, cierre); DB.put('caja', 'actual', { abierta: false, ultimo: cierre.id }); cerrar();
      if (esAdmin()) verCierre(cierre); else { toast('Caja cerrada. El cuadre lo revisa el administrador.'); imprimirCierreCiego(cierre); }
    };
  };
  abrir(html(), bind);
}
function verCierre(c) {
  if (!c || !esAdmin()) return;
  abrir(`<h3>Cuadre de caja</h3><p class="muted" style="margin-top:0">${hora(c.inicio)} a ${hora(c.fin)} · abrió ${esc(c.abreNom)} · cerró ${esc(c.cierraNom)}</p>${tablaCuadre(c.q, c.k)}
    ${c.movs.length ? `<p class="muted">Movimientos: ${c.movs.map(m => `${m.t} ${fmt(m.v)} (${esc(m.motivo)})`).join(' · ')}</p>` : ''}
    <div class="row" style="margin-top:14px"><button type="button" data-p>Imprimir</button><button type="button" data-w>Enviar por WhatsApp</button><span class="sp"></span><button type="button" class="pri" data-x>Listo</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar; f.querySelector('[data-p]').onclick = () => imprimirCierreAdmin(c);
    f.querySelector('[data-w]').onclick = () => { const w = cfg().wa; if (!w) return toast('Pon el WhatsApp del administrador en Ajustes'); const a = document.createElement('a'); a.href = waLink(w, textoCierre(c)); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
  });
}
function textoCierre(c) { const q = c.q, k = c.k; return `Cierre de caja ${cfg().nombre}\n${hora(c.inicio)} a ${hora(c.fin)}\nCerró: ${c.cierraNom}\n` + Object.entries(q.pagos).map(([m, v]) => `${m}: ${fmt(v)}`).join('\n') + `\nTotal: ${fmt(q.total)} (${q.n} ventas)\nEfectivo esperado: ${fmt(q.esperado)}\nContado: ${fmt(k.contado)}\n${k.contado - q.esperado >= 0 ? 'Sobrante' : 'Faltante'}: ${fmt(Math.abs(k.contado - q.esperado))}\nDatáfono sistema/declarado: ${fmt(q.datafono)} / ${fmt(k.datafono)}\nQR sistema/declarado: ${fmt(q.qr)} / ${fmt(k.qr)}`; }
function imprimirCierreCiego(c) { imprimir(cabeceraTicket() + `<div class="g">ENTREGA DE CAJA</div><div>${hora(c.fin)}</div><div>Entrega: ${esc(c.cierraNom)}</div><hr><table><tr><td>Efectivo contado</td><td class="r">${fmt(c.k.contado)}</td></tr><tr><td>Datáfono declarado</td><td class="r">${fmt(c.k.datafono)}</td></tr><tr><td>QR declarado</td><td class="r">${fmt(c.k.qr)}</td></tr></table>${c.k.denom ? '<hr><table>' + c.k.denom.map(([d, n]) => `<tr><td>${n} × ${fmt(d)}</td><td class="r">${fmt(d * n)}</td></tr>`).join('') + '</table>' : ''}<hr><br><div>Firma: ____________________</div>`); }
function imprimirCierreAdmin(c) { imprimir(cabeceraTicket() + `<div class="g">CUADRE DE CAJA</div><div>${hora(c.inicio)}</div><div>a ${hora(c.fin)}</div><div>Cerró: ${esc(c.cierraNom)}</div><hr>` + tablaCuadre(c.q, c.k).replace(/<b>|<\/b>/g, '') + '<hr><br><div>Firma: ____________________</div>'); }

/* ================= domicilios (se prenden en Ajustes) ================= */
const ESTADOS = ['Preparando', 'En camino', 'Entregado'];
function nuevoDomicilio(d0) {
  const d = d0 || { canal: 'WhatsApp/teléfono', cliente: '', tel: '', dir: '', ind: '', valor: cfg().domicilios.valor };
  abrir(`<h3>${d0 ? 'Editar domicilio #' + d0.num : 'Nuevo domicilio'}</h3>
    <div class="tabs">${['WhatsApp/teléfono', 'Rappi'].map(c => `<button type="button" data-canal="${c}" class="${d.canal === c ? 'on' : ''}">${c}</button>`).join('')}</div>
    <label for="dc">Cliente</label><input id="dc" value="${esc(d.cliente)}"><label for="dt">Teléfono</label><input id="dt" inputmode="tel" value="${esc(d.tel)}">
    <label for="dd">Dirección</label><input id="dd" value="${esc(d.dir)}"><label for="di">Indicaciones</label><input id="di" value="${esc(d.ind)}" placeholder="Torre, apto, portería">
    <label for="dv">Valor del domicilio (para el domiciliario)</label><input id="dv" type="number" inputmode="numeric" value="${d.valor}">` + botonesPie(d0 ? 'Guardar' : 'Crear y tomar pedido'), f => {
    f.querySelectorAll('[data-canal]').forEach(b => b.onclick = () => { d.canal = b.dataset.canal; f.querySelectorAll('[data-canal]').forEach(x => x.classList.toggle('on', x === b)); });
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      Object.assign(d, { cliente: f.querySelector('#dc').value.trim(), tel: f.querySelector('#dt').value.trim(), dir: f.querySelector('#dd').value.trim(), ind: f.querySelector('#di').value.trim(), valor: num(f.querySelector('#dv').value) });
      if (d0) { DB.put('domicilios', d.id, d); cerrar(); return; }
      const hoyDoms = DB.all('domicilios').filter(x => diaDe(x.creado) === hoy());
      Object.assign(d, { id: uid(), num: hoyDoms.reduce((a, x) => Math.max(a, x.num || 0), 0) + 1, estado: 'Preparando', creado: Date.now(), domiciliario: null, pagado: false });
      const cid = 'D' + d.id.slice(-6); d.cuentaId = cid;
      DB.put('domicilios', d.id, d); DB.put('cuentas', cid, { id: cid, nombre: 'Domicilio #' + d.num, items: [], abierta: Date.now(), atiende: null, domId: d.id });
      cerrar(); APP.lugar = cid; ir('vender');
    };
  });
}
VISTAS.domicilios = function () {
  const v = $('#v-domicilios'), mio = puede('misDomicilios');
  APP.filtroDom = mio ? 'mios' : (APP.filtroDom || 'todos');
  let l = DB.all('domicilios').filter(d => !d.cerrado || diaDe(d.creado) === hoy()).sort((a, b) => b.creado - a.creado);
  if (APP.filtroDom === 'mios') l = l.filter(d => d.domiciliario === APP.yo.id);
  const domis = personal().filter(p => p.rol === 'domiciliario' && p.activo !== false);
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Domicilios</h2><span class="sp"></span>${mio ? '' : `<div class="tabs" style="margin:0"><button data-f="todos" class="${APP.filtroDom === 'todos' ? 'on' : ''}">Todos</button><button data-f="mios" class="${APP.filtroDom === 'mios' ? 'on' : ''}">Míos</button></div><button class="pri" data-nuevo>+ Domicilio</button>`}</div>
    <div class="grid2" style="margin-top:12px">${l.map(d => { const cu = DB.get('cuentas', d.cuentaId), t = cu ? totales(cu) : null;
      return `<div class="card" style="${d.cerrado ? 'opacity:.55' : ''}"><div class="row"><b class="serif" style="font-size:22px">#${d.num}</b><span class="pill">${esc(d.canal)}</span><span class="pill ${d.estado === 'Entregado' ? 'ok' : 'warn'}">${esc(d.estado)}</span>${d.pagado ? '<span class="pill ok">Pagado</span>' : ''}${d.cancelado ? '<span class="pill bad">Cancelado</span>' : ''}</div>
      <p style="margin:6px 0"><b>${esc(d.cliente || 'Sin nombre')}</b> · ${esc(d.tel)}<br>${esc(d.dir)}${d.ind ? '<br><span class="muted">' + esc(d.ind) + '</span>' : ''}</p>
      <p class="muted" style="margin:0">Domicilio ${fmt(d.valor)}${t ? ' · cuenta ' + fmt(t.total) + ' · ' + t.n + ' prod' : ''} · ${horaCorta(d.creado)}</p>
      ${!mio ? `<label>Domiciliario</label><select data-domi="${d.id}"><option value="">Sin asignar</option>${domis.map(p => `<option value="${p.id}" ${d.domiciliario === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select>` : ''}
      <div class="row" style="margin-top:8px;gap:6px">${ESTADOS.map(s => `<button data-est="${s}" data-id="${d.id}" class="${d.estado === s ? 'pri' : ''}" style="min-height:38px;padding:4px 10px">${s}</button>`).join('')}</div>
      <div class="row" style="margin-top:6px;gap:6px"><a class="pill" style="padding:8px 12px" target="_blank" rel="noopener" href="${esc(waLink(d.tel, 'Hola ' + (d.cliente || '') + ', te escribimos de ' + cfg().nombre + ' sobre tu domicilio #' + d.num + '.'))}">WhatsApp</a>
        <a class="pill" style="padding:8px 12px" href="tel:${esc(String(d.tel).replace(/[^\d+]/g, ''))}">Llamar ${esc(d.tel)}</a><a class="pill" style="padding:8px 12px" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.dir)}">Mapa</a>
        ${!mio && cu ? `<span class="sp"></span><button data-ircuenta="${esc(d.cuentaId)}" style="min-height:38px">Ir a la cuenta</button>` : ''}${!mio && !d.cerrado ? `<button class="ghost" data-editar="${d.id}" style="min-height:38px">Editar</button>` : ''}</div></div>`; }).join('') || '<p class="muted">No hay domicilios hoy.</p>'}</div>`;
  v.onclick = e => {
    const g = s => e.target.closest(s); let b;
    if (g('[data-nuevo]')) return nuevoDomicilio();
    if ((b = g('[data-f]'))) { APP.filtroDom = b.dataset.f; return render(); }
    if ((b = g('[data-est]'))) { const d = DB.get('domicilios', b.dataset.id); DB.patch('domicilios', d.id, { estado: b.dataset.est, ['t_' + b.dataset.est.replace(/\W/g, '')]: Date.now(), cerrado: b.dataset.est === 'Entregado' && !!d.pagado }); return; }
    if ((b = g('[data-ircuenta]'))) { APP.lugar = b.dataset.ircuenta; return ir('vender'); }
    if ((b = g('[data-editar]'))) return nuevoDomicilio(JSON.parse(JSON.stringify(DB.get('domicilios', b.dataset.editar))));
  };
  v.onchange = e => { const s = e.target.closest('[data-domi]'); if (s) DB.patch('domicilios', s.dataset.domi, { domiciliario: s.value || null }); };
};
