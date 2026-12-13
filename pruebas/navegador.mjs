// Prueba de la app en un navegador sin ventana (Edge o Chrome), con los datos de demostración.
// No usa OneDrive ni datos reales: el perfil del navegador es temporal y se borra al acabar.
// Uso: node pruebas/navegador.mjs   (NAVEGADOR=ruta\al\navegador.exe si no lo encuentra solo)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ficheroQ43, MOVS } from './q43-inventado.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = 8098, CDP = 9352;
const CANDIDATOS = [process.env.NAVEGADOR,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
const exe = CANDIDATOS.find(p => p && fs.existsSync(p));
if (!exe) { console.error('No encuentro Edge ni Chrome. Indica la ruta con la variable NAVEGADOR.'); process.exit(2); }

// Servidor local de app/ (sin caché).
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta.endsWith('/')) ruta += 'index.html';
  const f = path.join(RAIZ, path.normalize(ruta));
  if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
}).listen(WEB, '127.0.0.1');

const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'presupuesto-prueba-'));
const nav = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-component-extensions-with-background-pages', `--remote-debugging-port=${CDP}`, `--user-data-dir=${perfil}`, '--window-size=1400,900', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallos = 0;
const salir = () => { try { nav.kill(); } catch {} srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(fallos ? 1 : 0); }, 800); };

let tg; for (let i = 0; i < 60; i++) { try { tg = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json(); if (tg.some(t => t.type === 'page')) break; } catch {} await sleep(250); }
if (!tg) { console.error('El navegador no ha arrancado.'); fallos = 1; salir(); }
const ws = new WebSocket(tg.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pend = new Map(), errores = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result.result.value; };
const ir = async (q = '', ms = 1300) => { await send('Page.navigate', { url: `http://localhost:${WEB}/${q}` }); await sleep(ms); };
const movil = on => on ? send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }) : send('Emulation.clearDeviceMetricsOverride');
const comprobar = (cond, msg) => { if (!cond) throw new Error(msg); };
const paso = async (n, f) => { try { console.log('OK   ', n, (await f()) ?? ''); } catch (e) { fallos++; console.log('FALLO', n, '-', e.message.split('\n')[0]); } };

await send('Runtime.enable'); await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.alert = () => {}; window.confirm = () => true;' });
await ir();
await ev(`localStorage.clear(); localStorage.setItem('empresa:ui:anio', '2027'); localStorage.setItem('empresa:ui:plegado', '[]');`);
// Datos de «casa» en el mismo origen (por si alguna vez lo comparten): al acabar tienen que seguir igual.
const CASA = { 'presupuesto:catalogo.json': '{"de":"casa"}', 'presupuesto:anio-2027.json': '{"de":"casa"}', 'almacen': 'onedrive',
  'auth:tokens': '{"refresh":"de-casa"}', 'od:carpeta': '{"nombre":"de casa"}', 'pin:hash': 'de-casa', 'ui:vista': 'simulacion', 'ui:anio': '1999' };
await ev(`Object.entries(${JSON.stringify(CASA)}).forEach(([k, v]) => localStorage.setItem(k, v))`);

await paso('Arranca con los datos de demostración', async () => {
  await ir('', 1800);
  const n = await ev(`return document.querySelectorAll('.panel-inf tbody tr').length`);
  comprobar(n > 20, 'pocas filas en Presupuesto: ' + n);
  return n + ' filas en Presupuesto'; });

await paso('Todas las vistas y pestañas se dibujan', async () => {
  const out = [];
  for (const v of ['presupuesto', 'tesoreria', 'simulacion']) {
    await ir('?vista=' + v);
    const n = await ev(`return document.querySelectorAll('.panel-inf tbody tr').length`);
    comprobar(n > 0, v + ' vacía'); out.push(v + ' ' + n);
  }
  for (const t of ['conceptos', 'ingresos', 'extras', 'banco', 'ajustes']) {
    await ir('?tab=' + t, 900);
    comprobar(await ev(`return document.querySelector('#main').textContent.length > 50`), t + ' vacía'); out.push(t);
  }
  return out.join(' · '); });

