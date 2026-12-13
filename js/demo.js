/* Datos de prueba ficticios de una empresa inventada (sin datos reales) para revisar el diseño. */
(function (global) {
  'use strict';

  function demo() {
    const catalogo = {
      version: 1,
      cuentas: [
        { id: 'principal', nombre: 'Cuenta operativa', color: '#2563eb' },
        { id: 'secundaria', nombre: 'Nóminas e impuestos', color: '#9333ea' },
        { id: 'ahorro', nombre: 'Reserva', color: '#0d9488' }
      ],
      partidas: ['Local', 'Suministros', 'Personal', 'Servicios', 'Seguros', 'Vehículo', 'Impuestos',
        'Marketing', 'Oficina', 'Bancos', 'Extras'],
      modosPago: ['Recibo', 'Tarjeta', 'Transferencia', 'Bizum', 'Cajero', 'Efectivo']
    };

    let n = 0;
    const c = (nombre, partida, cuentaId, frecuencia, importe, extra = {}) => Object.assign({
      id: 'c' + (++n), nombre, partida, cuentaId, frecuencia, importe,
      mesPago: 1, dia: 1, modoPago: 'Recibo', pendiente: false, notas: ''
    }, extra);

    const conceptos = [
      c('Alquiler del local', 'Local', 'principal', 'M', 650, { dia: 1 }),
      c('Nóminas', 'Personal', 'secundaria', 'M', 4200, { dia: 28, modoPago: 'Transferencia' }),
      c('Seguridad Social', 'Personal', 'secundaria', 'M', 1300, { dia: 30 }),
      c('Dietas y comidas', 'Personal', 'principal', 'M', 90, { dia: 5, modoPago: 'Tarjeta' }),
      c('Internet y telefonía', 'Suministros', 'principal', 'M', 45, { dia: 8 }),
      c('Luz', 'Suministros', 'principal', 'MH', 55, { dia: 28, notas: 'Cuota fija; la factura real varía' }),
      c('Agua', 'Suministros', 'principal', 'T', 54, { mesPago: 2, dia: 10 }),
      c('Tasa de basuras', 'Suministros', 'principal', 'C', 40, { mesPago: 5, dia: 10 }),
      c('Auditoría anual', 'Servicios', 'principal', 'A', 900, { mesPago: 9, dia: 15, modoPago: 'Transferencia' }),
      c('Seguro del local', 'Seguros', 'principal', 'A', 280, { mesPago: 11, dia: 16 }),
      c('Seguro de responsabilidad civil', 'Seguros', 'principal', 'T', 150, { mesPago: 1, dia: 1 }),
      c('Seguro de la furgoneta', 'Seguros', '', 'A', 0, { pendiente: true, notas: 'Falta saber banco, mes e importe' }),
      c('Combustible', 'Vehículo', 'principal', 'M', 160, { dia: 10, modoPago: 'Tarjeta' }),
      c('Mantenimiento de la furgoneta', 'Vehículo', 'secundaria', 'S', 250, { mesPago: 3, dia: 12, modoPago: 'Tarjeta' }),
      c('Impuesto de circulación', 'Impuestos', 'principal', 'A', 70, { mesPago: 5, dia: 12 }),
      c('IBI del local', 'Impuestos', 'secundaria', 'A', 240, { mesPago: 10, dia: 6 }),
      c('IVA trimestral', 'Impuestos', 'secundaria', 'T', 1800, { mesPago: 1, dia: 20 }),
      c('Prevención de riesgos', 'Servicios', 'secundaria', 'S', 150, { mesPago: 1, dia: 15, modoPago: 'Tarjeta' }),
      c('Licencias de software', 'Oficina', 'principal', 'M', 35, { dia: 13, modoPago: 'Tarjeta' }),
      c('Feria de primavera', 'Marketing', 'principal', 'A', 100, { mesPago: 5, dia: 10, modoPago: 'Tarjeta' }),
      c('Feria de otoño', 'Marketing', 'principal', 'A', 100, { mesPago: 11, dia: 10, modoPago: 'Tarjeta' }),
      c('Web y dominio', 'Marketing', 'principal', 'M', 22, { dia: 12, modoPago: 'Tarjeta' }),
      c('Material de oficina', 'Oficina', 'principal', 'V', 0, { modoPago: 'Tarjeta' }),
      c('Comisiones', 'Bancos', 'secundaria', 'T', 12, { mesPago: 3 }),
      c('Asesoría', 'Servicios', 'principal', 'M', 150, { dia: 3, modoPago: 'Transferencia' }),
      c('Otros', 'Extras', 'principal', 'V', 0, { modoPago: 'Cajero' })
    ];
    const id = nombre => conceptos.find(x => x.nombre === nombre).id;

    const anio = {
      anio: 2027,
      saldosIniciales: { principal: 1500, secundaria: 9000, ahorro: 12000 },
      huchasIniciales: {},
      conceptos,
      ingresos: [
        { id: 'i1', nombre: 'Cobros de clientes', cuentaId: 'principal', importe: 2400, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
        { id: 'i2', nombre: 'Cobro de proyecto', cuentaId: 'principal', importe: 2400, meses: [6, 12] },
        { id: 'i3', nombre: 'Alquiler de sala', cuentaId: 'principal', importe: 500, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
        { id: 'i4', nombre: 'Cuotas de mantenimiento', cuentaId: 'secundaria', importe: 7200, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }
      ],
      valores: {
        [id('Luz')]: { 1: { real: 120 }, 2: { real: 98.4 } },
        [id('Licencias de software')]: { 1: { pausa: true }, 2: { pausa: true }, 3: { pausa: true } },
        [id('Prevención de riesgos')]: { 1: { real: 100 } },
        [id('Material de oficina')]: { 1: { real: 64.5 } }
      },
      ingresosValores: {},
      extras: [
        { id: 'x1', nombre: 'Tarjeta: cena de Navidad', partida: 'Extras', cuentaId: 'principal', fecha: '2027-01-05', mes: 1, importe: 850, real: true },
        { id: 'x2', nombre: 'Ordenador nuevo', partida: 'Oficina', cuentaId: 'principal', fecha: '2027-04-15', mes: 4, importe: 350, real: false }
      ]
    };
    return { catalogo, anio };
  }

  global.Demo = { demo };
})(window);
