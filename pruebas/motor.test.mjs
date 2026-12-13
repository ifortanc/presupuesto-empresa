// Pruebas del motor de cálculo (js/calc.js) con los datos de demostración (js/demo.js).
// No usan datos reales ni navegador. Uso: node --test pruebas/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ficheroQ43, MOVS } from './q43-inventado.mjs';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require(path.join(raiz, 'js/calc.js'));
require(path.join(raiz, 'js/demo.js'));
require(path.join(raiz, 'js/banco.js'));
const C = globalThis.Calc;
C.hoy = '2027-06-15'; // fecha fija: las pruebas no dependen del día en que se ejecutan

const nuevo = () => globalThis.Demo.demo();
const concepto = (anio, nombre) => anio.conceptos.find(c => c.nombre === nombre);
const cerca = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg}: ${a} ≠ ${b}`);

test('Hucha de un pago anual: reparte hasta el pago y después ahorra para el siguiente (Auditoría anual de 900 € en septiembre)', () => {
  const { anio } = nuevo();
  const m = C.calcularConcepto(concepto(anio, 'Auditoría anual'), anio).meses;
  for (let i = 0; i < 8; i++) cerca(m[i].coste, 100, `aportación ${C.MESES[i]}`);
  cerca(m[8].coste, 900, 'el mes del pago cuenta el pago completo');
  cerca(m[8].hucha, 0, 'la hucha se vacía al pagar');
  for (let i = 9; i < 12; i++) cerca(m[i].coste, 75, `después del pago, 900/12 (${C.MESES[i]})`);
});

test('Pausa: un concepto en pausa no cuesta nada esos meses (Licencias de software, enero–marzo)', () => {
  const { anio } = nuevo();
  const m = C.calcularConcepto(concepto(anio, 'Licencias de software'), anio).meses;
  [0, 1, 2].forEach(i => assert.equal(m[i].coste, 0));
  cerca(m[3].coste, 35, 'abril');
});

test('Importe escrito a mano sustituye a lo previsto (Luz enero 120 €)', () => {
  const { anio } = nuevo();
  const m = C.calcularConcepto(concepto(anio, 'Luz'), anio).meses;
  cerca(m[0].coste, 120, 'enero');
  cerca(m[2].coste, 55, 'marzo, sin dato: la cuota');
});

test('Pago parcial del banco: hasta fin de mes cuenta lo pagado + lo que falta; después, solo lo pagado', () => {
  const { anio } = nuevo();
  const g = concepto(anio, 'Combustible'); // 160 €/mes
  anio.valores[g.id] = { 6: { real: 40, pagado: true, banco: true, pagos: [{ cuentaId: 'principal', fecha: '2027-06-03', importe: 40 }] } };
  C.hoy = '2027-06-15';
  let r = C.calcularConcepto(g, anio).meses[5];
  cerca(r.pendiente, 120, 'falta');
  cerca(r.coste, 160, 'coste del mes');
  C.hoy = '2027-07-01';
  r = C.calcularConcepto(g, anio).meses[5];
  assert.ok(!r.pendiente, 'acabado el mes no falta nada');
  cerca(r.coste, 40, 'solo lo pagado');
  C.hoy = '2027-06-15';
});

test('Tesorería: el diario acaba con el mismo saldo que el resumen por banco (real y simulación)', () => {
  const { catalogo, anio } = nuevo();
  // Marca algunos pagos como hechos para que Tesorería tenga movimientos reales.
  anio.valores[concepto(anio, 'Alquiler del local').id] = { 1: { real: 650, pagado: true }, 2: { real: 650, pagado: true } };
  anio.ingresosValores = { i1: { 1: { cobrado: true } } };
  for (const sim of [false, true]) {
    const res = C.calcularAnio(catalogo, anio, { simulacion: sim });
    const d = C.diario(catalogo, anio, { simulacion: sim, conPrevistos: !sim });
    const fin = {};
    d.forEach(mv => { fin[mv.cuentaId] = sim ? mv.saldoEstimado : mv.saldoReal; });
    Object.entries(fin).forEach(([k, v]) => cerca(v, res.porCuenta[k].saldoLibre[11], `${sim ? 'simulación' : 'real'} ${k}`));
    for (let i = 1; i < d.length; i++) assert.ok(d[i - 1].fecha <= d[i].fecha, 'en orden de fecha');
  }
});

test('Huchas en Tesorería: lo apartado por banco cuadra con el presupuesto y no cambia el saldo', () => {
  const { catalogo, anio } = nuevo();
  const h = C.movimientosHucha(catalogo, anio);
  assert.ok(h.filas.length > 0);
  assert.ok(h.filas.every(f => f.hucha && f.vence >= f.fecha.slice(0, 7)), 'cada fila lleva la fecha del pago');
  const res = C.calcularAnio(catalogo, anio, {});
  const acum = Object.assign({}, h.iniciales);
  for (let m = 1; m <= 12; m++) {
    h.filas.filter(f => Number(f.fecha.slice(5, 7)) === m).forEach(f => { acum[f.cuentaId] = C.r2((acum[f.cuentaId] || 0) + f.importe); });
    Object.keys(res.porCuenta).forEach(k => cerca(acum[k] || 0, res.porCuenta[k].reservado[m - 1], `apartado ${k} en ${C.MESES[m - 1]}`));
  }
  // El diario no incluye las filas de hucha: el saldo no cambia por apartar.
  assert.ok(C.diario(catalogo, anio, { simulacion: true }).every(mv => !mv.hucha));
});

test('Simulación: los cambios van aparte, no tocan lo real y se pueden deshacer', () => {
  const { catalogo, anio } = nuevo();
  const real = JSON.stringify(anio);
  const luz = concepto(anio, 'Luz');
  const copia = C.aplicarSimulacion(anio);
  copia.valores[luz.id][3] = { real: 300 };
  anio.simulacion = C.diferenciasSimulacion(copia, anio);
  assert.equal(C.cambiosSimulacion(anio), 1);
  assert.ok(C.simulado(anio, 'valores', luz.id, 3));
  const sim = C.aplicarSimulacion(anio);
  cerca(C.calcularConcepto(luz, sim).meses[2].coste, 300, 'la simulación usa el cambio');
  cerca(C.calcularConcepto(luz, anio).meses[2].coste, 55, 'lo real no cambia');
  C.quitarSimulacion(anio, 'valores', luz.id, 3);
  assert.equal(anio.simulacion, undefined);
  assert.equal(JSON.stringify(anio), real, 'deshecho, el año vuelve a ser el real');
  assert.ok(catalogo);
});

test('Fecha propia de un mes: solo vale una fecha AAAA-MM-DD', () => {
  const mapa = { a: { 3: { fecha: '2027-03-20' } }, b: { 3: { fecha: '20/03/2027' } } };
  assert.equal(C.fechaMes(mapa, 'a', 3), '2027-03-20');
  assert.ok(!C.fechaMes(mapa, 'b', 3));
  assert.equal(C.fechaDia(2027, 2, 31), '2027-02-28', 'el día se ajusta al último del mes');
});

test('Tarjeta: las compras se cargan en la cuenta que la paga el día de cargo, con lo comprado hasta el corte', () => {
  const { catalogo, anio } = nuevo();
  catalogo.cuentas.push({ id: 'tarjeta', nombre: 'Tarjeta', color: '#000', tipo: 'tarjeta', pagaDesde: 'principal', diaCorte: 27, diaCargo: 1 });
  anio.extras.push({ id: 'x9', nombre: 'Compra', partida: 'Extras', cuentaId: 'tarjeta', fecha: '2027-03-10', importe: 200, real: true });
  const cargos = C.cargosTarjeta(catalogo, anio, 'tarjeta', true);
  const abril = cargos.find(c => c.mes === 4);
  assert.ok(abril, 'hay cargo en abril');
  cerca(abril.importe, 200, 'cargo de abril');
  assert.equal(abril.fecha, '2027-04-01');
  assert.equal(abril.origen, 'principal');
  assert.equal(C.cuentaPresupuesto(catalogo, 'tarjeta'), 'principal', 'en el presupuesto cuenta en la cuenta que paga');
});

// ---------- Separación de la aplicación de casa (identidad y claves propias) ----------
const leer = f => fs.readFileSync(path.join(raiz, f), 'utf8');

/** localStorage de mentira, con lo mínimo que usa js/storage.js. */
function almacenFalso(inicial) {
  const m = new Map(Object.entries(inicial));
  return { m, get length() { return m.size; }, key: i => [...m.keys()][i],
    getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

test('Separación: ninguna clave del navegador ni el formato de copia son los de casa', () => {
  const codigo = fs.readdirSync(path.join(raiz, 'js')).map(f => leer('js/' + f)).join('\n') + leer('index.html');
  const sinPrefijo = codigo.match(/['"`](presupuesto:|presupuesto-casa|almacen['"`]|auth:|pin:|ui:|od:|local:elegido)[^'"`]*/g);
  assert.equal(sinPrefijo, null, `claves o formato de casa: ${sinPrefijo}`);
  assert.match(leer('sw.js'), /CACHE = 'presupuesto-empresa'/);
});

