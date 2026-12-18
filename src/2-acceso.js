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
