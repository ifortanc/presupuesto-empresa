// Fabrica un fichero Norma 43 con movimientos INVENTADOS, para las pruebas.
const n = (v, ancho) => String(Math.round(v)).padStart(ancho, '0');
const f = iso => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);

export function ficheroQ43(movs, { saldo = 1000, cuenta = '0000000000' } = {}) {
  const cta = '9999' + '0001' + cuenta;
  const lineas = ['11' + cta + f(movs[0][0]) + f(movs[movs.length - 1][0]) + '2' + n(saldo * 100, 14) + '9783EMPRESA INVENTADA'];
  let debe = 0, haber = 0, nd = 0, nh = 0;
  movs.forEach(([fecha, importe, texto]) => {
    const c = Math.round(Math.abs(importe) * 100);
    if (importe < 0) { debe += c; nd++; } else { haber += c; nh++; }
    lineas.push('22    0001' + f(fecha) + f(fecha) + '99000' + (importe < 0 ? '1' : '2') + n(c, 14) + '0'.repeat(10) + ' '.repeat(28));
    lineas.push('2301' + texto.padEnd(76));
  });
  const fin = saldo * 100 + haber - debe;
  lineas.push('33' + cta + n(nd, 5) + n(debe, 14) + n(nh, 5) + n(haber, 14) + (fin < 0 ? '1' : '2') + n(Math.abs(fin), 14) + '978');
  lineas.push('88' + '9'.repeat(18) + n(lineas.length, 6));
  return lineas.map(l => l.padEnd(80)).join('\r\n') + '\r\n';
}

export const MOVS = [
  ['2026-10-01', -650, 'ALQUILER LOCAL INVENTADO'], ['2026-10-05', 2400, 'CLIENTE FICTICIO SL FRA 101'],
  ['2026-10-10', -280, 'SEGURO INVENTADO POLIZA 555'], ['2026-10-12', -45.5, 'TELEFONIA FICTICIA 10'],
  ['2026-11-01', -650, 'ALQUILER LOCAL INVENTADO'], ['2026-11-05', 2400, 'CLIENTE FICTICIO SL FRA 117'],
  ['2026-11-12', -47.9, 'TELEFONIA FICTICIA 11'], ['2026-12-01', -650, 'ALQUILER LOCAL INVENTADO']
];
