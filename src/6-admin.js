/* ================= ventas ================= */
VISTAS.ventas = async function () {
  const v = $('#v-ventas'); APP.diaVentas = APP.diaVentas || hoy();
  const d = APP.diaVentas;
  let l;
  if (d === hoy() || DB.modo === 'local') l = DB.all('ventas').filter(x => x.dia === d);
  else { l = cacheDia(d); if (!l) { v.innerHTML = '<p class="muted">Cargando ventas…</p>'; const r = await DB.rango('ventas', inicioDia(new Date(d + 'T00:00').getTime()), inicioDia(new Date(d + 'T00:00').getTime()) + 864e5 - 1); guardarCacheDia(d, r); l = r; } }
  l = l.sort((a, b) => b.fecha - a.fecha);
  const ok = l.filter(x => !x.anulada && x.tipo === 'venta');
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Ventas</h2><span class="sp"></span><input type="date" id="vDia" value="${d}" style="width:auto"></div>
    <p class="muted">${ok.length} ventas · ${fmt(ok.reduce((a, x) => a + x.base, 0))} en consumo · ${fmt(ok.reduce((a, x) => a + x.serv, 0))} de servicio</p>
    <div class="card scroll"><table class="stack"><tr><th>Número</th><th>Hora</th><th>Lugar</th><th>Atendió</th><th>Pago</th><th class="r">Total</th><th></th></tr>
    ${l.map(x => `<tr style="${x.anulada ? 'opacity:.45' : ''}"><td>${esc(x.tipo === 'venta' ? numVenta(x) : x.tipo === 'cortesia' ? 'Cortesía' : 'Empleado')}</td><td>${horaCorta(x.fecha)}</td><td>${esc(x.lugarNom)}</td><td>${esc(x.atiendeNom)}</td><td class="muted">${esc(x.pagos.map(p => p.m).join(' + ') || x.motivo)}</td><td class="r money">${fmt(x.tipo === 'venta' ? x.total : x.costo)}${x.anulada ? ' <span class="pill bad">anulada</span>' : ''}</td><td class="r"><button class="ghost" data-ver="${x.id}">Ver</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sin ventas este día.</td></tr>'}</table></div>`;
  $('#vDia').onchange = e => { APP.diaVentas = e.target.value || hoy(); render(); };
  v.onclick = e => { const b = e.target.closest('[data-ver]'); if (b) verVenta(l.find(x => x.id === b.dataset.ver)); };
};
function cacheDia(d) { try { return JSON.parse(localStorage.getItem('pos031_dia_' + d)); } catch (e) { return null; } }
function guardarCacheDia(d, l) { if (d < hoy()) try { localStorage.setItem('pos031_dia_' + d, JSON.stringify(l)); } catch (e) {} }
function verVenta(x) {
  abrir(`<h3>${esc(x.tipo === 'venta' ? numVenta(x) : x.tipo === 'cortesia' ? 'Cortesía' : 'Consumo de empleado')}</h3><p class="muted" style="margin-top:0">${hora(x.fecha)} · ${esc(x.lugarNom)} · atendió ${esc(x.atiendeNom)} · cobró ${esc(x.cajeroNom)}</p>
    <table>${x.items.map(i => `<tr><td>${i.cant}× ${esc(i.nombre)} <span class="muted">${esc(i.presNom || '')}</span>${i.opts?.length ? '<br><span class="muted">' + esc(i.opts.map(o => o.n).join(', ')) + '</span>' : ''}</td><td class="r money">${fmt(i.precio * i.cant)}</td></tr>`).join('')}
    ${x.desc ? `<tr><td>Descuento ${esc(x.descMot)}</td><td class="r money">−${fmt(x.desc)}</td></tr>` : ''}<tr><td>Servicio</td><td class="r money">${fmt(x.serv)}</td></tr>${x.dom ? `<tr><td>Domicilio</td><td class="r money">${fmt(x.dom.valor)}</td></tr>` : ''}
    <tr><td><b>Total</b></td><td class="r money"><b>${fmt(x.total)}</b></td></tr><tr><td class="muted">Costo</td><td class="r money muted">${fmt(x.costo)}</td></tr></table>
    ${x.anulada ? `<p class="pill bad">Anulada: ${esc(x.anulMotivo)} (${esc(x.anulPor)})</p>` : ''}
    <div class="row" style="margin-top:14px"><button type="button" data-p>Reimprimir</button>${!x.anulada ? '<button type="button" class="danger" data-an>Anular</button>' : ''}<span class="sp"></span><button type="button" class="pri" data-x>Cerrar</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar; f.querySelector('[data-p]').onclick = () => imprimirComprobante(x);
    const an = f.querySelector('[data-an]'); if (an) an.onclick = () => anularVenta(x);
  });
}
function anularVenta(x) {
  abrir(`<h3>Anular ${esc(numVenta(x))}</h3><p class="muted">Los productos vuelven al inventario y la venta sale de las estadísticas.</p><label for="am">Motivo</label><input id="am">` + botonesPie('Anular venta'), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      const m = f.querySelector('#am').value.trim(); if (!m) return toast('Escribe el motivo');
      DB.patch('ventas', x.id, { anulada: true, anulMotivo: m, anulPor: APP.yo.nombre, anulFecha: Date.now() });
      mover(x.items, 1); DB.inc('dias', x.dia, deltasDia(x, -1));
      const caja = cajaAbierta(); if (caja && caja.id === x.cajaId && x.tipo === 'venta') { const d = { n: -1, serv: -x.serv, pagos: {} }; x.pagos.forEach(p => d.pagos[p.m] = (d.pagos[p.m] || 0) - p.v); if (x.dom) { d.domEfe = -x.dom.valor; d.domPor = { [x.dom.domiciliario || 'sin']: -x.dom.valor }; } DB.inc('caja', 'actual', { tot: d }); }
      try { localStorage.removeItem('pos031_dia_' + x.dia); } catch (e) {}
      cerrar(); toast('Venta anulada'); render();
    };
  });
}

/* ================= estadísticas (leen 1 documento por día) ================= */
VISTAS.estadisticas = async function () {
  const v = $('#v-estadisticas');
  APP.eDesde = APP.eDesde || hoy().slice(0, 8) + '01'; APP.eHasta = APP.eHasta || hoy();
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Estadísticas</h2><span class="sp"></span><input type="date" id="eD" value="${APP.eDesde}" style="width:auto"><input type="date" id="eH" value="${APP.eHasta}" style="width:auto"></div><div id="eBody"><p class="muted">Calculando…</p></div>`;
  $('#eD').onchange = e => { APP.eDesde = e.target.value; render(); }; $('#eH').onchange = e => { APP.eHasta = e.target.value; render(); };
  const key = APP.eDesde + APP.eHasta; let dias;
  if (APP.eCache && APP.eCache.key === key && Date.now() - APP.eCache.t < 60000 && DB.modo === 'nube') dias = APP.eCache.dias; // no releer en cada cambio
  else { try { dias = await DB.rango('dias', APP.eDesde, APP.eHasta); APP.eCache = { key, t: Date.now(), dias }; } catch (e) { $('#eBody').innerHTML = '<p class="muted">No se pudo leer. ¿Hay internet?</p>'; return; } }
  if (APP.vista !== 'estadisticas') return;
  const T = { n: 0, ventas: 0, serv: 0, desc: 0, costo: 0, pagos: {}, cats: {}, gente: {}, horas: {}, prods: {}, cort: { n: 0, costo: 0, v: 0 }, doms: { n: 0, valor: 0, rappi: 0 }, anul: { n: 0, v: 0 } };
  const sum = (a, b) => { for (const k in b) { if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else if (b[k] && typeof b[k] === 'object') sum(a[k] = a[k] || {}, b[k]); else a[k] = b[k]; } };
  dias.forEach(d => sum(T, d));
  const util = T.ventas - T.costo, margen = T.ventas ? util / T.ventas * 100 : 0, rappiCom = T.doms.rappi * cfg().domicilios.rappiCom / 100;
  const barras = (obj, f = x => x, nom = k => k) => { const e = Object.entries(obj).map(([k, x]) => [nom(k, x), f(x)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); const mx = Math.max(1, ...e.map(x => x[1])); return e.length ? `<div class="bars">${e.map(([k, x]) => `<div style="margin:6px 0"><div class="row"><span>${esc(k)}</span><span class="sp"></span><b class="money">${fmt(x)}</b></div><div class="b"><i style="width:${x / mx * 100}%"></i></div></div>`).join('')}</div>` : '<p class="muted">Sin datos</p>'; };
  const horas = Array.from({ length: 24 }, (_, h) => pad2(h)).filter(h => T.horas[h]);
  const top = Object.values(T.prods).filter(p => p.q > 0).sort((a, b) => b.v - a.v).slice(0, 15);
  $('#eBody').innerHTML = `<div class="grid2" style="margin-top:12px">${[['Ventas (consumo)', fmt(T.ventas)], ['Costo', fmt(T.costo)], ['Utilidad', fmt(util)], ['Margen', margen.toFixed(1) + '%'], ['Cuentas cobradas', T.n], ['Ticket promedio', fmt(T.n ? T.ventas / T.n : 0)], ['Servicio recaudado', fmt(T.serv)], ['Descuentos', fmt(T.desc)]].map(([k, x]) => `<div class="card"><div class="muted" style="font-size:13px">${k}</div><div class="kpi money">${x}</div></div>`).join('')}</div>
    <div class="grid2" style="margin-top:12px"><div class="card"><b>Por método de pago</b>${barras(T.pagos)}</div><div class="card"><b>Por categoría</b>${barras(T.cats)}</div>
      <div class="card"><b>Por persona que atendió</b>${barras(T.gente, x => x.v, (k, x) => x.nom)}</div>
      <div class="card"><b>Por hora</b>${horas.length ? `<div class="bars">${horas.map(h => `<div class="row" style="margin:3px 0"><span style="width:44px">${h}:00</span><div class="b" style="flex:1"><i style="width:${T.horas[h] / Math.max(...horas.map(x => T.horas[x])) * 100}%"></i></div><span class="money" style="width:90px;text-align:right">${fmt(T.horas[h])}</span></div>`).join('')}</div>` : '<p class="muted">Sin datos</p>'}</div></div>
    <div class="card scroll" style="margin-top:12px"><b>Productos más vendidos</b><table class="stack"><tr><th>Producto</th><th class="r">Cant.</th><th class="r">Ventas</th><th class="r">Utilidad</th><th class="r">Margen</th></tr>${top.map(p => `<tr><td>${esc(p.nom)}</td><td class="r">${p.q}</td><td class="r money">${fmt(p.v)}</td><td class="r money">${fmt(p.v - p.c)}</td><td class="r">${p.v ? ((p.v - p.c) / p.v * 100).toFixed(0) : 0}%</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sin datos</td></tr>'}</table></div>
    <div class="grid2" style="margin-top:12px"><div class="card"><b>Cortesías y consumo de empleados</b><p class="kpi money">${fmt(T.cort.costo)}</p><p class="muted">${T.cort.n} registros · costo (valor de carta ${fmt(T.cort.v)})</p></div>
      <div class="card"><b>Domicilios</b><p class="kpi">${T.doms.n}</p><p class="muted">${fmt(T.doms.valor)} pagado a domiciliarios${T.doms.rappi ? ` · ventas Rappi ${fmt(T.doms.rappi)} · comisión estimada ${fmt(rappiCom)}` : ''}</p></div>
      <div class="card"><b>Anulaciones</b><p class="kpi">${T.anul.n}</p><p class="muted">${fmt(T.anul.v)} anulados</p></div></div>
    <p class="muted" style="font-size:13px">Leído de ${dias.length} resumen(es) diario(s).</p>`;
};

/* ================= productos ================= */
VISTAS.productos = function () {
  const v = $('#v-productos'), q = (APP.pBusca || '').toLowerCase(), cat = APP.pCat || 'Todas';
  const l = productos().filter(p => (cat === 'Todas' || p.cat === cat) && (!q || p.nombre.toLowerCase().includes(q)));
  const sinPrecio = productos().filter(p => p.activo !== false && (p.tipo === 'botella' ? !p.precios.trago || !p.precios.doble : !p.precios.unidad)).length;
  const cats = ['Todas', ...new Set(productos().map(p => p.cat))];
  const pc = x => x ? fmt(x) : '<span class="pill warn">—</span>';
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Productos</h2><span class="sp"></span><button data-imp>Importar JSON</button><button data-exp>Exportar JSON</button><button class="pri" data-nuevo>Nuevo producto</button></div>
    <div class="row" style="margin:10px 0"><select id="pCat" style="width:auto">${cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><input id="pBusca" placeholder="Buscar" value="${esc(APP.pBusca || '')}" style="flex:1"></div>
    ${sinPrecio ? `<p class="muted">${sinPrecio} productos activos no tienen todos sus precios (tragos, dobles, cócteles o cafés).</p>` : ''}
    <div class="card scroll"><table class="stack"><tr><th>Producto</th><th class="r">Trago</th><th class="r">Doble</th><th class="r">Media</th><th class="r">Botella / precio</th><th class="r">Costo</th><th class="r">Margen</th><th>Estado</th><th></th></tr>
    ${l.map(p => { const pv = p.tipo === 'botella' ? p.precios.botella : p.precios.unidad, cs = costoDe(p, p.tipo === 'botella' ? 'botella' : 'unidad'), m = pv ? (pv - cs) / pv * 100 : 0;
      return `<tr><td>${esc(p.nombre)}<br><span class="muted" style="font-size:12px">${esc(p.cat)}${p.nota ? ' · ' + esc(p.nota) : ''}</span></td>${p.tipo === 'botella' ? `<td class="r">${pc(p.precios.trago)}</td><td class="r">${pc(p.precios.doble)}</td><td class="r">${p.precios.media ? fmt(p.precios.media) : ''}</td>` : '<td></td><td></td><td></td>'}<td class="r">${pc(pv)}</td><td class="r money">${cs ? fmt(cs) : ''}</td><td class="r">${pv && cs ? m.toFixed(0) + '%' : ''}</td><td>${p.activo !== false ? '<span class="pill ok">Activo</span>' : '<span class="pill">Inactivo</span>'}</td><td class="r"><button data-ed="${p.id}">Editar</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No hay productos. Importa el archivo productos-031.json.</td></tr>'}</table></div>
    <input type="file" id="fImp" accept=".json,application/json" hidden>`;
  const b = $('#pBusca'); b.oninput = () => { APP.pBusca = b.value; const p = b.selectionStart; render(); requestAnimationFrame(() => { const n = $('#pBusca'); n.focus(); n.setSelectionRange(p, p); }); };
  $('#pCat').onchange = e => { APP.pCat = e.target.value; render(); };
  $('#fImp').onchange = importarProductos;
  v.onclick = e => { const g = s => e.target.closest(s); let x;
    if (g('[data-nuevo]')) return editarProducto(null);
    if ((x = g('[data-ed]'))) return editarProducto(prod(x.dataset.ed));
    if (g('[data-imp]')) return $('#fImp').click();
    if (g('[data-exp]')) return descargar('productos-031-' + hoy() + '.json', JSON.stringify({ productos: productos() }, null, 1));
  };
};
function descargar(nombre, txt, tipo = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
async function importarProductos(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let data; try { data = JSON.parse(await f.text()); } catch (x) { return toast('Ese archivo no es un JSON válido'); }
  const lista = Array.isArray(data) ? data : data.productos; if (!Array.isArray(lista)) return toast('El archivo no tiene una lista de productos');
  const porNombre = new Map(productos().map(p => [p.nombre.toLowerCase(), p]));
  abrir(`<h3>Importar ${lista.length} productos</h3><p class="muted">Puedes sumar estos productos a la carta actual (los que tengan el mismo nombre se actualizan), o reemplazar toda la carta: los productos que no estén en el archivo se borran. Las ventas pasadas no cambian.</p>
    <div class="row" style="margin-top:14px"><button type="button" data-x>Cancelar</button><span class="sp"></span><button type="button" data-sumar>Sumar a la carta</button><button type="button" class="pri" data-reemplazar>Reemplazar toda la carta</button></div>`, f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-sumar]').onclick = () => { cerrar(); hacerImport(false); };
    f.querySelector('[data-reemplazar]').onclick = () => { cerrar(); hacerImport(true); };
  });
  function hacerImport(reemplazar) {
    const ids = {}; // las recetas del archivo usan el nombre del ingrediente
    lista.forEach(x => { const ex = porNombre.get(String(x.nombre).toLowerCase()); ids[x.nombre] = ex ? ex.id : (x.id || uid()); });
    lista.forEach(x => {
      const ex = porNombre.get(String(x.nombre).toLowerCase()), id = ids[x.nombre];
      const p = Object.assign({ tipo: 'botella', ml: 750, precios: {}, costo: 0, inv: true, stockMl: 0, stock: 0, activo: true, opciones: [], receta: [] }, ex || {}, x, { id });
      p.precios = Object.assign({ trago: 0, doble: 0, media: 0, botella: 0, unidad: 0 }, x.precios || {});
      p.receta = (x.receta || []).map(r => ({ ...r, id: r.id && prod(r.id) ? r.id : ids[r.nombre] || r.id })).filter(r => r.id);
      if (ex) { p.stockMl = ex.stockMl || 0; p.stock = ex.stock || 0; }
      DB.put('productos', id, p);
    });
    let borrados = 0;
    if (reemplazar) { const quedan = new Set(Object.values(ids)); productos().forEach(p => { if (!quedan.has(p.id)) { DB.del('productos', p.id); borrados++; } }); }
    APP.catAct = 'Todos';
    toast(lista.length + ' productos importados' + (borrados ? ` · ${borrados} borrados` : ''));
  }
}
function editarProducto(p0) {
  const nuevo = !p0;
  const p = p0 ? JSON.parse(JSON.stringify(p0)) : { id: uid(), nombre: '', cat: 'Whisky', tipo: 'botella', ml: 750, precios: { trago: 0, doble: 0, media: 0, botella: 0, unidad: 0 }, costo: 0, inv: true, stockMl: 0, stock: 0, min: 1, receta: [], opciones: [], activo: true, nota: '' };
  p.opciones = p.opciones || []; p.receta = p.receta || [];
  const ingr = productos().filter(x => x.tipo !== 'preparado' && x.id !== p.id);
  const opcTxt = () => p.opciones.map(g => `${g.n}${g.oblig ? ' *' : ''}${g.multi ? ' (varias)' : ''}: ${g.items.map(o => o.n + (o.extra ? ' +' + o.extra : '')).join(', ')}`).join('\n');
  const html = () => `<h3>${nuevo ? 'Nuevo producto' : esc(p.nombre)}</h3>
    <label for="xn">Nombre</label><input id="xn" value="${esc(p.nombre)}">
    <div class="row"><div style="flex:1"><label for="xc">Categoría</label><input id="xc" list="lcats" value="${esc(p.cat)}"><datalist id="lcats">${CATS.map(c => `<option>${c}</option>`).join('')}</datalist></div>
      <div style="flex:1"><label for="xt">Tipo</label><select id="xt"><option value="botella" ${p.tipo === 'botella' ? 'selected' : ''}>Licor en botella</option><option value="unidad" ${p.tipo === 'unidad' ? 'selected' : ''}>Unidad (cerveza, soda)</option><option value="preparado" ${p.tipo === 'preparado' ? 'selected' : ''}>Cóctel, café o comida</option></select></div></div>
    ${p.tipo === 'botella' ? `<div class="row"><div style="flex:1"><label>Trago</label><input id="xtr" type="number" inputmode="numeric" value="${p.precios.trago || ''}"></div><div style="flex:1"><label>Doble</label><input id="xdo" type="number" inputmode="numeric" value="${p.precios.doble || ''}"></div><div style="flex:1"><label>Media</label><input id="xme" type="number" inputmode="numeric" value="${p.precios.media || ''}" placeholder="no venden"></div><div style="flex:1"><label>Botella</label><input id="xbo" type="number" inputmode="numeric" value="${p.precios.botella || ''}"></div></div>
      <div class="row"><div style="flex:1"><label>Costo de la botella</label><input id="xco" type="number" inputmode="numeric" value="${p.costo || ''}"></div><div style="flex:1"><label>Tamaño (ml)</label><input id="xml" type="number" inputmode="numeric" value="${p.ml}"></div></div>`
    : `<div class="row"><div style="flex:1"><label>Precio</label><input id="xun" type="number" inputmode="numeric" value="${p.precios.unidad || ''}"></div><div style="flex:1"><label>Costo${p.tipo === 'preparado' ? ' (vacío: se calcula de la receta)' : ''}</label><input id="xco" type="number" inputmode="numeric" value="${p.costo || ''}"></div></div>`}
    <p class="muted" id="xmar" style="font-size:13px"></p>
    ${p.tipo !== 'preparado' ? `<div class="row"><label class="row" style="gap:6px;margin:8px 0"><input type="checkbox" id="xinv" ${p.inv !== false ? 'checked' : ''}> Llevar inventario</label><span class="sp"></span><div style="width:180px"><label>Avisar con menos de (${p.tipo === 'botella' ? 'botellas' : 'unidades'})</label><input id="xmin" type="number" min="0" value="${p.min ?? (p.tipo === 'botella' ? 1 : 6)}"></div></div>`
    : `<label>Receta (descuenta inventario por cada uno)</label>${p.receta.map((r, k) => { const q = prod(r.id); return `<div class="row" style="margin-top:6px"><select data-ri="${k}" style="flex:2">${ingr.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select><input data-rq="${k}" type="number" min="0" value="${r.ml || r.u || 0}" style="flex:1"><span class="muted">${q?.tipo === 'unidad' ? 'und' : 'ml'}</span><button type="button" class="ghost" data-rx="${k}">✕</button></div>`; }).join('')}<button type="button" class="ghost" data-radd style="margin-top:6px" ${ingr.length ? '' : 'disabled'}>+ Ingrediente</button>`}
    <label for="xop">Especificaciones (una por línea: <i>Grupo *: Opción, Opción +5500</i> · * = obligatorio · "(varias)" = puede elegir varias)</label><textarea id="xop" rows="3" placeholder="Hielo: Con hielo, Sin hielo&#10;Mezclador (varias): Soda, Tónica +5500">${esc(opcTxt())}</textarea>
    <label for="xfo">Foto (opcional)</label><div class="row">${p.foto ? `<img src="${esc(p.foto)}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:6px"><button type="button" class="ghost" data-sinfoto>Quitar foto</button>` : ''}<input id="xfo" type="file" accept="image/*" style="flex:1"></div>
    <label for="xno">Nota interna</label><input id="xno" value="${esc(p.nota || '')}">
    <label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="xac" ${p.activo !== false ? 'checked' : ''}> Activo (aparece para vender)</label>` + botonesPie('Guardar', nuevo ? '' : '<button type="button" class="danger" data-del>Eliminar</button>');
  const leer = f => { const g = s => f.querySelector(s), n = s => num(g(s)?.value);
    p.nombre = g('#xn').value.trim(); p.cat = g('#xc').value.trim() || 'Otros'; p.nota = g('#xno').value.trim(); p.activo = g('#xac').checked; p.costo = n('#xco');
    if (p.tipo === 'botella') { p.precios.trago = n('#xtr'); p.precios.doble = n('#xdo'); p.precios.media = n('#xme'); p.precios.botella = n('#xbo'); p.ml = n('#xml') || 750; } else p.precios.unidad = n('#xun');
    if (g('#xinv')) { p.inv = g('#xinv').checked; p.min = n('#xmin'); }
    f.querySelectorAll('[data-ri]').forEach(s => { const k = +s.dataset.ri, q = n(`[data-rq="${k}"]`), t = prod(s.value)?.tipo; p.receta[k] = t === 'unidad' ? { id: s.value, u: q } : { id: s.value, ml: q }; });
    p.opciones = g('#xop').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(':'); if (i < 0) return null; let n0 = l.slice(0, i).trim(); const oblig = n0.includes('*'), multi = /\(varias\)/i.test(n0); n0 = n0.replace('*', '').replace(/\(varias\)/i, '').trim();
      return { n: n0, oblig, multi, items: l.slice(i + 1).split(',').map(o => o.trim()).filter(Boolean).map(o => { const m = o.match(/^(.*?)\s*\+\s*\$?([\d.]+)$/); return m ? { n: m[1].trim(), extra: num(m[2]) } : { n: o, extra: 0 }; }) }; }).filter(g => g && g.items.length);
  };
  const margenTxt = f => { leer(f); const pv = p.tipo === 'botella' ? p.precios.botella : p.precios.unidad, cs = costoDe(p, p.tipo === 'botella' ? 'botella' : 'unidad'); f.querySelector('#xmar').textContent = pv && cs ? `Utilidad ${fmt(pv - cs)} · margen ${((pv - cs) / pv * 100).toFixed(0)}%${p.tipo === 'botella' && p.precios.trago ? ` · trago: costo ${fmt(costoDe(p, 'trago'))}, margen ${((p.precios.trago - costoDe(p, 'trago')) / p.precios.trago * 100).toFixed(0)}%` : ''}` : ''; };
  const bind = f => {
    margenTxt(f); f.oninput = () => margenTxt(f);
    f.querySelector('#xt').onchange = e => { leer(f); p.tipo = e.target.value; abrir(html(), bind); };
    const ra = f.querySelector('[data-radd]'); if (ra) ra.onclick = () => { leer(f); p.receta.push({ id: ingr[0].id, ml: 30 }); abrir(html(), bind); };
    f.querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { leer(f); p.receta.splice(+b.dataset.rx, 1); abrir(html(), bind); });
    f.querySelectorAll('[data-ri]').forEach(s => s.onchange = () => { leer(f); abrir(html(), bind); });
    const sf = f.querySelector('[data-sinfoto]'); if (sf) sf.onclick = () => { leer(f); delete p.foto; abrir(html(), bind); };
    f.querySelector('#xfo').onchange = async e => { const file = e.target.files[0]; if (!file) return; leer(f); p.foto = await miniatura(file); abrir(html(), bind); };
    f.querySelector('[data-x]').onclick = cerrar;
    const del = f.querySelector('[data-del]'); if (del) del.onclick = () => confirmar(`Se elimina ${p.nombre}. Las ventas pasadas no cambian.`, () => DB.del('productos', p.id), 'Eliminar');
    f.querySelector('[data-ok]').onclick = () => { leer(f); if (!p.nombre) return toast('Escribe el nombre'); DB.put('productos', p.id, p); cerrar(); toast('Producto guardado'); };
  };
  abrir(html(), bind);
}
function miniatura(file) { // foto pequeña (máx 320 px) para no gastar Firebase
  return new Promise(ok => { const img = new Image(); img.onload = () => { const s = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .72)); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(file); });
}

/* ================= inventario ================= */
function stockTxt(p) {
  if (p.tipo === 'botella') { const t = p.stockMl || 0, a = Math.abs(t), b = Math.floor(a / p.ml), r = Math.round(a % p.ml); return (t < 0 ? '−' : '') + `${b} bot${r ? ' + ' + r + ' ml' : ''}`; }
  return (p.stock || 0) + ' und';
}
VISTAS.inventario = function () {
  const v = $('#v-inventario'), q = (APP.iBusca || '').toLowerCase(), adm = puede('inventario');
  const l = productos().filter(p => p.tipo !== 'preparado' && p.inv !== false && (!q || p.nombre.toLowerCase().includes(q)));
  const bajos = l.filter(p => quedan(p).txt).length;
  const movs = DB.all('movs').sort((a, b) => b.fecha - a.fecha).slice(0, 40);
  v.innerHTML = `<div class="row"><h2 style="font-size:28px">Inventario</h2><span class="sp"></span><input id="iBusca" placeholder="Buscar" value="${esc(APP.iBusca || '')}" style="width:220px"></div>
    <p class="muted">${bajos ? bajos + ' productos con poco o sin stock. ' : ''}Los licores se llevan en ml: cada trago, doble, media, botella o cóctel descuenta solo.</p>
    <div class="card scroll"><table class="stack"><tr><th>Producto</th><th>Stock</th><th>Aviso</th>${adm ? '<th class="r">Acciones</th>' : ''}</tr>
    ${l.map(p => { const qd = quedan(p); return `<tr><td>${esc(p.nombre)}${p.activo === false ? ' <span class="pill">inactivo</span>' : ''}<br><span class="muted" style="font-size:12px">${esc(p.cat)}</span></td><td class="money">${stockTxt(p)}</td><td>${qd.txt ? `<span class="pill ${qd.v <= 0 ? 'bad' : 'warn'}">${qd.txt}</span>` : '<span class="pill ok">Bien</span>'}</td>${adm ? `<td class="r"><button data-in="${p.id}">Entrada</button> <button class="ghost" data-co="${p.id}">Conteo</button></td>` : ''}</tr>`; }).join('') || '<tr><td colspan="4" class="muted">Sin productos con inventario.</td></tr>'}</table></div>
    ${adm ? `<h3 style="font-size:20px;margin:20px 0 8px">Movimientos</h3><div class="card scroll"><table class="stack"><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th>Quién</th><th>Nota</th></tr>${movs.map(m => `<tr><td>${hora(m.fecha)}</td><td>${esc(m.nom)}</td><td>${esc(m.txt)}</td><td>${esc(m.quien)}</td><td class="muted">${esc(m.nota)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sin movimientos.</td></tr>'}</table></div>` : ''}`;
  const b = $('#iBusca'); b.oninput = () => { APP.iBusca = b.value; const p = b.selectionStart; render(); requestAnimationFrame(() => { const n = $('#iBusca'); n.focus(); n.setSelectionRange(p, p); }); };
  v.onclick = e => { const x = e.target.closest('[data-in],[data-co]'); if (x) dlgStock(prod(x.dataset.in || x.dataset.co), !!x.dataset.in); };
};
function dlgStock(p, entrada) {
  const bot = p.tipo === 'botella';
  abrir(`<h3>${entrada ? 'Entrada' : 'Conteo'}: ${esc(p.nombre)}</h3><p class="muted">Ahora: ${stockTxt(p)}</p>
    ${bot ? `<label for="s1">${entrada ? 'Botellas que llegan' : 'Botellas cerradas contadas'}</label><input id="s1" type="number" inputmode="numeric" min="0" value="0">${entrada ? '' : `<label for="s2">Mililitros en la botella abierta (aprox.)</label><input id="s2" type="number" inputmode="numeric" min="0" max="${p.ml}" value="0">`}`
      : `<label for="s1">${entrada ? 'Unidades que llegan' : 'Unidades contadas'}</label><input id="s1" type="number" inputmode="numeric" min="0" value="0">`}
    <label for="sn">Nota (proveedor, factura, motivo)</label><input id="sn">` + botonesPie(), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = () => {
      const n = num(f.querySelector('#s1').value), ml = num(f.querySelector('#s2')?.value), nota = f.querySelector('#sn').value.trim(); let txt;
      if (bot) { if (entrada) { DB.inc('productos', p.id, { stockMl: n * p.ml }); txt = `+${n} botella(s)`; } else { const nuevo = n * p.ml + ml; DB.inc('productos', p.id, { stockMl: nuevo - (p.stockMl || 0) }); txt = `Conteo: ${stockTxt(p)} → ${stockTxt({ ...p, stockMl: nuevo })}`; } }
      else { if (entrada) { DB.inc('productos', p.id, { stock: n }); txt = `+${n} und`; } else { DB.inc('productos', p.id, { stock: n - (p.stock || 0) }); txt = `Conteo: ${p.stock || 0} → ${n} und`; } }
      DB.put('movs', uid(), { fecha: Date.now(), pid: p.id, nom: p.nombre, txt, quien: APP.yo.nombre, nota }); cerrar(); toast('Inventario actualizado');
    };
  });
}

/* ================= personal y turno ================= */
VISTAS.personal = function () {
  const v = $('#v-personal'), gente = personal(), t = turnoHoy(), adm = esAdmin();
  v.innerHTML = `<h2 style="font-size:28px">Turno de hoy</h2><p class="muted">Marca quién está trabajando hoy (${new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}). Solo ellos aparecen para atender pedidos.</p>
    <div class="opts">${gente.filter(p => p.activo !== false).map(p => `<button type="button" data-t="${p.id}" class="${t.includes(p.id) ? 'sel' : ''}"><b>${esc(p.nombre)}</b><span class="${t.includes(p.id) ? '' : 'muted'}">${ROLES[p.rol]?.n || ''}${t.includes(p.id) ? ' · de turno' : ''}</span></button>`).join('')}</div>
    ${adm ? `<div class="row" style="margin-top:26px"><h2 style="font-size:28px">Personal</h2><span class="sp"></span><button class="pri" data-agregar>Agregar persona</button></div>
    <div class="card scroll" style="margin-top:10px"><table class="stack"><tr><th>Nombre</th><th>Rol</th><th>Estado</th><th></th></tr>${gente.map(p => `<tr><td>${esc(p.nombre)}</td><td>${ROLES[p.rol]?.n || p.rol}</td><td>${p.activo !== false ? '<span class="pill ok">Activo</span>' : '<span class="pill">Inactivo</span>'}</td><td class="r"><button data-ed="${p.id}">Editar</button></td></tr>`).join('')}</table></div>` : ''}`;
  v.onclick = e => { const g = s => e.target.closest(s); let b;
    if ((b = g('[data-t]'))) { const d = DB.get('config', 'personal'); const ids = turnoHoy().slice(); const i = ids.indexOf(b.dataset.t); i >= 0 ? ids.splice(i, 1) : ids.push(b.dataset.t); DB.patch('config', 'personal', { turno: { dia: hoy(), ids } }); return; }
    if (g('[data-agregar]')) return editarPersona(null);
    if ((b = g('[data-ed]'))) return editarPersona(persona(b.dataset.ed));
  };
};
function editarPersona(p0) {
  abrir(`<h3>${p0 ? 'Editar ' + esc(p0.nombre) : 'Agregar persona'}</h3><label for="gn">Nombre</label><input id="gn" value="${esc(p0?.nombre || '')}" maxlength="30">
    <label for="gr">Rol</label><select id="gr">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${p0?.rol === k ? 'selected' : ''}>${r.n}</option>`).join('')}</select>
    <label for="gp">${p0 ? 'Nuevo PIN (vacío para no cambiarlo)' : 'PIN de 4 dígitos'}</label><input id="gp" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password">
    ${p0 ? `<label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="ga" ${p0.activo !== false ? 'checked' : ''}> Activo</label>` : ''}<p class="muted" id="ge" style="color:var(--bad)"></p>` + botonesPie(), f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelector('[data-ok]').onclick = async () => {
      const n = f.querySelector('#gn').value.trim(), r = f.querySelector('#gr').value, pin = f.querySelector('#gp').value;
      if (!n) return f.querySelector('#ge').textContent = 'Escribe el nombre';
      if ((!p0 || pin) && !/^\d{4}$/.test(pin)) return f.querySelector('#ge').textContent = 'El PIN debe tener 4 números';
      const gente = personal().map(x => ({ ...x }));
      if (p0) { const x = gente.find(y => y.id === p0.id); if (x.rol === 'admin' && r !== 'admin' && gente.filter(y => y.rol === 'admin' && y.activo !== false).length < 2) return f.querySelector('#ge').textContent = 'Debe quedar al menos un administrador';
        x.nombre = n; x.rol = r; x.activo = f.querySelector('#ga').checked; if (pin) { x.sal = uid(); x.hash = await hashPin(pin, x.sal); } if (APP.yo.id === x.id) APP.yo = x; }
      else gente.push(await crearPersona(n, r, pin));
      DB.patch('config', 'personal', { gente }); cerrar(); toast('Guardado');
    };
  });
}

/* ================= ajustes ================= */
VISTAS.ajustes = function () {
  const v = $('#v-ajustes'), c = cfg();
  v.innerHTML = `<h2 style="font-size:28px">Ajustes</h2><form id="fAj"><div class="grid2" style="margin-top:12px">
    <div class="card"><b>Negocio y comprobante</b><label for="a1">Nombre</label><input id="a1" value="${esc(c.nombre)}"><label for="a2">Dirección</label><input id="a2" value="${esc(c.dir)}">
      <label for="a3">NIT (vacío por ahora)</label><input id="a3" value="${esc(c.nit)}"><label for="a4">Prefijo del consecutivo</label><input id="a4" value="${esc(c.prefijo)}" maxlength="6"><label for="a5">Pie del comprobante</label><input id="a5" value="${esc(c.pie)}"></div>
    <div class="card"><b>Salón</b><label for="b1">Número de mesas</label><input id="b1" type="number" min="0" max="60" value="${c.mesas}"><label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="b2" ${c.barra ? 'checked' : ''}> Mostrar la Barra como lugar de venta</label>
      <label for="b3">Servicio voluntario (%)</label><input id="b3" type="number" min="0" max="30" value="${c.servicio}"><label for="b4">ml por trago</label><input id="b4" type="number" min="1" value="${c.mlTrago}"><label for="b5">ml por doble</label><input id="b5" type="number" min="1" value="${c.mlDoble}"></div>
    <div class="card"><b>Inventario</b><label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="i1" ${c.inventario ? 'checked' : ''}> Usar inventario (descuenta al vender y avisa "Agotado")</label><p class="muted" style="font-size:13px">Apagado: se vende todo sin control de existencias.</p></div>
    <div class="card"><b>Administrador</b><label for="c1">WhatsApp del administrador (para enviar el cuadre)</label><input id="c1" inputmode="tel" value="${esc(c.wa)}" placeholder="3001234567"></div>
    <div class="card"><b>Domicilios</b><label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="d1" ${c.domicilios.on ? 'checked' : ''}> Activar domicilios</label>
      <label for="d2">Valor del domicilio por defecto</label><input id="d2" type="number" min="0" value="${c.domicilios.valor}"><label for="d3">Comisión de Rappi (%)</label><input id="d3" type="number" min="0" max="60" value="${c.domicilios.rappiCom}"></div>
  </div><button class="pri" style="margin-top:14px;min-width:200px">Guardar ajustes</button></form>
  <h3 style="font-size:20px;margin:24px 0 8px">Qué puede hacer cada rol</h3><div class="card scroll"><table class="stack"><tr><th>Acción</th>${Object.values(ROLES).map(r => `<th>${r.n}</th>`).join('')}</tr>${TABLA_ROLES.map(([a, q]) => `<tr><td>${esc(a)}</td>${Object.keys(ROLES).map(k => `<td>${q.split(' ').includes(k) || (k === 'admin' && q.startsWith('admin')) ? '✓' : q.includes('PIN') && k !== 'domiciliario' ? 'con PIN' : ''}</td>`).join('')}</tr>`).join('')}</table></div>
  <h3 style="font-size:20px;margin:24px 0 8px">Este equipo</h3><div class="card"><p class="muted" style="margin-top:0">${DB.modo === 'nube' ? 'Conectado a Firebase como ' + esc(DB.usuarioNube || '') : 'Modo solo este equipo (los datos no salen de aquí).'} · equipo ${DB.devId}</p>
    <div class="row">${DB.modo === 'nube' ? '<button data-desc>Desconectar este equipo</button>' : '<button data-conectar>Conectar a Firebase</button><button class="danger" data-borrar>Borrar datos de prueba</button>'}</div></div>`;
  $('#fAj').onsubmit = e => {
    e.preventDefault(); const g = s => $(s), n = s => num(g(s).value), antesDom = c.domicilios.on;
    DB.put('config', 'general', { ...c, nombre: g('#a1').value.trim() || '031', dir: g('#a2').value.trim(), nit: g('#a3').value.trim(), prefijo: g('#a4').value.trim() || '031', pie: g('#a5').value.trim(),
      mesas: Math.max(0, Math.min(60, n('#b1') | 0)), barra: g('#b2').checked, servicio: n('#b3'), mlTrago: n('#b4') || 30, mlDoble: n('#b5') || 60, wa: g('#c1').value.trim(), inventario: g('#i1').checked,
      domicilios: { on: g('#d1').checked, valor: n('#d2'), rappiCom: n('#d3') } });
    if (antesDom !== g('#d1').checked) escucharSegunRol();
    toast('Ajustes guardados');
  };
  v.onclick = e => {
    if (e.target.closest('[data-desc]')) confirmar('Este equipo deja de estar conectado. Para volver a usarlo hay que poner el correo y la clave del POS.', async () => { await DB.salirNube(); localStorage.removeItem('pos031_modo'); location.reload(); }, 'Desconectar');
    if (e.target.closest('[data-conectar]')) { localStorage.removeItem('pos031_modo'); location.reload(); }
    if (e.target.closest('[data-borrar]')) confirmar('Se borran todos los datos de prueba de este equipo (productos, ventas, personal). No afecta a Firebase.', () => { DB.borrarLocal(); Object.keys(localStorage).filter(k => k.startsWith('pos031_dia_') || k === 'pos031_prov').forEach(k => localStorage.removeItem(k)); location.reload(); }, 'Borrar todo');
  };
};

/* ================= inicio ================= */
arrancar();
