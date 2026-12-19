'use strict';
/* ================= POS 031 · base ================= */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => '$' + Math.round(n || 0).toLocaleString('es-CO');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad2 = n => String(n).padStart(2, '0');
const diaDe = ts => { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const hoy = () => diaDe(Date.now());
const inicioDia = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const hora = ts => new Date(ts).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
const horaCorta = ts => new Date(ts).toLocaleTimeString('es-CO', { timeStyle: 'short' });
const num = v => { const n = +String(v ?? '').replace(/[^\d.-]/g, ''); return isFinite(n) ? n : 0; };
const red100 = n => Math.round(n / 100) * 100;

let toastT;
function toast(msg, accion, fn) {
  const t = $('#toast'); $('#toastTxt').textContent = msg;
  const b = $('#toastBtn'); b.hidden = !accion; if (accion) { b.textContent = accion; b.onclick = () => { t.style.display = 'none'; fn(); }; }
  t.style.display = 'flex'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', accion ? 5000 : 2400);
}

/* ---------- diálogos ---------- */
const dlg = $('#dlg');
function abrir(html, bind, clase = '') {
  dlg.className = clase; $('#dlgBody').innerHTML = html; if (bind) bind($('#dlgBody'));
  if (!dlg.open) dlg.showModal();
  const f = $('#dlgBody').querySelector('[autofocus],input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select');
  if (f && !clase) setTimeout(() => f.focus(), 40);
}
const cerrar = () => { if (dlg.open) dlg.close(); };
$('#dlgBody').addEventListener('submit', e => e.preventDefault());
dlg.addEventListener('cancel', e => { if (dlg.dataset.fijo) e.preventDefault(); });
function confirmar(msg, ok, txt = 'Sí, continuar') {
  abrir(`<h3>¿Seguro?</h3><p>${esc(msg)}</p><div class="row"><span class="sp"></span><button type="button" data-x>Cancelar</button><button class="pri" data-ok>${esc(txt)}</button></div>`,
    f => { f.querySelector('[data-x]').onclick = cerrar; f.querySelector('[data-ok]').onclick = () => { cerrar(); ok(); }; });
}
const botonesPie = (ok = 'Guardar', extra = '') => `<div class="row" style="margin-top:14px">${extra}<span class="sp"></span><button type="button" data-x>Cancelar</button><button class="pri" data-ok>${ok}</button></div>`;

/* ---------- PIN con hash ---------- */
async function hashPin(pin, sal) {
  const data = new TextEncoder().encode(sal + ':' + pin + ':pos031');
  if (crypto.subtle) { const h = await crypto.subtle.digest('SHA-256', data); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) >>> 0; return 'x' + h.toString(16); // equipos sin crypto.subtle (http)
}
async function crearPersona(nombre, rol, pin) { const sal = uid(); return { id: uid(), nombre, rol, sal, hash: await hashPin(pin, sal), activo: true }; }
async function pinValido(p, pin) { return p && p.hash === await hashPin(pin, p.sal); }

/* ---------- roles ---------- */
const ROLES = {
  admin: { n: 'Administrador', puede: ['vender', 'cobrar', 'caja', 'domicilios', 'ventas', 'estadisticas', 'productos', 'inventario', 'personal', 'ajustes', 'turno', 'cuadre'] },
  cajero: { n: 'Cajero', puede: ['vender', 'cobrar', 'caja', 'domicilios', 'turno', 'inventarioVer'] },
  mesera: { n: 'Mesera', puede: ['vender', 'caja', 'domicilios'] },
  domiciliario: { n: 'Domiciliario', puede: ['misDomicilios'] }
};
const TABLA_ROLES = [
  ['Vender y tomar pedidos', 'admin cajero mesera'], ['Cobrar', 'admin cajero'], ['Abrir y cerrar caja (cierre ciego)', 'admin cajero mesera'],
  ['Ver cuadre de caja (vendido, esperado, diferencia)', 'admin'], ['Domicilios', 'admin cajero mesera'], ['Solo sus domicilios', 'domiciliario'],
  ['Marcar turno del día', 'admin cajero'], ['Ventas, anular y reimprimir', 'admin'], ['Estadísticas', 'admin'],
  ['Productos, precios y costos', 'admin'], ['Inventario (ver)', 'admin cajero'], ['Inventario (entradas y conteos)', 'admin'],
  ['Personal y ajustes', 'admin'], ['Cortesías y consumo de empleados', 'admin (los demás con PIN de un administrador)']
];

/* ---------- estado de la app ---------- */
const APP = { yo: null, vista: null, lugar: null, catAct: 'Todos', cuentaFull: false };
const CFG_DEF = {
  nombre: '031 Cero Tres Uno', sub: 'Misceláneo de Licores y Cafés', dir: 'Mall La Fe', nit: '', prefijo: '031', mesas: 10, barra: true,
  servicio: 10, pie: 'Gracias por visitarnos · @031_cerotresuno', wa: '', mlTrago: 30, mlDoble: 60,
  inventario: false, domicilios: { on: false, valor: 5000, rappiCom: 25 }, medios: ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Código QR']
};
const cfg = () => Object.assign({}, CFG_DEF, DB.get('config', 'general') || {});
const personal = () => (DB.get('config', 'personal') || {}).gente || [];
const turnoHoy = () => { const t = (DB.get('config', 'personal') || {}).turno; return t && t.dia === hoy() ? t.ids : []; };
const puede = p => APP.yo && ROLES[APP.yo.rol] && ROLES[APP.yo.rol].puede.includes(p);
const esAdmin = () => APP.yo && APP.yo.rol === 'admin';
const persona = id => personal().find(p => p.id === id);
const cajaAbierta = () => { const c = DB.get('caja', 'actual'); return c && c.abierta ? c : null; };

/* ---------- conexión ---------- */
function pintarConexion() {
  const c = $('#conex'), on = navigator.onLine, p = DB.pendientes;
  c.className = 'conex' + (DB.modo === 'local' ? ' sube' : !on ? ' off' : p ? ' sube' : '');
  c.querySelector('span').textContent = DB.modo === 'local' ? 'Solo este equipo' : !on ? 'Sin internet · se guarda aquí' : p ? `Subiendo ${p}…` : 'Conectado';
}
addEventListener('online', () => { pintarConexion(); asignarNumerosPendientes(); });
addEventListener('offline', pintarConexion);
DB.onEstado(pintarConexion);

/* ---------- instalar app ---------- */
let promptInstalar = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; $('#btnInstalar').hidden = false; });
$('#btnInstalar').onclick = async () => { if (!promptInstalar) return; promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; $('#btnInstalar').hidden = true; };
addEventListener('appinstalled', () => { $('#btnInstalar').hidden = true; });