await paso('Tesorería: en orden de fecha y una columna de saldo por banco', async () => {
  await ir('?vista=tesoreria');
  const r = await ev(`const fs = [...document.querySelectorAll('.lista-diario tbody tr:not(.mes-diario)')];
    return { n: fs.length, cols: document.querySelectorAll('.lista-diario td.saldo').length / Math.max(1, fs.length), dias: fs.filter(t => !t.classList.contains('fila-hucha')).map(t => t.children[0].textContent.split('/').reverse().join('')) }`);
  comprobar(r.n > 50, 'pocos movimientos: ' + r.n);
  comprobar(r.dias.every((d, i) => !i || r.dias[i - 1] <= d), 'no están en orden de fecha');
  comprobar(r.cols >= 2, 'faltan columnas de saldo');
  return r.n + ' filas, ' + r.cols + ' columnas de saldo'; });

await paso('Huchas: las filas no cambian el saldo y el filtro Tipo las quita y las pone', async () => {
  await ir('?vista=tesoreria');
  const igual = await ev(`const fs = [...document.querySelectorAll('.lista-diario tbody tr:not(.mes-diario)')];
    const sal = t => [...t.querySelectorAll('td.saldo')].map(x => x.textContent).join();
    const h = fs.filter(t => t.classList.contains('fila-hucha'));
    return h.length && h.every(t => { const p = fs[fs.indexOf(t) - 1]; return !p || sal(t) === sal(p); })`);
  comprobar(igual, 'una fila de hucha cambia el saldo (o no hay filas de hucha)');
  const marcar = async (valor, v) => { await ev(`document.querySelector('details[data-multi-filtro="tipos"]').open = true; const c = document.querySelector('[data-multi="tipos"][value="${valor}"]'); c.checked = ${v}; c.dispatchEvent(new Event('change', { bubbles: true }));`); await sleep(400); };
  await marcar('hucha', false);
  const sin = await ev(`return document.querySelectorAll('.lista-diario tr.fila-hucha').length`);
  await marcar('hucha', true);
  const con = await ev(`return document.querySelectorAll('.lista-diario tr.fila-hucha').length`);
  comprobar(sin === 0 && con > 0, `filtro Tipo: sin=${sin} con=${con}`);
  await ev(`localStorage.removeItem('empresa:ui:filtros2')`);
  return con + ' filas de hucha'; });

await paso('Simulación: un cambio se marca, no llega a Presupuesto y se puede deshacer', async () => {
  // Se cambia el año simulado como lo hace la app (diferencias guardadas en anio.simulacion).
  await ev(`const a = JSON.parse(localStorage.getItem('empresa:datos:anio-2027.json'));
    const luz = a.conceptos.find(c => c.nombre === 'Luz');
    a.simulacion = { valores: { [luz.id]: { 3: { real: 999 } } } };
    localStorage.setItem('empresa:datos:anio-2027.json', JSON.stringify(a));`);
  await ir('?vista=simulacion');
  const sim = await ev(`return document.body.textContent.includes('999,00')`);
  await ir('?vista=presupuesto');
  const pres = await ev(`const a = JSON.parse(localStorage.getItem('empresa:datos:anio-2027.json')); const luz = a.conceptos.find(c => c.nombre === 'Luz'); return document.querySelector('td[data-concepto="' + luz.id + '"][data-mes="3"]').textContent`);
  comprobar(sim, 'la simulación no muestra el cambio');
  comprobar(!pres.includes('999'), 'el cambio de la simulación ha llegado a Presupuesto');
  await ev(`const a = JSON.parse(localStorage.getItem('empresa:datos:anio-2027.json')); delete a.simulacion; localStorage.setItem('empresa:datos:anio-2027.json', JSON.stringify(a));`);
  return 'Presupuesto marzo: ' + pres.trim(); });

await paso('Móvil: Presupuesto y Tesorería de un mes', async () => {
  await movil(true);
  await ir('?vista=presupuesto&mes=3');
  const p = await ev(`return document.querySelectorAll('.movil .item').length`);
  await ir('?vista=tesoreria&mes=3');
  const t = await ev(`return document.querySelectorAll('.movil .item').length`);
  await movil(false);
  comprobar(p > 5 && t > 5, `pocos elementos: presupuesto=${p} tesorería=${t}`);
  return `presupuesto ${p} · tesorería ${t}`; });

