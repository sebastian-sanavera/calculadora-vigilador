// Calculadora de sueldo y aguinaldo para vigiladores, desarrollada por Sebastián Sanavera con HTML, CSS y JavaScript.
// Cada turno de noche aporta 8 h 45 min de nocturnidad. Por feriado se toman hasta 8 h normales y el resto al 100 %.
// Para calcular las extras al 50 %, se excluyen las horas al 100 % y se cuenta lo que supera las 208 h mensuales.

// Mismo módulo en el navegador, en Node y en el Worker. No necesita el DOM.
(() => {
'use strict';
const escalas = {
  julio:      { basico: 1001300, presentismo: 180000, viatico: 505500, noRem: 20000 },
  agosto:     { basico: 1020300, presentismo: 180000, viatico: 514500, noRem: 30000 },
  septiembre: { basico: 1037600, presentismo: 180000, viatico: 524000, noRem: 50000 },
  octubre:    { basico: 1053200, presentismo: 180000, viatico: 534000, noRem: 60000 },
  noviembre:  { basico: 1069000, presentismo: 180000, viatico: 545000, noRem: 70000 },
  diciembre:  { basico: 1085000, presentismo: 180000, viatico: 545000, noRem: 120000 }
};

const horasNochePorGuardia = 8.75;
const diasPorMes = { julio: 31, agosto: 31, septiembre: 30, octubre: 31, noviembre: 30, diciembre: 31 };

const periodo = 2026;
const meses = Object.keys(escalas);
function nombreMes(mes) {
  return mes[0].toUpperCase() + mes.slice(1) + ' ' + periodo;
}
function invalido(campo, mensaje, indice) {
  const error = new RangeError(mensaje);
  Object.assign(error, { campo, indice });
  throw error;
}
function cantidad(d, campo, nombre, maximo, entero = false) {
  const n = d[campo];
  if (!Number.isFinite(n) || n < 0 || n > maximo || (entero && !Number.isInteger(n))) {
    invalido(campo, 'Revisá ' + nombre + '. Ingresá ' + (entero ? 'un número entero' : 'un número') +
      (maximo < 10000 ? ' entre 0 y ' + maximo : ' mayor o igual a cero') + '.');
  }
}
function validarMes(mes) {
  if (!meses.includes(mes)) invalido('mes', 'Elegí un mes de ' + nombreMes(meses[0]) + ' a ' + nombreMes(meses[meses.length - 1]) + '.');
}
function porcentaje(datos, campo) {
  cantidad(datos, campo, 'el porcentaje de descuento', 100);
  if (Math.abs(datos[campo] * 100 - Math.round(datos[campo] * 100)) > 1e-8) {
    invalido(campo, 'El porcentaje admite hasta dos decimales.');
  }
}

// También se usa mientras el chat todavía está reuniendo los datos.
function validarDatos(tipo, d, parcial = false) {
  const tiene = k => Object.prototype.hasOwnProperty.call(d, k);
  const revisar = k => !parcial || tiene(k);
  if (revisar('mes')) validarMes(d.mes);
  if (tipo === 'aguinaldo') {
    if (revisar('neto') && (!Number.isFinite(d.neto) || d.neto <= 0 || d.neto * 100 > Number.MAX_SAFE_INTEGER ||
        Math.abs(d.neto - centavos(d.neto)) > 1e-8)) invalido('neto', 'Ingresá el mejor sueldo neto antes del embargo, con hasta dos decimales.');
    if (revisar('descuento')) porcentaje(d, 'descuento');
    if (tiene('sindicato') && typeof d.sindicato !== 'boolean') invalido('sindicato', 'Indicá sí o no.');
    return;
  }
  if (tipo !== 'sueldo') invalido('tipo', 'Elegí sueldo o aguinaldo.');
  const max = diasPorMes[d.mes] || 31;
  if (revisar('modo') && !['dias','horas'].includes(d.modo)) invalido('modo', 'Elegí días u horas.');
  if (d.modo === 'dias' && revisar('dias')) cantidad(d, 'dias', 'los días totales', max, true);
  if (d.modo === 'horas' && revisar('horas')) cantidad(d, 'horas', 'las horas totales', max * 24);
  for (const [campo, nombre] of [['noches','los días de noche'],['feriados','los feriados'],['enfermo','los días de parte enfermo']]) {
    if (revisar(campo)) cantidad(d, campo, nombre, max, true);
  }
  if (revisar('antiguedad')) cantidad(d, 'antiguedad', 'los años de antigüedad', Number.MAX_SAFE_INTEGER, true);
  if (revisar('embargo')) porcentaje(d, 'embargo');
  for (const campo of ['falto','sindicato']) {
    if (revisar(campo) && typeof d[campo] !== 'boolean') invalido(campo, 'Indicá sí o no.');
  }
  const enfermo = d.enfermo ?? 0;
  const diasDisponibles = d.modo === 'dias' ? d.dias : max;
  if (enfermo > diasDisponibles) invalido('enfermo', 'Los días de parte enfermo superan el total cargado.');
  if (d.feriados + enfermo > diasDisponibles) invalido('feriados', 'Los feriados trabajados y los días de parte enfermo superan los días disponibles.');
  if (d.modo === 'dias' && d.noches > d.dias - enfermo) invalido('noches', 'Las guardias nocturnas no pueden superar los días trabajados. Excluí los de parte enfermo.');
  if (d.modo !== 'horas') return;
  const trabajadas = d.horas - enfermo * 8;
  if (trabajadas < 0) invalido('enfermo', 'Los días de parte enfermo superan el total cargado.');
  if (d.noches * horasNochePorGuardia > trabajadas + 1e-9) invalido('noches', 'La nocturnidad supera las horas trabajadas. Excluí las horas de parte enfermo.');
  if (d.feriados === 0 && tiene('horasFeriados') && (!Array.isArray(d.horasFeriados) || d.horasFeriados.length)) {
    invalido('horasFeriados', 'La cantidad de duraciones tiene que coincidir con los feriados trabajados.');
  }
  if (d.feriados > 0 && (!parcial || tiene('horasFeriados'))) {
    if (!Array.isArray(d.horasFeriados) || d.horasFeriados.length !== d.feriados) invalido('horasFeriados', 'Indicá las horas de cada feriado trabajado.');
    let suma = 0;
    for (const [i, horas] of d.horasFeriados.entries()) {
      if (!Number.isFinite(horas) || horas <= 0 || horas > 24) invalido('horasFeriados', 'Ingresá una duración mayor a cero y hasta 24 h para cada feriado.', i);
      suma += horas;
      if (suma > trabajadas + 1e-9) invalido('horasFeriados', 'Las horas de feriado superan las horas trabajadas. Excluí las horas de parte enfermo.', i);
    }
  }
}

function centavos(x) {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

function leerPesos(valor) {
  const texto = valor.trim().replace(/^(?:ARS\s*)?\$\s*/i, '');
  if (/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(texto)) {
    return Number(texto.replace(/\./g, '').replace(',', '.'));
  }
  return /^\d+\.\d{1,2}$/.test(texto) ? Number(texto) : NaN;
}

function sueldo(d) {
  validarDatos('sueldo', d);
  const e = escalas[d.mes];
  const { enfermo, antiguedad: antigAnios, embargo: embargoPct, sindicato: afiliado, falto } = d;
  const horasEnfermo = enfermo * 8;
  const horasTotales = d.modo === 'horas' ? d.horas : (d.dias - enfermo) * 12 + horasEnfermo;
  const horasNocturnas = d.noches * horasNochePorGuardia;
  let normalesFeriado = 0;
  let horasAl100 = 0;
  for (let i = 0; i < d.feriados; i++) {
    const duracion = d.modo === 'horas' ? d.horasFeriados[i] : 12;
    normalesFeriado += Math.min(8, duracion);
    horasAl100 += Math.max(0, duracion - 8);
  }
  const hayTrabajo = horasTotales > 0;

  const basico = hayTrabajo ? e.basico : 0;
  const presentismo = hayTrabajo && !falto ? e.presentismo : 0;
  const viatico = hayTrabajo ? centavos(e.viatico * Math.max(0, 25 - enfermo) / 25) : 0;
  const noRem = hayTrabajo ? e.noRem : 0;

  const antiguedad = centavos(basico * antigAnios / 100);

  // Se conserva el valor hora de escala; la falta solo elimina el adicional mensual.
  const baseHora = hayTrabajo ? (basico + e.presentismo + antiguedad) / 200 : 0;

  const horasComputables = horasTotales - horasAl100;
  const horasExtra50 = Math.max(0, horasComputables - 208);
  const extras50 = centavos(horasExtra50 * baseHora * 1.5);
  const pagoFeriados = centavos((normalesFeriado + 2 * horasAl100) * baseHora);
  const nocturnidad = centavos(
    horasNocturnas * basico * 0.001 * (1 + antigAnios / 100)
  );

  const remunerativo = centavos(
    basico + presentismo + antiguedad + extras50 + pagoFeriados + nocturnidad
  );
  const noRemunerativo = centavos(viatico + noRem);
  const bruto = centavos(remunerativo + noRemunerativo);

  // Redondeo concepto por concepto, como en el recibo.
  const jub = centavos(remunerativo * 0.11);
  const ley = centavos(remunerativo * 0.03);
  const obraSocial = centavos(remunerativo * 0.03);
  const osNoRem = centavos(noRem * 0.03);

  // No afiliado: aporte solidario 2% del básico.
  // Afiliado: cuota sindical 3% sobre remunerativos + suma no remunerativa de acuerdo.
  const solidario = afiliado ? 0 : centavos(basico * 0.02);
  const cuotaSindical = afiliado ? centavos((remunerativo + noRem) * 0.03) : 0;

  const descuentosSinEmbargo = centavos(
    jub + ley + obraSocial + solidario + cuotaSindical + osNoRem
  );

  // Según el recibo real de agosto 2026, el embargo porcentual se calcula
  // sobre el bruto menos Jubilación, Ley 19.032, Obra Social y APOS sobre
  // la suma no remunerativa. El aporte solidario/cuota sindical se descuenta
  // aparte y NO reduce la base del embargo.
  const baseEmbargo = centavos(bruto - jub - ley - obraSocial - osNoRem);
  const embargo = centavos(baseEmbargo * (embargoPct / 100));

  const totalDescuentos = centavos(descuentosSinEmbargo + embargo);
  const neto = centavos(bruto - totalDescuentos);

  const sacBruto = centavos(remunerativo / 2);
  const sacJub = centavos(sacBruto * 0.11);
  const sacLey = centavos(sacBruto * 0.03);
  const sacOS = centavos(sacBruto * 0.03);
  const sacSind = afiliado ? centavos(sacBruto * 0.03) : 0;
  const sacEmb = centavos((sacBruto - sacJub - sacLey - sacOS) * embargoPct / 100);
  const sacDesc = centavos(sacJub + sacLey + sacOS + sacSind + sacEmb);
  const sacNeto = centavos(sacBruto - sacDesc);
  return {
    bruto, totalDescuentos, neto, basico, presentismo, antiguedad, extras50, pagoFeriados,
    nocturnidad, viatico, noRem, remunerativo, jub, ley, obraSocial, solidario, cuotaSindical,
    osNoRem, embargo, baseHora, horasTotales, horasComputables, horasExtra50, normalesFeriado,
    horasAl100, horasNocturnas, horasEnfermo, viaticoEscala: e.viatico,
    pagoEnfermo: centavos(horasEnfermo * baseHora), viaticoDiario: centavos(e.viatico / 25),
    descuentoViatico: -centavos(e.viatico - viatico),
    sac: {sBruto:sacBruto, sJub:sacJub, sLey:sacLey, sOS:sacOS, sSind:sacSind, sEmb:sacEmb, sDesc:sacDesc, sNeto:sacNeto}
  };
}
function aguinaldo(d) {
  validarDatos('aguinaldo', d);
  const escala = escalas[d.mes];
  const neto = d.neto;
  const afiliado = d.sindicato === true;
  // Invertir el neto antes del embargo con los mismos descuentos de Sueldo.
  const fijo = escala.viatico + escala.noRem * 0.97 - (afiliado ? escala.noRem * 0.03 : escala.basico * 0.02);
  const rem = centavos((neto - fijo) / (afiliado ? 0.80 : 0.83));
  if (rem <= 0) {
    invalido('neto', 'El importe ingresado no permite estimar un remunerativo positivo.');
  }
  const bruto = centavos(rem / 2);
  const jub = centavos(bruto * 0.11);
  const ley = centavos(bruto * 0.03);
  const os = centavos(bruto * 0.03);
  const porcentajeSac = d.descuento / 100;
  const emb = centavos((bruto - jub - ley - os) * porcentajeSac);
  const cuotaSindical = afiliado ? centavos(bruto * 0.03) : 0;
  const desc = centavos(jub + ley + os + cuotaSindical + emb);
  return { remunerativo: rem, bruto, jub, ley, os, cuotaSindical, embargo: emb, totalDescuentos: desc, neto: centavos(bruto - desc) };
}

const motor = Object.freeze({ periodo, meses, diasPorMes, nombreMes, centavos, leerPesos, validarDatos, sueldo, aguinaldo });
if (typeof module !== 'undefined' && module.exports) module.exports = motor;
else globalThis.Liquidacion = motor;
})();