/* ---------- actualización automática ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.update();
    // revisa si hay versión nueva cada minuto y al volver a la app: se actualiza sola
    setInterval(() => reg.update().catch(() => {}), 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    const activar = w => { if (w && navigator.serviceWorker.controller) w.postMessage('activar'); };
    if (reg.waiting) activar(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') activar(w); }); });
  }).catch(() => {});
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando) return; recargando = true;
    // no interrumpe un cobro o un formulario abierto: espera a que se cierre
    if (dlg.open) { toast('Hay una versión nueva. Se aplica al cerrar esta ventana.'); dlg.addEventListener('close', () => location.reload(), { once: true }); }
    else { toast('Actualizando a la versión nueva…'); setTimeout(() => location.reload(), 800); }
  });
}

/* ---------- navegación ---------- */
const ICON = {
  vender: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M12 16v4"/></svg>',
  caja: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M7 8V5h10v3M3 13h18"/></svg>',
  domicilios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-2-7H8M15 10h3l3 4"/></svg>',
  ventas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
};
const SECCIONES = [
  ['vender', 'Vender', 'vender'], ['caja', 'Caja', 'caja'], ['domicilios', 'Domicilios', 'domicilios'], ['ventas', 'Ventas', 'ventas'],
  ['estadisticas', 'Estadísticas', 'estadisticas'], ['productos', 'Productos', 'productos'], ['inventario', 'Inventario', 'inventario'],
  ['personal', 'Personal y turno', 'turno'], ['ajustes', 'Ajustes', 'ajustes']
];
function seccionPermitida(v) {
  if (v === 'domicilios') return cfg().domicilios.on && (puede('domicilios') || puede('misDomicilios'));
  if (v === 'inventario') return cfg().inventario && (puede('inventario') || puede('inventarioVer'));
  const s = SECCIONES.find(x => x[0] === v); return s && puede(s[2]);
}
function pintarNav() {
  const n = $('#nav'); if (!APP.yo) { n.hidden = true; return; }
  n.hidden = false;
  const fijos = ['vender', 'caja', 'domicilios', 'ventas'].filter(seccionPermitida).slice(0, 3);
  const abiertas = DB.all('cuentas').filter(c => c.items && c.items.length).length;
  const domPend = DB.all('domicilios').filter(d => d.estado !== 'Entregado' && !d.cerrado && (!puede('misDomicilios') || d.domiciliario === APP.yo.id)).length;
  const badge = { vender: abiertas, domicilios: domPend };
  n.innerHTML = fijos.map(v => `<button data-v="${v}" class="${APP.vista === v ? 'on' : ''}">${ICON[v]}<span>${SECCIONES.find(s => s[0] === v)[1]}</span>${badge[v] ? `<span class="badge">${badge[v]}</span>` : ''}</button>`).join('')
    + `<button data-v="mas">${ICON.mas}<span>Más</span></button>`;
}
$('#nav').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; b.dataset.v === 'mas' ? abrirMas() : ir(b.dataset.v); };
function abrirMas() {
  const yo = APP.yo, c = cfg();
  const items = SECCIONES.filter(s => seccionPermitida(s[0]));
  abrir(`<div class="row"><div class="seal">031</div><div><b>${esc(yo.nombre)}</b><div class="muted" style="font-size:13px">${ROLES[yo.rol].n}${DB.usuarioNube ? ' · ' + esc(DB.usuarioNube) : ''}</div></div><span class="sp"></span><button type="button" data-x class="ghost">Cerrar</button></div>
    <div class="opts" style="margin-top:14px">${items.map(s => `<button type="button" data-v="${s[0]}"><b>${s[1]}</b></button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button type="button" class="pri" data-salir style="flex:1">Cambiar de usuario</button></div>
    <p class="muted" style="font-size:12px;margin-bottom:0">${esc(c.nombre)} · versión 5 · equipo ${DB.devId}</p>`, f => {
    f.querySelector('[data-x]').onclick = cerrar;
    f.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { cerrar(); ir(b.dataset.v); });
    f.querySelector('[data-salir]').onclick = () => { cerrar(); salirUsuario(); };
  }, 'sheet');
}
const VISTAS = {};
function ir(v) {
  if (!['equipo', 'primer', 'login', 'arranque'].includes(v) && !seccionPermitida(v)) v = puede('misDomicilios') ? 'domicilios' : 'vender';
  APP.vista = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
  if (v !== 'vender') APP.cuentaFull = false;
  pintarNav(); render();
  $('#main').scrollTop = 0;
}
let renderPend = false;
function render() {
  if (renderPend) return; renderPend = true;
  requestAnimationFrame(() => { renderPend = false; $('#hNombre').textContent = cfg().nombre; if (VISTAS[APP.vista]) VISTAS[APP.vista](); pintarNav(); });
}

/* ---------- impresión ---------- */
function imprimir(html) { $('#print').innerHTML = html; setTimeout(() => { try { window.print(); } catch (e) { toast('No se pudo abrir la impresión'); } }, 50); }
function cabeceraTicket() { const c = cfg(); return `<div class="c g">${esc(c.nombre)}</div><div class="c">${esc(c.sub)}</div>${c.nit ? `<div class="c">NIT ${esc(c.nit)}</div>` : ''}${c.dir ? `<div class="c">${esc(c.dir)}</div>` : ''}<hr>`; }
const waLink = (tel, txt) => `https://wa.me/${String(tel || '').replace(/\D/g, '').replace(/^(?=3\d{9}$)/, '57')}?text=${encodeURIComponent(txt)}`;
/* ================= arranque, equipo y usuarios ================= */
['config', 'productos', 'cuentas', 'caja', 'ventas', 'cierres', 'movs', 'dias', 'domicilios'].forEach(c => DB.on(c, () => { if (c === 'config' && APP.esperandoConfig) APP.esperandoConfig(); render(); }));
DB.onError = (c, e) => { if (e.code === 'permission-denied') toast('Sin permiso para leer datos. Revisa las reglas de Firebase.'); };

async function arrancar() {
  ir('arranque'); pintarConexion();
  let modoGuardado = null; try { modoGuardado = localStorage.getItem('pos031_modo'); } catch (e) {}
  if (modoGuardado === 'local' || !window.firebase) { await DB.iniciarLocal(); return despuesDeEquipo(); }
  await DB.cargarFirebase();
  const u = await DB.esperarSesion();
  if (!u) return pantallaEquipo();
  await DB.iniciarNube(); despuesDeEquipo();
}

function pantallaEquipo(err = '') {
  ir('equipo');
  $('#v-equipo').innerHTML = `<div class="login"><div class="seal">031</div><h1 style="font-size:30px">Conectar este equipo</h1>
    <p class="muted">Se hace una sola vez por equipo, con el correo y la clave del POS que se crearon en Firebase.</p>
    <form id="fEquipo" class="card" style="text-align:left">
      <label for="eMail">Correo del POS</label><input id="eMail" type="email" autocomplete="username" required>
      <label for="ePass">Clave</label><input id="ePass" type="password" autocomplete="current-password" required>
      <p class="muted" id="eErr" style="color:var(--bad)">${esc(err)}</p>
      <button class="pri" style="width:100%">Conectar</button>
    </form>
    <p class="muted" style="margin-top:20px">¿Solo quieres probar? <button class="ghost" id="eLocal" style="min-height:36px">Usar solo en este equipo</button></p></div>`;
  $('#fEquipo').onsubmit = async e => {
    e.preventDefault(); $('#eErr').textContent = 'Conectando…';
    try { await DB.entrarNube($('#eMail').value.trim(), $('#ePass').value); $('#ePass').value = ''; try { localStorage.setItem('pos031_modo', 'nube'); } catch (x) {} await DB.iniciarNube(); despuesDeEquipo(); }
    catch (x) { $('#ePass').value = ''; $('#eErr').textContent = !navigator.onLine ? 'Sin internet: la primera conexión necesita internet.' : 'Correo o clave incorrectos.'; }
  };
  $('#eLocal').onclick = async () => { try { localStorage.setItem('pos031_modo', 'local'); } catch (x) {} await DB.iniciarLocal(); despuesDeEquipo(); };
}

async function despuesDeEquipo() {
  DB.escuchar(['config']);
  if (DB.modo === 'nube') {
    await Promise.race([DB.leerUno('config', 'personal'), new Promise(r => setTimeout(r, 4000))]);
    await DB.leerUno('config', 'general');
  }
  pintarConexion();
  if (!personal().length) return pantallaPrimer();
  pantallaLogin();
}

function pantallaPrimer() {
  ir('primer');
  $('#v-primer').innerHTML = `<div class="login"><div class="seal">031</div><h1 style="font-size:30px">Bienvenido al POS de 031</h1>
    <p class="muted">Primero crea al administrador. Es quien maneja precios, personal, ajustes y ve el cuadre de caja.</p>
    <form id="fPrimer" class="card" style="text-align:left">
      <label for="pNom">Nombre</label><input id="pNom" required maxlength="30">
      <label for="pPin">PIN de 4 dígitos</label><input id="pPin" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" required autocomplete="new-password">
      <label for="pPin2">Repite el PIN</label><input id="pPin2" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" required autocomplete="new-password">
      <p class="muted" id="pErr" style="color:var(--bad)"></p>
      <button class="pri" style="width:100%">Crear administrador</button></form></div>`;
  $('#fPrimer').onsubmit = async e => {
    e.preventDefault(); const pin = $('#pPin').value;
    if (!/^\d{4}$/.test(pin)) return $('#pErr').textContent = 'El PIN debe tener 4 números.';
    if (pin !== $('#pPin2').value) return $('#pErr').textContent = 'Los PIN no coinciden.';
    const p = await crearPersona($('#pNom').value.trim(), 'admin', pin);
    DB.put('config', 'personal', { gente: [p], turno: { dia: hoy(), ids: [p.id] } });
    if (!DB.get('config', 'general')) DB.put('config', 'general', CFG_DEF);
    entrarComo(p);
  };
}

function pantallaLogin() {
  APP.yo = null; ir('login'); DB.escuchar(['config']);
  const gente = personal().filter(p => p.activo !== false), t = turnoHoy();
  $('#v-login').innerHTML = `<div class="login"><div class="seal">031</div><h1 style="font-size:28px">¿Quién eres?</h1>
    <div class="personas">${gente.map(p => `<button data-p="${p.id}">${esc(p.nombre)}<span class="muted" style="font-size:12px;font-weight:400">${ROLES[p.rol]?.n || ''}${t.includes(p.id) ? ' · de turno' : ''}</span></button>`).join('')}</div></div>`;
  $('#v-login').onclick = e => { const b = e.target.closest('[data-p]'); if (b) pedirPin(persona(b.dataset.p), p => entrarComo(p)); };
}

function pedirPin(p, ok, titulo) {
  let pin = '';
  const dots = () => `<div class="pindots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join('')}</div>`;
  abrir(`<h3 style="text-align:center">${esc(titulo || p.nombre)}</h3><p class="muted" style="text-align:center;margin:0">Escribe el PIN${titulo ? ' de un administrador' : ''}</p><div id="pd">${dots()}</div><p id="pe" class="muted" style="text-align:center;color:var(--bad);min-height:20px;margin:0"></p>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<button type="button" data-x>Salir</button><button type="button" data-n="0">0</button><button type="button" data-b>⌫</button></div>
    <input id="pinTec" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN" style="position:absolute;opacity:0;width:1px;height:1px">`, f => {
    const set = async () => {
      f.querySelector('#pd').innerHTML = dots();
      if (pin.length === 4) {
        const lista = titulo ? personal().filter(x => x.rol === 'admin' && x.activo !== false) : [p];
        let quien = null; for (const x of lista) if (await pinValido(x, pin)) { quien = x; break; }
        if (quien) { cerrar(); ok(quien); } else { pin = ''; f.querySelector('#pe').textContent = 'PIN incorrecto'; f.querySelector('#pd').innerHTML = dots(); }
      }
    };
    f.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { if (pin.length < 4) { pin += b.dataset.n; set(); } });
    f.querySelector('[data-b]').onclick = () => { pin = pin.slice(0, -1); set(); };
    f.querySelector('[data-x]').onclick = cerrar;
    const tec = f.querySelector('#pinTec'); tec.focus();
    tec.oninput = () => { pin = tec.value.replace(/\D/g, '').slice(0, 4); set(); if (pin.length === 4) tec.value = ''; };
  });
}
const pedirAdmin = ok => esAdmin() ? ok(APP.yo) : pedirPin(null, ok, 'Autorización');

function entrarComo(p) {
  APP.yo = p; APP.lugar = null; escucharSegunRol();
  ir(p.rol === 'domiciliario' ? 'domicilios' : 'vender');
  const t = (DB.get('config', 'personal') || {}).turno;
  if (puede('turno') && (!t || t.dia !== hoy())) setTimeout(() => toast('Marca quién trabaja hoy', 'Turno', () => ir('personal')), 600);
}
function salirUsuario() { APP.yo = null; pantallaLogin(); }

function escucharSegunRol() {
  if (!APP.yo) return;
  const r = APP.yo.rol, c = ['config'];
  if (r === 'domiciliario') c.push('domicilios');
  else {
    c.push('productos', 'cuentas', 'caja');
    if (cfg().domicilios.on) c.push('domicilios');
    if (r === 'admin' || r === 'cajero') c.push('ventas');
    if (r === 'admin') c.push('cierres', 'movs');
  }
  APP.escuchando = c.join(',');
  DB.escuchar(c, { desdeVentas: inicioDia() });
}
// a medianoche se cambia la ventana de ventas del día
setInterval(() => { if (APP.dia !== hoy()) { APP.dia = hoy(); if (APP.yo) escucharSegunRol(); } }, 60000); APP.dia = hoy();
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
