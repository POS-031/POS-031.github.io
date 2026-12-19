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
