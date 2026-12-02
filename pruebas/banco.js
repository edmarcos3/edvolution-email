// Banco de pruebas: ejecuta el código de apps-script/ con una hoja en memoria y un Gmail falso.
// Uso: node pruebas/<prueba>.js   (desde gmail/)
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '..', 'apps-script');
const props = { EXEC_URL: 'https://script.google.com/macros/s/X/exec', PAGES_URL: 'https://p.test/enlaces', FIRMA: 'Firma', PIE: 'Empresa S.L.', LIMITE_DIARIO: '200', REMITENTE: 'hola@ejemplo.test' };
const tablas = {}, enviados = [];
const limpiar = (x) => (typeof x === 'string' && x[0] === "'" ? x.slice(1) : x);
const copia = (v) => v.map((r) => r.map((x) => (x instanceof Date && !(x instanceof VmDate) ? new VmDate(x.getTime()) : typeof x === 'string' && /^\d{4}-\d\d-\d\dT.*Z$/.test(x) ? new VmDate(x) : x)));
function sheet(n) {
  return {
    getDataRange: () => ({ getValues: () => copia(tablas[n]) }),
    appendRow: (r) => tablas[n].push(r.map(limpiar)),
    getLastRow: () => tablas[n].length,
    getRange: (r, c, nr, nc) => ({
      setValues: (vals) => { vals.forEach((v, i) => { tablas[n][r - 1 + i] = v.map(limpiar); }); return { setFontWeight: () => {} }; },
      setValue: (v) => { tablas[n][r - 1][c - 1] = limpiar(v); },
      getValues: () => copia([tablas[n][r - 1].slice(c - 1, c - 1 + nc)]),
      createTextFinder: (t) => ({ matchEntireCell: () => ({ findNext: () => { const i = tablas[n].findIndex((row, j) => j > 0 && String(row[0]).toLowerCase() === String(t).toLowerCase()); return i < 0 ? null : { getRow: () => i + 1 }; } }) }),
    }),
    deleteRow: (r) => tablas[n].splice(r - 1, 1),
    setFrozenRows: () => {},
  };
}
const libro = { getSheetByName: (n) => (tablas[n] ? sheet(n) : null), insertSheet: (n) => { tablas[n] = [[]]; return sheet(n); }, getUrl: () => '#' };
const ctx = {
  console,
  Utilities: { Charset: { UTF_8: 'utf8' }, DigestAlgorithm: { SHA_256: 'sha256' }, getUuid: () => crypto.randomUUID(),
    base64Encode: (s) => Buffer.from(s, 'utf8').toString('base64'), base64EncodeWebSafe: (s) => Buffer.from(s, 'utf8').toString('base64url'),
    computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s), 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)), formatDate: (d) => String(d), sleep: () => {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperties: (o) => Object.assign(props, o) }) },
  SpreadsheetApp: { openById: () => libro, getActiveSpreadsheet: () => libro },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'hola@ejemplo.test' }) },
  Gmail: { Users: {
    Messages: { send: (r) => { enviados.push(Buffer.from(r.raw, 'base64url').toString('utf8')); return { id: 'm' + enviados.length, threadId: 't' + enviados.length }; },
      get: () => ({ payload: { headers: [{ name: 'Message-ID', value: '<x@ejemplo.test>' }] } }) },
    Threads: { list: () => ({ threads: [] }) }, Messages_list: () => ({}) } },
};
vm.createContext(ctx);
const VmDate = vm.runInContext('Date', ctx);
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.gs'))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
vm.runInContext('globalThis.__H = HOJAS', ctx);
for (const [n, cab] of Object.entries(ctx.__H)) if (n !== 'Textos') tablas[n] = [cab];
const contacto = (email, listas, estado) => tablas.Contactos.push([email, 'N ' + email, '', '', listas, estado || 'activo', 'prueba', new Date().toISOString(), '']);
const olvidarTodo = () => Object.keys(ctx.__H).forEach((n) => ctx.olvidar(n));
module.exports = { ctx, tablas, enviados, contacto, olvidarTodo };