await paso('Instalable como app: manifiesto, iconos y programa sin conexión', async () => {
  await ir('', 2500);
  const m = JSON.parse((await send('Page.getAppManifest')).result.data || '{}');
  const errs = (await send('Page.getInstallabilityErrors')).result.installabilityErrors || [];
  const sw = await ev(`const r = await navigator.serviceWorker.getRegistration(); return !!(r && (r.active || r.installing || r.waiting))`);
  comprobar(m.display === 'standalone', 'manifiesto sin standalone');
  comprobar(!errs.length, 'errores de instalación: ' + errs.map(e => e.errorId).join());
  comprobar(sw, 'sin programa de la app (sw.js)');
  const app = (await send('Page.getAppId')).result.appId;
  comprobar(app && app.endsWith('/presupuesto-empresa/'), 'identidad de app compartida con casa: ' + app);
  return m.name; });

await paso('Separada de casa: no toca sus datos y todo lo propio lleva «empresa:»', async () => {
  await ir('?vista=tesoreria', 1800);
  await ev(`await Bloqueo.fijar('1234'); Bloqueo.quitar(); Bloqueo.minutos = 5;`);
  const r = await ev(`const casa = ${JSON.stringify(CASA)};
    return { cambiadas: Object.keys(casa).filter(k => localStorage.getItem(k) !== casa[k]),
      ajenas: [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(k => !(k in casa) && !k.startsWith('empresa:')),
      caches: await caches.keys() }`);
  comprobar(!r.cambiadas.length, 'ha cambiado datos de casa: ' + r.cambiadas.join());
  comprobar(!r.ajenas.length, 'claves sin prefijo: ' + r.ajenas.join());
  comprobar(r.caches.every(c => c === 'presupuesto-empresa'), 'cachés: ' + r.caches.join());
  return 'cachés: ' + r.caches.join(); });

// OneDrive de mentira (en memoria del navegador) para probar la carpeta vacía sin cuenta de Microsoft.
const GRAPH_FALSO = `(() => {
  const real = window.fetch.bind(window), K = 'empresa:prueba:onedrive';
  const leer = () => JSON.parse(localStorage.getItem(K) || '{}');
  const json = (d, status = 200) => new Response(JSON.stringify(d), { status });
  window.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.startsWith('https://descarga.invalid/')) return new Response(leer()[u.slice(25)]);
    if (!u.startsWith('https://graph.microsoft.com/')) return real(url, opts);
    const fs = leer();
    if (u.includes('/children')) return json({ value: Object.keys(fs).map(name => ({ name, file: {}, eTag: '1' })) });
    const m = /items\\/carpeta:\\/([^:]+)(:\\/content)?$/.exec(u);
    if (!m) return json({}, 404);
    const nombre = decodeURIComponent(m[1]);
    if (opts.method === 'PUT') { fs[nombre] = opts.body; localStorage.setItem(K, JSON.stringify(fs)); return json({ eTag: '1' }); }
    return nombre in fs ? json({ eTag: '1', '@microsoft.graph.downloadUrl': 'https://descarga.invalid/' + nombre }) : json({}, 404);
  };
})()`;
const foto = async n => { if (process.env.CAPTURAS) fs.writeFileSync(path.join(process.env.CAPTURAS, n), Buffer.from((await send('Page.captureScreenshot', {})).result.data, 'base64')); };
const conCarpeta = archivos => ev(`localStorage.clear(); localStorage.setItem('empresa:almacen', 'onedrive');
  localStorage.setItem('empresa:od:carpeta', JSON.stringify({ driveId: 'd', itemId: 'carpeta', nombre: 'Presupuesto empresa', propia: true }));
  localStorage.setItem('empresa:auth:tokens', JSON.stringify({ access: 'falso', refresh: 'falso', expira: Date.now() + 3600000 }));
  localStorage.setItem('empresa:prueba:onedrive', JSON.stringify(${JSON.stringify(archivos)}));`);

