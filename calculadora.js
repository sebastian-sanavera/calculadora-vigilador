// Calculadora de sueldo y aguinaldo para vigiladores, desarrollada por Sebastián Sanavera con HTML, CSS y JavaScript.
// Cada turno de noche aporta 8 h 45 min de nocturnidad. Por feriado se toman hasta 8 h normales y el resto al 100 %.
// Para calcular las extras al 50 %, se excluyen las horas al 100 % y se cuenta lo que supera las 208 h mensuales.

const escalas = {
  julio:      { basico: 1001300, presentismo: 180000, viatico: 505500, noRem: 20000 },
  agosto:     { basico: 1020300, presentismo: 180000, viatico: 514500, noRem: 30000 },
  septiembre: { basico: 1037600, presentismo: 180000, viatico: 524000, noRem: 50000 },
  octubre:    { basico: 1053200, presentismo: 180000, viatico: 534000, noRem: 60000 },
  noviembre:  { basico: 1069000, presentismo: 180000, viatico: 545000, noRem: 70000 },
  diciembre:  { basico: 1085000, presentismo: 180000, viatico: 545000, noRem: 120000 }
};

const el = id => document.getElementById(id);
const horasNochePorGuardia = 8.75;
const diasPorMes = { julio: 31, agosto: 31, septiembre: 30, octubre: 31, noviembre: 30, diciembre: 31 };

function actualizarCampos() {
  const porHoras = el('porHoras').checked;
  el('camposDias').hidden = porHoras;
  el('camposHoras').hidden = !porHoras;

  const maxDias = diasPorMes[el('mes').value] ?? 31;
  for (const id of ['dias', 'noches', 'feriados', 'enfermo']) el(id).max = maxDias;
  el('horas').max = maxDias * 24;
  const contenedor = el('detalleFeriados');
  const cantidad = el('feriados').valueAsNumber;
  const mostrar = porHoras && Number.isInteger(cantidad) && cantidad > 0 && cantidad <= maxDias;
  contenedor.hidden = !mostrar;
  // Conservá la carga si se alterna entre modos o se corrige la cantidad.
  if (mostrar) {
    while (contenedor.children.length < cantidad) {
      const numero = contenedor.children.length + 1;
      const campo = document.createElement('div');
      campo.className = 'field';
      campo.innerHTML = `<label class="field-label" for="feriado${numero}">Horas trabajadas en el feriado ${numero}</label>
        <input id="feriado${numero}" type="number" min="0" max="24" step="any" inputmode="decimal" placeholder="Ej. 12" required>`;
      contenedor.append(campo);
    }
    Array.from(contenedor.children).forEach((campo, i) => campo.hidden = i >= cantidad);
  }
}

function limpiarResultado() {
  el('resultado').hidden = true;
  el('errorSueldo').hidden = true;
}

el('formSueldo').addEventListener('input', () => {
  limpiarResultado();
  actualizarCampos();
});
el('formSueldo').addEventListener('submit', event => {
  event.preventDefault();
  if (guiado && paso < pasos.length - 1) {
    const campo = el(pasos[paso]);
    if (!campo.reportValidity()) return;
    if (campo.id === 'noches' && Number(campo.value) > Number(el('dias').value)) {
      errorSueldo(campo, 'Las noches no pueden superar los días totales.');
      return;
    }
    paso++;
    mostrarPaso();
  } else calcular();
});
const pasos = ['mes','dias','noches','feriados','enfermo','antiguedad','falto','sindicato','embargo'];
const preguntas = ['¿Qué mes querés calcular?', '¿Cuántos días sumaste en el mes?', '¿Cuántos días trabajaste de noche?', '¿Cuántos feriados trabajaste?', '¿Cuántos días estuviste de parte enfermo?', '¿Cuántos años de antigüedad tenés?'];
const etiquetas = preguntas.map((_, i) => el(pasos[i]).labels[0].textContent);
let paso = 0;
let guiado = true;
let completoPorHoras = false;
function mostrarPaso() {
  el('formSueldo').classList.toggle('guiado', guiado);
  el('formSueldo').classList.toggle('paso-numerico', guiado && el(pasos[paso]).type === 'number');
  pasos.forEach((id, i) => {
    const control = el(id);
    const grupo = control.closest('.field, .check-row');
    grupo.toggleAttribute('data-otro-paso', i !== paso);
    if (id === 'falto') grupo.nextElementSibling.toggleAttribute('data-otro-paso', i !== paso);
    if (i < preguntas.length) control.labels[0].textContent = guiado ? preguntas[i] : etiquetas[i];
  });
  el('atras').hidden = !guiado || paso === 0;
  el('avance').hidden = el('barra').hidden = !guiado;
  el('avance').textContent = 'Por días · Paso ' + (paso + 1) + ' de ' + pasos.length;
  el('barra').value = paso + 1;
  el('seguir').textContent = guiado && paso < pasos.length - 1 ? 'Continuar' : 'Calcular sueldo';
}
el('atras').onclick = () => { paso--; limpiarResultado(); mostrarPaso(); };
function cambiarModo(pasoAPaso) {
  if (guiado === pasoAPaso) return;
  if (!guiado) completoPorHoras = el('porHoras').checked;
  guiado = pasoAPaso;
  el(guiado || !completoPorHoras ? 'porDias' : 'porHoras').checked = true;
  limpiarResultado();
  actualizarCampos();
  mostrarPaso();
}
actualizarCampos();
mostrarPaso();