test('Separación: no lee ni borra los datos de casa, y las copias de casa no se pueden importar', async () => {
  const deCasa = { 'presupuesto:catalogo.json': '{"de":"casa"}', 'presupuesto:anio-2027.json': '{"de":"casa"}', 'almacen': 'onedrive' };
  globalThis.localStorage = almacenFalso(deCasa);
  require(path.join(raiz, 'js/storage.js'));
  const St = globalThis.Storage;
  assert.equal(St.almacen, 'local', 'que casa use OneDrive no cambia nada aquí');
  assert.deepEqual(await St.Local.listar(), []);
  await St.guardarCatalogo({ de: 'empresa' });
  const copia = await St.exportarTodo();
  assert.equal(copia.formato, 'presupuesto-empresa');
  const copiaCasa = { formato: 'presupuesto-casa', version: 1, archivos: { 'catalogo.json': { de: 'casa' } } };
  await assert.rejects(St.importarTodo(copiaCasa), /no es una copia/);
  assert.deepEqual(await St.leerCatalogo(), { de: 'empresa' }, 'la copia rechazada no toca nada');
  await St.borrarTodo();
  assert.deepEqual(Object.fromEntries(globalThis.localStorage.m), deCasa, 'los datos de casa siguen intactos');
});

test('Inicio de sesión: va al inquilino de la empresa, con su aplicación y la dirección de esta app', async () => {
  require(path.join(raiz, 'js/config.js'));
  require(path.join(raiz, 'js/auth.js'));
  const sesion = almacenFalso({});
  let destino = '';
  globalThis.sessionStorage = sesion;
  globalThis.location = { protocol: 'https:', hostname: 'presupuesto.gaiveranalytics.com', origin: 'https://presupuesto.gaiveranalytics.com',
    pathname: '/index.html', search: '', assign: u => { destino = u; } };
  await globalThis.Auth.entrar();
  const u = new URL(destino);
  assert.equal(u.pathname, `/${globalThis.CONFIG.inquilino}/oauth2/v2.0/authorize`);
  assert.equal(u.searchParams.get('client_id'), globalThis.CONFIG.clientId);
  assert.equal(u.searchParams.get('redirect_uri'), 'https://presupuesto.gaiveranalytics.com/');
  assert.deepEqual([...sesion.m.keys()], ['empresa:auth:pkce']);
});

