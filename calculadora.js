// Calculadora de sueldo y aguinaldo para vigiladores, desarrollada por Sebastián Sanavera con HTML, CSS y JavaScript.
// Cada turno de noche aporta 8 h 45 min de nocturnidad. Por feriado se toman hasta 8 h normales y el resto al 100 %.
// Para calcular las extras al 50 %, se excluyen las horas al 100 % y se cuenta lo que supera las 208 h mensuales.

const { diasPorMes, meses, nombreMes, centavos, leerPesos } = globalThis.Liquidacion;
const el = id => document.getElementById(id);
for (const id of ['mes', 'qMes']) {
  for (const mes of meses) el(id).add(new Option(nombreMes(mes), mes));
}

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

function leerDatosSueldo() {
  actualizarCampos();
  for (const campo of el('formSueldo').querySelectorAll('input[type="number"]')) {
    if (!campo.closest('[hidden]') && !campo.validity.valid) {
      return errorSueldo(campo, campo.labels[0].textContent + ' · ' + campo.validationMessage);
    }
  }
  const d = { mes: el('mes').value, modo: el('porHoras').checked ? 'horas' : 'dias',
    falto: el('falto').checked, sindicato: el('sindicato').checked };
  for (const id of [d.modo, 'enfermo', 'feriados', 'noches', 'antiguedad', 'embargo']) d[id] = Number(el(id).value);
  if (d.modo === 'horas') {
    d.horasFeriados = Array.from({length: d.feriados}, (_, i) => el('feriado' + (i + 1)).valueAsNumber);
  }
  return d;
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
  limpiarResultado();
  if (!el('mes').reportValidity()) return;
  const datos = leerDatosSueldo();
  if (!datos) return;
  let r;
  try { r = Liquidacion.sueldo(datos); }
  catch (err) {
    const id = err.campo === 'horasFeriados' ? 'feriado' + ((err.indice ?? 0) + 1) : err.campo;
    return errorSueldo(el(id), err.message);
  }
  const { mes, enfermo, falto } = datos;
  const { bruto, totalDescuentos, neto, basico, presentismo, antiguedad, extras50, pagoFeriados,
    nocturnidad, viatico, noRem, jub, ley, obraSocial, solidario, cuotaSindical, osNoRem, embargo,
    baseHora, horasTotales, horasNocturnas, normalesFeriado, horasAl100, horasEnfermo,
    horasComputables, horasExtra50 } = r;
  document.getElementById('rMes').textContent = nombreMes(mes);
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
  setMoney('ePago', r.pagoEnfermo);
  setMoney('eViatico', r.viaticoEscala);
  setMoney('eDiario', r.viaticoDiario);
  setMoney('eDescuento', r.descuentoViatico);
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

  for (const [id, val] of Object.entries(r.sac)) setMoney(id, val);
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
  document.body.classList.toggle('info-abierta', activa === 'I');
  window.dispatchEvent(new Event('pestana-cambiada'));
  window.scrollTo(0, 0);
}
function calcularRapido() {
  el('qResultado').hidden = true;
  el('qError').textContent = '';
  const importe = el('qNeto');
  const campos = [el('qMes'), importe, el('qPctSac')];
  if (!campos.every(campo => campo.reportValidity())) return;
  let r;
  try { r = Liquidacion.aguinaldo({mes: el('qMes').value, neto: leerPesos(importe.value), descuento: Number(el('qPctSac').value), sindicato: el('qAfiliado').checked}); }
  catch (err) { el('qError').textContent = err.message; return; }
  const conceptos = { Rem: r.remunerativo, Bruto: r.bruto, Jub: r.jub, Ley: r.ley, OS: r.os, Sind: r.cuotaSindical, Emb: r.embargo, Desc: r.totalDescuentos, Final: r.neto };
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