function errorSueldo(campo, mensaje) {
  el('errorSueldo').textContent = mensaje;
  el('errorSueldo').hidden = false;
  if (guiado && pasos.includes(campo.id)) { paso = pasos.indexOf(campo.id); mostrarPaso(); }
  campo.focus();
  campo.setCustomValidity(mensaje);
  campo.reportValidity();
  campo.setCustomValidity('');
  return null;
}

function leerJornada() {
  actualizarCampos();
  for (const campo of el('formSueldo').querySelectorAll('input[type="number"]')) {
    if (!campo.closest('[hidden]') && !campo.validity.valid) {
      return errorSueldo(campo, campo.labels[0].textContent + ' · ' + campo.validationMessage);
    }
  }
  const porHoras = el('porHoras').checked;
  const dias = el('dias').valueAsNumber;
  const enfermo = Number(el('enfermo').value);
  const feriados = Number(el('feriados').value);
  const horasEnfermo = enfermo * 8;
  const horasTotales = porHoras ? el('horas').valueAsNumber : (dias - enfermo) * 12 + horasEnfermo;
  const trabajadas = horasTotales - horasEnfermo;
  if (trabajadas < 0) {
    return errorSueldo(el('enfermo'), 'Los días de parte enfermo superan el total cargado.');
  }
  if (feriados + enfermo > (porHoras ? diasPorMes[el('mes').value] : dias)) {
    return errorSueldo(el('feriados'), 'Los feriados trabajados y los días de parte enfermo superan los días disponibles.');
  }
  if (!porHoras && el('noches').valueAsNumber > dias - enfermo) {
    return errorSueldo(el('noches'), 'Las guardias nocturnas no pueden superar los días trabajados. Excluí los de parte enfermo.');
  }

  const horasNocturnas = el('noches').valueAsNumber * horasNochePorGuardia;
  if (horasNocturnas > trabajadas + 1e-9) {
    return errorSueldo(el('noches'), 'La nocturnidad supera las horas trabajadas. Excluí las horas de parte enfermo.');
  }

  let normalesFeriado = 0;
  let horasAl100 = 0;
  for (let i = 1; i <= feriados; i++) {
    const duracion = porHoras ? el('feriado' + i).valueAsNumber : 12;
    if (duracion === 0) return errorSueldo(el('feriado' + i), 'Ingresá una duración mayor a cero para este feriado.');
    normalesFeriado += Math.min(8, duracion);
    horasAl100 += Math.max(0, duracion - 8);
    if (normalesFeriado + horasAl100 > trabajadas + 1e-9) {
      return errorSueldo(el('feriado' + i), 'Las horas de feriado superan las horas trabajadas. Excluí las horas de parte enfermo.');
    }
  }
  return { horasTotales, horasNocturnas, normalesFeriado, horasAl100, enfermo, horasEnfermo };
}