test('Empezar en blanco: un año sin movimientos, con una cuenta y la partida de los extras', () => {
  const { catalogo, anio } = C.presupuestoEnBlanco(2027);
  assert.equal(anio.anio, 2027);
  assert.deepEqual([anio.conceptos, anio.ingresos, anio.extras], [[], [], []]);
  assert.equal(catalogo.cuentas.length, 1);
  assert.ok(catalogo.partidas.includes('Extras'));
  assert.equal(C.calcularAnio(catalogo, anio, {}).total.saldoLibre[11], 0);
  assert.deepEqual(C.diario(catalogo, anio, { simulacion: true }), []);
});

const bytes = t => new TextEncoder().encode(t).buffer;

test('Norma 43: se reconoce por el contenido, con signos, textos y saldo', () => {
  const r = globalThis.Banco.leer('extracto.txt', bytes(ficheroQ43([['2026-10-01', -650, 'ALQUILER LOCAL INVENTADO'], ['2026-10-05', 2400.25, 'CLIENTE FICTICIO']], { saldo: 1000 })));
  assert.equal(r.formato.nombre, 'Norma 43 (Q43)');
  assert.deepEqual(r.movimientos.map(m => [m.fecha, m.importe, m.texto, m.saldo]), [['2026-10-01', -650, 'ALQUILER LOCAL INVENTADO', 350], ['2026-10-05', 2400.25, 'CLIENTE FICTICIO', 2750.25]]);
});

