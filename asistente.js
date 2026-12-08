// El sitio publicado puede indicar su API definitiva con un meta "asistente-api".
(() => {
  const porId = id => document.getElementById(id);
  const panel = porId('panelI'), lista = porId('mensajes'), caja = porId('chatTexto');
  const enviar = porId('chatEnviar'), indicador = porId('chatEstado');
  const endpoint = document.querySelector('meta[name="asistente-api"]')?.content || '/api/chat';
  const acceso = new URLSearchParams(location.hash.slice(1)).get('acceso');
  let invitacion = acceso || '';
  try {
    if (acceso) sessionStorage.setItem('acceso-asistente', acceso);
    else invitacion = sessionStorage.getItem('acceso-asistente') || '';
  } catch { /* También funciona en memoria. */ }
  if (acceso) {
    history.replaceState(null,'',location.pathname + location.search);
    pestana('I');
  }
  let hilo = null;
  let pendiente = false;
  const elemento = (tag, texto) => {
    const n = document.createElement(tag);
    n.textContent = texto;
    return n;
  };
  const alFinal = () => { lista.scrollTop = lista.scrollHeight; };
  function burbuja(texto, clase = '') {
    const n = elemento('div', texto);
    n.className = 'burbuja ' + clase;
    lista.append(n);
    alFinal();
    return n;
  }
  const etiquetas = {dias:'Días totales', horas:'Horas totales', noches:'Días de noche', feriados:'Feriados',
    horasFeriados:'Horas por feriado', enfermo:'Días de parte enfermo', antiguedad:'Años de antigüedad',
    falto:'Tuviste alguna falta', sindicato:'Afiliación a UPSRA', embargo:'Embargo del sueldo',
    neto:'Mejor sueldo neto antes del embargo', descuento:'Descuento del aguinaldo'};
  function mostrarResultado(texto, r) {
    const b = burbuja('');
    b.append(elemento('h3', texto + ' · ' + Liquidacion.nombreMes(r.datos.mes)));
    const dl = document.createElement('dl');
    for (const [titulo, valor] of [['Bruto',r.bruto],['Descuentos',r.descuentos],['Neto',r.neto]]) {
      const fila = document.createElement('div');
      if (titulo === 'Neto') fila.className = 'importe-neto';
      fila.append(elemento('dt',titulo), elemento('dd',pesos(valor)));
      dl.append(fila);
    }
    const det = document.createElement('details');
    det.append(elemento('summary','Datos usados'));
    const ul = document.createElement('ul');
    for (const [k, etiqueta] of Object.entries(etiquetas)) {
      const v = r.datos[k];
      if (v === undefined) continue;
      let dato = typeof v === 'boolean' ? (v ? 'Sí' : 'No') : Array.isArray(v) ? v.join(' / ') : v.toLocaleString('es-AR');
      if (k === 'neto') dato = pesos(v);
      if (k === 'embargo' || k === 'descuento') dato += ' %';
      ul.append(elemento('li',etiqueta + ': ' + dato));
    }
    if (r.tipo === 'aguinaldo') ul.append(elemento('li','Semestre completo, sin afiliación a UPSRA y con viático y suma no remunerativa completos.'));
    det.append(ul);
    b.append(dl,det);
    alFinal();
  }
  let altoSinTeclado = 0;
  let anchoAnterior = 0;
  function ajustarVista() {
    if (panel.hidden) return;
    const v = window.visualViewport;
    const alto = v?.height || innerHeight, ancho = v?.width || innerWidth;
    const editando = document.activeElement === caja && matchMedia('(pointer: coarse)').matches;
    if (!editando || Math.abs(ancho - anchoAnterior) > 20) altoSinTeclado = alto;
    anchoAnterior = ancho;
    const conTeclado = editando && (altoSinTeclado - alto > 65 || (navigator.virtualKeyboard?.boundingRect.height || 0) > 0);
    document.body.classList.toggle('editando-chat', conTeclado);
    panel.style.setProperty('--chat-top',(v?.offsetTop || 0) + 'px');
    panel.style.setProperty('--chat-alto',alto + 'px');
  }
  function cambioFoco() {
    if (panel.hidden) document.body.classList.remove('editando-chat');
    else ajustarVista();
  }
  lista.addEventListener('toggle', alFinal, true);
  caja.addEventListener('focus', cambioFoco);
  caja.addEventListener('blur', () => requestAnimationFrame(cambioFoco));
  enviar.addEventListener('pointerdown', e => { if (document.activeElement === caja) e.preventDefault(); });
  window.addEventListener('pestana-cambiada', cambioFoco);
  window.addEventListener('resize', ajustarVista);
  window.visualViewport?.addEventListener('resize', ajustarVista);
  window.visualViewport?.addEventListener('scroll', ajustarVista);
  ajustarVista();
  porId('chatForm').addEventListener('submit', async event => {
    event.preventDefault();
    const mensaje = caja.value.trim();
    if (!mensaje || pendiente) return;
    if (!invitacion) { burbuja('Para conversar, abrí la invitación de esta prueba.', 'fallo'); return; }
    pendiente = enviar.disabled = true;
    caja.value = '';
    burbuja(mensaje,'propia');
    indicador.textContent = 'Escribiendo…';
    const puntos = burbuja('');
    puntos.setAttribute('aria-hidden','true');
    puntos.innerHTML = '<span class="puntos"><i></i><i></i><i></i></span>';
    const control = new AbortController();
    const tiempo = setTimeout(() => control.abort(), 45000);
    try {
      const res = await fetch(endpoint,{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',signal:control.signal,
        headers:{'Content-Type':'application/json','Authorization':'Bearer ' + invitacion},body:JSON.stringify({mensaje,hilo})});
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) hilo = null;
        throw Error(data.error || 'No se pudo procesar el mensaje.');
      }
      hilo = data.hilo;
      if (data.resultado) mostrarResultado(data.texto,data.resultado);
      else burbuja(data.texto);
    } catch (err) {
      burbuja(err instanceof TypeError || err.name === 'AbortError' || err instanceof SyntaxError ? 'No hubo respuesta. Podés reenviar tu mensaje.' : err.message,'fallo');
      if (!caja.value) caja.value = mensaje;
    } finally {
      clearTimeout(tiempo);
      puntos.remove();
      indicador.textContent = 'Sueldo y aguinaldo';
      pendiente = enviar.disabled = false;
      alFinal();
    }
  });
})();
