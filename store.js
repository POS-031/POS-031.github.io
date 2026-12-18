// Capa de datos del POS 031.
// Dos modos con la misma interfaz:
//  - "local": todo en este equipo (localStorage). Sirve para probar y como base simulada.
//  - "nube": Firestore con modo sin internet; las escrituras se guardan en el equipo y suben solas.
// Todas las colecciones se llaman pos031_<nombre> para que las reglas de Firestore las cubran.
(function () {
  const PRE = 'pos031_';
  const LS = 'pos031L_';
  const FB_CONF = {"apiKey":"AIzaSyCOTMxVXsVBEbUFfTIU9SZ6I7cWqFeDKvc","authDomain":"pos-031.firebaseapp.com","projectId":"pos-031","storageBucket":"pos-031.firebasestorage.app","messagingSenderId":"984541134064","appId":"1:984541134064:web:f303e5c487931f0c741635"};

  const mem = {};            // mem[col][id] = objeto
  const oyentes = {};        // oyentes[col] = [fn]
  let modo = null, fs = null, cancelar = [], pendientes = 0, alCambiarEstado = () => {};
  const devId = (() => { try { let d = localStorage.getItem('pos031_dev'); if (!d) { d = Math.random().toString(36).slice(2, 8); localStorage.setItem('pos031_dev', d); } return d; } catch (e) { return 'tmp' + Math.random().toString(36).slice(2, 6); } })();

  const leerLS = c => { try { return JSON.parse(localStorage.getItem(LS + c) || '{}'); } catch (e) { return {}; } };
  const guardarLS = c => { try { localStorage.setItem(LS + c, JSON.stringify(mem[c] || {})); } catch (e) { console.warn('sin espacio', e); } };
  const avisar = c => (oyentes[c] || []).forEach(f => { try { f(mem[c] || {}); } catch (e) { console.error(e); } });
  const clon = o => JSON.parse(JSON.stringify(o));

  function sumar(obj, deltas) { // aplica incrementos anidados {a:{b:3}} sobre obj
    for (const k in deltas) {
      const v = deltas[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) { if (typeof obj[k] !== 'object' || obj[k] === null) obj[k] = {}; sumar(obj[k], v); }
      else if (typeof v === 'number') obj[k] = (obj[k] || 0) + v;
      else obj[k] = v; // textos (nombres) se escriben tal cual
    }
  }
  function aIncrementos(d) { // convierte números en FieldValue.increment para Firestore
    const o = {};
    for (const k in d) {
      const v = d[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) o[k] = aIncrementos(v);
      else if (typeof v === 'number') o[k] = firebase.firestore.FieldValue.increment(v);
      else o[k] = v;
    }
    return o;
  }
  function seguir(p) { pendientes++; alCambiarEstado(); p.catch(e => console.warn('escritura', e)).finally(() => { pendientes--; alCambiarEstado(); }); }

  const DB = {
    devId,
    get modo() { return modo; },
    get pendientes() { return pendientes; },
    get usuarioNube() { return modo === 'nube' && firebase.auth().currentUser ? firebase.auth().currentUser.email : null; },
    onEstado(fn) { alCambiarEstado = fn; },

    // ---------- arranque ----------
    async iniciarLocal() {
      modo = 'local';
      ['config', 'productos', 'cuentas', 'caja', 'ventas', 'cierres', 'movs', 'dias', 'domicilios'].forEach(c => { mem[c] = leerLS(c); });
    },
    async cargarFirebase() {
      if (window.firebase && firebase.apps.length) return true;
      if (!window.firebase) return false;
      firebase.initializeApp(FB_CONF);
      fs = firebase.firestore();
      try { await fs.enablePersistence({ synchronizeTabs: true }); } catch (e) { console.warn('persistencia', e.code); }
      return true;
    },
    esperarSesion() { return new Promise(ok => { const u = firebase.auth().onAuthStateChanged(x => { u(); ok(x); }); }); },
    async entrarNube(correo, clave) { await firebase.auth().signInWithEmailAndPassword(correo, clave); },
    async salirNube() { DB.dejarDeEscuchar(); await firebase.auth().signOut(); },
    async iniciarNube() { modo = 'nube'; if (!fs) fs = firebase.firestore(); },

    // ---------- escuchar (solo lo que el rol necesita) ----------
    dejarDeEscuchar() { cancelar.forEach(f => f && f()); cancelar = []; },
    escuchar(cols, opts = {}) {
      if (modo === 'local') { cols.forEach(c => avisar(c)); return; }
      DB.dejarDeEscuchar();
      cols.forEach(c => {
        let q = fs.collection(PRE + c);
        if (c === 'ventas') q = q.where('fecha', '>=', opts.desdeVentas || 0);
        if (c === 'cierres') q = q.orderBy('fin', 'desc').limit(40);
        if (c === 'movs') q = q.orderBy('fecha', 'desc').limit(60);
        cancelar.push(q.onSnapshot({ includeMetadataChanges: false }, s => {
          const m = {};
          s.forEach(d => { m[d.id] = d.data(); });
          mem[c] = m; avisar(c);
        }, e => { console.warn('escuchar ' + c, e.code); if (DB.onError) DB.onError(c, e); }));
      });
    },
    on(col, fn) { (oyentes[col] = oyentes[col] || []).push(fn); },

    // ---------- leer ----------
    get(col, id) { return mem[col] && mem[col][id] ? mem[col][id] : null; },
    all(col) { return Object.values(mem[col] || {}); },
    async rango(col, desde, hasta) { // documentos por id entre desde..hasta (para días) o por fecha (ventas)
      if (modo === 'local') {
        return Object.entries(mem[col] || {}).filter(([id, v]) => col === 'dias' ? id >= desde && id <= hasta : v.fecha >= desde && v.fecha <= hasta).map(([id, v]) => ({ id, ...v }));
      }
      let q = fs.collection(PRE + col);
      q = col === 'dias' ? q.where(firebase.firestore.FieldPath.documentId(), '>=', desde).where(firebase.firestore.FieldPath.documentId(), '<=', hasta)
        : q.where('fecha', '>=', desde).where('fecha', '<=', hasta);
      const s = await q.get();
      return s.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    async leerUno(col, id) { // lectura directa (para config al arrancar)
      if (modo === 'local') return DB.get(col, id);
      try { const d = await fs.collection(PRE + col).doc(id).get(); if (d.exists) { (mem[col] = mem[col] || {})[id] = d.data(); return d.data(); } } catch (e) { console.warn(e); }
      return DB.get(col, id);
    },

    // ---------- escribir (nunca se espera a internet) ----------
    put(col, id, obj) {
      obj = clon(obj); (mem[col] = mem[col] || {})[id] = obj;
      if (modo === 'local') { guardarLS(col); avisar(col); return; }
      avisar(col); seguir(fs.collection(PRE + col).doc(id).set(obj));
    },
    patch(col, id, parcial) {
      parcial = clon(parcial); mem[col] = mem[col] || {}; mem[col][id] = Object.assign({}, mem[col][id] || {}, parcial);
      if (modo === 'local') { guardarLS(col); avisar(col); return; }
      avisar(col); seguir(fs.collection(PRE + col).doc(id).set(parcial, { merge: true }));
    },
    del(col, id) {
      if (mem[col]) delete mem[col][id];
      if (modo === 'local') { guardarLS(col); avisar(col); return; }
      avisar(col); seguir(fs.collection(PRE + col).doc(id).delete());
    },
    inc(col, id, deltas) { // sumas seguras entre varios equipos (stock, resúmenes del día)
      mem[col] = mem[col] || {}; const o = mem[col][id] = mem[col][id] || {}; sumar(o, clon(deltas));
      if (modo === 'local') { guardarLS(col); avisar(col); return; }
      avisar(col); seguir(fs.collection(PRE + col).doc(id).set(aIncrementos(deltas), { merge: true }));
    },

    // ---------- consecutivo de ventas ----------
    // Con internet: transacción sobre pos031_config/meta. Sin internet: null (queda número provisional).
    async siguienteNumero() {
      if (modo === 'local') {
        const m = DB.get('config', 'meta') || { sig: 1 }; const n = m.sig || 1;
        DB.put('config', 'meta', { sig: n + 1 }); return n;
      }
      if (!navigator.onLine) return null;
      const ref = fs.collection(PRE + 'config').doc('meta');
      try {
        return await Promise.race([
          fs.runTransaction(async t => { const d = await t.get(ref); const n = (d.exists && d.data().sig) || 1; t.set(ref, { sig: n + 1 }, { merge: true }); return n; }),
          new Promise((_, ko) => setTimeout(() => ko(new Error('lento')), 6000))
        ]);
      } catch (e) { return null; }
    },

    // ---------- borrar todo lo local (datos de prueba) ----------
    borrarLocal() { Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)); }
  };
  window.DB = DB;
})();