test('Norma 43: un fichero cortado o con totales que no cuadran se rechaza', () => {
  const bien = ficheroQ43([['2026-10-01', -650, 'A'], ['2026-10-02', -10, 'B']]);
  const leerQ = t => globalThis.Banco.leer('x.q43', bytes(t));
  assert.throws(() => leerQ(bien.split('\r\n').slice(0, 3).join('\r\n')), /incompleto/);
  const lineas = bien.split('\r\n'); lineas.splice(1, 2);
  assert.throws(() => leerQ(lineas.join('\r\n')), /no cuadran/);
});

test('Norma 43 y CSV no se confunden', () => {
  const r = globalThis.Banco.leer('laboral.csv', bytes('Fecha;Concepto;Importe\n01/10/2026;ALQUILER;-650,00\n'));
  assert.equal(r.formato.nombre, 'CSV');
});

test('Proponer conceptos: agrupa, distingue lo mensual, crea, asigna y el extracto siguiente se reconoce solo', () => {
  const B = globalThis.Banco;
  const { catalogo, anio } = C.presupuestoEnBlanco(2026, 10);
  anio.transferencias = [];
  B.importar(anio, 'principal', B.leer('a.q43', bytes(ficheroQ43(MOVS))).movimientos);
  const { grupos } = B.proponerConceptos(catalogo, anio);
  const g = t => grupos.find(x => x.patron.includes(t));
  assert.equal(grupos.length, 4);
  assert.deepEqual([g('alquiler').tipo, g('alquiler').frecuencia, g('alquiler').importe, g('alquiler').dia, g('alquiler').partida], ['concepto', 'M', 650, 1, 'Local']);
  assert.deepEqual([g('telefonia').importe, g('telefonia').partida], [46.7, 'Suministros']);
  assert.deepEqual([g('seguro').recurrente, g('seguro').frecuencia, g('seguro').partida], [false, 'A', 'Seguros']);
  assert.equal(g('cliente').tipo, 'ingreso');
  assert.equal(anio.conceptos.length, 0, 'proponer no cambia nada');
  B.crearPropuestos(catalogo, anio, grupos.filter(x => x.recurrente));
  assert.equal(anio.conceptos.length, 2);
  assert.equal(anio.ingresos.length, 1);
  assert.equal(anio.movimientosBanco.filter(m => !m.asignado).length, 1, 'solo queda el seguro, que no se marcó');
  const alquiler = anio.conceptos.find(c => /alquiler/i.test(c.nombre));
  cerca(C.calcularConcepto(alquiler, anio).meses[9].coste, 650, 'octubre');
  B.importar(anio, 'principal', [{ fecha: '2026-12-05', importe: 2400, texto: 'CLIENTE FICTICIO SL FRA 130', detalle: '', saldo: null }]);
  const nuevoMov = anio.movimientosBanco.find(m => m.fecha === '2026-12-05');
  assert.equal(B.proponerTodos(catalogo, anio)[nuevoMov.id].motivo, 'regla');
  const sig = C.crearAnioSiguiente(catalogo, anio);
  assert.equal(sig.conceptos.length, 2, '2027 hereda los conceptos');
  assert.ok(!sig.sinHuchas && !(sig.mesInicio > 1), '2027 es un año completo');
});

test('Proponer conceptos: el dinero que pasa entre dos cuentas propias no es gasto ni ingreso', () => {
  const B = globalThis.Banco;
  const { catalogo, anio } = C.presupuestoEnBlanco(2026, 10);
  catalogo.cuentas.push({ id: 'dos', nombre: 'Dos', color: '#000' });
  const mov = (fecha, importe, texto) => ({ fecha, importe, texto, detalle: '', saldo: null });
  B.importar(anio, 'principal', [mov('2026-10-03', -500, 'TRANSFERENCIA PROPIA')]);
  B.importar(anio, 'dos', [mov('2026-10-04', 500, 'TRANSFERENCIA RECIBIDA')]);
  const r = B.proponerConceptos(catalogo, anio);
  assert.deepEqual([r.grupos.length, r.traspasos], [0, 1]);
});