await paso('Carpeta vacía: «Empezar en blanco» crea el presupuesto y todas las vistas funcionan (ordenador y móvil)', async () => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: GRAPH_FALSO });
  await conCarpeta({});
  await ir('', 1800);
  await foto('vacia-ordenador.png');
  await movil(true); await sleep(400); await foto('vacia-movil.png'); await movil(false);
  await ev(`document.querySelector('#odAnio').value = document.querySelector('#odAnio').options[1].value; document.querySelector('[data-od="blanco"]').click();`);
  await sleep(1500);
  const r = await ev(`const fs = JSON.parse(localStorage.getItem('empresa:prueba:onedrive'));
    return { archivos: Object.keys(fs).sort(), texto: document.querySelector('#main').textContent }`);
  comprobar(r.archivos.length === 2 && r.archivos[1] === 'catalogo.json', 'archivos: ' + r.archivos);
  comprobar(r.texto.includes('Cuenta principal'), 'no abre Ajustes con la cuenta');
  for (const m of [false, true]) {
    await movil(m);
    for (const q of ['?vista=presupuesto', '?vista=tesoreria', '?vista=simulacion', '?tab=conceptos', '?tab=ingresos', '?tab=extras', '?tab=banco']) {
      await ir(q, 900);
      comprobar(await ev(`return document.querySelector('#main').textContent.trim().length > 20 && !document.body.textContent.includes('Error al iniciar')`), 'vista vacía o con error: ' + q);
    }
  }
  await ir('?vista=presupuesto', 900);
  comprobar(await ev(`return !document.querySelector('#main').textContent.includes('cumple los filtros')`), 'un presupuesto vacío habla de filtros');
  await ir('?vista=tesoreria', 900); await foto('blanco-movil.png');
  await movil(false); await ir('?vista=presupuesto', 900); await foto('blanco-ordenador.png');
  return r.archivos.join(' · '); });

await paso('Extracto Q43: desde octubre, proponer conceptos y crearlos (ordenador y móvil)', async () => {
  await conCarpeta({});
  await ir('', 1800);
  await ev(`document.querySelector('#odAnio').value = document.querySelector('#odAnio').options[0].value; document.querySelector('#odMes').value = '10'; document.querySelector('[data-od="blanco"]').click();`);
  await sleep(1500);
  // El año ofrecido depende del día en que se ejecuta: las fechas inventadas se ajustan a él.
  const anio = await ev(`return Number(document.querySelector('#selAnio').value)`);
  const texto = ficheroQ43(MOVS.map(([f, i, t]) => [anio + f.slice(4), i, t]));
  await ir('?tab=banco', 1200);
  await ev(`const i = document.querySelector('[data-banco-archivo]'), dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(texto)}], 'inventado.q43')); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));`);
  await sleep(600);
  comprobar(await ev(`return document.querySelector('#main').textContent.includes('Norma 43 (Q43)')`), 'no reconoce el Q43');
  await ev(`document.querySelector('[data-banco-cuenta]').value = 'principal'; document.querySelector('[data-banco-importar]').click();`);
  await sleep(800);
  await ev(`document.querySelector('[data-proponer]').click();`);
  await sleep(500);
  await foto('proponer-ordenador.png');
  await movil(true); await sleep(500); await foto('proponer-movil.png');
  const ancho = await ev(`return document.documentElement.scrollWidth`);
  await movil(false);
  comprobar(ancho <= 390, 'en el móvil la página se sale de ancho: ' + ancho);
  const n = await ev(`return document.querySelectorAll('[data-propuesto]').length`);
  await ev(`document.querySelector('[data-crear-propuestos]').click();`);
  await sleep(1200);
  const r = await ev(`const fs = JSON.parse(localStorage.getItem('empresa:prueba:onedrive'));
    const a = JSON.parse(fs[Object.keys(fs).find(k => k.startsWith('anio-'))]);
    return { inicio: a.mesInicio, conceptos: a.conceptos.length, ingresos: a.ingresos.length, sueltos: a.movimientosBanco.filter(m => !m.asignado).length }`);
  comprobar(n === 4 && r.inicio === 10 && r.conceptos === 2 && r.ingresos === 1 && r.sueltos === 1, JSON.stringify({ n, ...r }));
  return `${n} propuestas · ${r.conceptos} gastos y ${r.ingresos} ingreso creados`; });

await paso('Carpeta con datos a medias: no ofrece empezar en blanco ni toca nada', async () => {
  const previo = { 'anio-2027.json': '{"anio":2027,"de":"antes"}' };
  await conCarpeta(previo);
  await ir('', 1800);
  const r = await ev(`return { boton: !!document.querySelector('[data-od="blanco"]'), fs: localStorage.getItem('empresa:prueba:onedrive') }`);
  comprobar(!r.boton, 'ofrece empezar en blanco sobre datos existentes');
  comprobar(r.fs === JSON.stringify(previo), 'ha cambiado los datos');
  await ev(`localStorage.clear()`); });

await paso('Sin errores de JavaScript', async () => { comprobar(!errores.length, errores.join(' | ')); });
console.log(fallos ? `\n${fallos} prueba(s) con fallo` : '\nTodo bien');
salir();