function centavos(x) {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

function pesos(x) {
  return x.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function setMoney(id, val) {
  document.getElementById(id).textContent = pesos(centavos(val));
}


function activarCamposCero() {
  document.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener('focus', () => {
      if (input.value === '0' || input.value === '0.00' || input.value === '0,00') {
        input.value = '';
      }
    });

    input.addEventListener('blur', () => {
      if (input.value.trim() === '' && !input.validity.badInput) {
        input.value = '0';
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', activarCamposCero);

function calcular() {
  const mes = document.getElementById('mes').value;
  const e = escalas[mes];

  const nombresMes = {
    julio: 'Julio 2026',
    agosto: 'Agosto 2026',
    septiembre: 'Septiembre 2026',
    octubre: 'Octubre 2026',
    noviembre: 'Noviembre 2026',
    diciembre: 'Diciembre 2026'
  };

  limpiarResultado();
  if (!el('mes').reportValidity()) return;
  const jornada = leerJornada();
  if (!jornada) return;
  const { horasTotales, horasNocturnas, normalesFeriado, horasAl100, enfermo, horasEnfermo } = jornada;
  const antigAnios = Number(el('antiguedad').value);
  const embargoPct = Number(el('embargo').value);
  const afiliado = el('sindicato').checked;
  const hayTrabajo = horasTotales > 0;

  const basico = hayTrabajo ? e.basico : 0;
  const falto = document.getElementById("falto").checked;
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

  document.getElementById('rMes').textContent = nombresMes[mes];
  setMoney('rBasico', basico);
  setMoney('rPresentismo', presentismo);
  document.getElementById('presentismoLabel').textContent = falto ? 'Presentismo perdido por falta' : 'Adic. presentismo';
  setMoney('rAntiguedad', antiguedad);
  setMoney('rExtras', extras50);
  setMoney('rFeriados', pagoFeriados);
  setMoney('rNoche', nocturnidad);
  setMoney('rViatico', viatico);
  document.getElementById('detalleEnfermedad').hidden = !enfermo;
  document.getElementById('eDias').textContent = enfermo;
  document.getElementById('eHoras').textContent = horasEnfermo + ' h';
  setMoney('eHora', baseHora);
  setMoney('ePago', centavos(horasEnfermo * baseHora));
  setMoney('eViatico', e.viatico);
  setMoney('eDiario', centavos(e.viatico / 25));
  setMoney('eDescuento', -centavos(e.viatico - viatico));
  setMoney('eRestante', viatico);

  setMoney('rNoRem', noRem);
  setMoney('rBruto', bruto);

  setMoney('dJub', jub);
  setMoney('dLey', ley);
  setMoney('dOS', obraSocial);
  setMoney('dSolidario', solidario);
  setMoney('dSindicato', cuotaSindical);
  setMoney('dOSNoRem', osNoRem);
  setMoney('dEmbargo', embargo);
  setMoney('dTotal', totalDescuentos);
  setMoney('rNeto', neto);

  const sacBruto = centavos(remunerativo / 2);
  const sacJub = centavos(sacBruto * 0.11);
  const sacLey = centavos(sacBruto * 0.03);
  const sacOS = centavos(sacBruto * 0.03);
  const sacSind = afiliado ? centavos(sacBruto * 0.03) : 0;
  const sacEmb = centavos((sacBruto - sacJub - sacLey - sacOS) * embargoPct / 100);
  const sacDesc = centavos(sacJub + sacLey + sacOS + sacSind + sacEmb);
  const sacNeto = centavos(sacBruto - sacDesc);
  for (const [id, val] of Object.entries({sBruto:sacBruto,sJub:sacJub,sLey:sacLey,sOS:sacOS,sSind:sacSind,sEmb:sacEmb,sDesc:sacDesc,sNeto:sacNeto})) setMoney(id,val);

  el('filaNoche').hidden = horasNocturnas === 0;
  const h = valor => valor.toLocaleString('es-AR', { maximumFractionDigits: 6 }) + ' h';
  const detalle = [
    'Total del mes: ' + h(horasTotales),
    'Computables para el umbral de 208 h: ' + h(horasComputables),
    'Extras al 50%: ' + h(horasExtra50)
  ];
  if (normalesFeriado) detalle.push('Feriados: ' + h(normalesFeriado) + ' normales + ' + h(horasAl100) + ' al 100%');
  if (enfermo) detalle.push('Parte enfermo incluido: ' + h(horasEnfermo));
  if (horasNocturnas) {
    const minutos = Math.round(horasNocturnas * 60);
    detalle.push('Nocturnidad: ' + Math.floor(minutos / 60) + ' h ' + (minutos % 60) + ' min');
  }
  el('detalleHoras').textContent = detalle.join(' · ');
  el('resultado').hidden = false;
  mostrarNeto('rNeto');
}

let observadorNeto;
let pulsoNeto;
function mostrarNeto(id) {
  const destino = document.getElementById(id).closest('.neto');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  destino.tabIndex = -1;
  destino.focus({ preventScroll: true });
  const centrar = () => destino.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
  centrar();
  // Android puede terminar de cerrar el teclado después de mostrar el resultado.
  const ventana = window.visualViewport;
  ventana?.addEventListener('resize', centrar);
  setTimeout(() => ventana?.removeEventListener('resize', centrar), 600);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    centrar();
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    observadorNeto?.disconnect();
    pulsoNeto?.cancel();
    if (id === 'rNeto' && !reducir) {
      observadorNeto = new IntersectionObserver(([entrada], observador) => {
        if (entrada.intersectionRatio < 0.5) return;
        observador.disconnect();
        pulsoNeto = destino.animate([
          { backgroundColor: '#102218', borderColor: '#2b7449' },
          { backgroundColor: '#20452e', borderColor: '#60df93', offset: 0.5 },
          { backgroundColor: '#102218', borderColor: '#2b7449' }
        ], { duration: 850, iterations: 3, easing: 'ease-in-out' });
      }, { rootMargin: '0px', threshold: 0.5 });
      observadorNeto.observe(destino);
    }

  }));
}

function pestana(activa) {
  const esSueldo = activa === 'S' || activa === 'F';
  if (esSueldo) cambiarModo(activa === 'S');
  el('panelS').hidden = !esSueldo;
  el('panelA').hidden = activa !== 'A';
  el('panelI').hidden = activa !== 'I';
  for (const id of ['S','F','A','I']) {
    el('tab' + id).setAttribute('aria-selected', String(id === activa));
  }
  window.scrollTo(0, 0);
}
function leerPesos(valor) {
  const texto = valor.trim().replace(/^(?:ARS\s*)?\$\s*/i, '');
  if (/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(texto)) {
    return Number(texto.replace(/\./g, '').replace(',', '.'));
  }
  return /^\d+\.\d{1,2}$/.test(texto) ? Number(texto) : NaN;
}

function calcularRapido() {
  el('qResultado').hidden = true;
  el('qError').textContent = '';
  const importe = el('qNeto');
  const campos = [el('qMes'), importe, el('qPctSac')];
  if (!campos.every(campo => campo.reportValidity())) return;
  const neto = leerPesos(importe.value);
  if (!Number.isFinite(neto) || neto <= 0) {
    el('qError').textContent = 'Ingresá un importe mayor a cero.';
    return;
  }
  const escala = escalas[el('qMes').value];
  const fijo = escala.viatico + escala.noRem * 0.97 - escala.basico * 0.02;
  const rem = centavos((neto - fijo) / 0.83);
  if (rem <= 0) {
    el('qError').textContent = 'El importe ingresado no permite estimar un remunerativo positivo.';
    return;
  }
  const bruto = centavos(rem / 2);
  const jub = centavos(bruto * 0.11);
  const ley = centavos(bruto * 0.03);
  const os = centavos(bruto * 0.03);
  const porcentajeSac = Number(el('qPctSac').value) / 100;
  const emb = centavos((bruto - jub - ley - os) * porcentajeSac);
  const desc = centavos(jub + ley + os + emb);
  const conceptos = { Rem: rem, Bruto: bruto, Jub: jub, Ley: ley, OS: os, Emb: emb, Desc: desc, Final: centavos(bruto - desc) };
  for (const [id, valor] of Object.entries(conceptos)) setMoney('q' + id, valor);
  el('qResultado').hidden = false;
  mostrarNeto('qFinal');
}

el('panelA').addEventListener('input', () => {
  el('qResultado').hidden = true;
  el('qError').textContent = '';
});
for (const id of ['S', 'F', 'A', 'I']) {
  el('tab' + id).addEventListener('click', () => pestana(id));
}
el('calcularAguinaldo').addEventListener('click', calcularRapido);

function acomodarAcciones() {
  if (!document.activeElement?.matches('#formSueldo.guiado input[type="number"]')) return;
  const vista = window.visualViewport;
  const bordeVisible = vista ? vista.offsetTop + vista.height : window.innerHeight;
  const exceso = el('seguir').getBoundingClientRect().bottom + 12 - bordeVisible;
  if (exceso > 1) window.scrollBy(0, Math.ceil(exceso));
}
function alCambiarTeclado() { requestAnimationFrame(acomodarAcciones); }
el('formSueldo').addEventListener('focusin', alCambiarTeclado);
window.visualViewport?.addEventListener('resize', alCambiarTeclado);
window.addEventListener('resize', alCambiarTeclado);
