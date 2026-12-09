// El sitio publicado puede indicar su API definitiva con un meta "asistente-api".
(() => {
  const porId = id => document.getElementById(id);
  const panel = porId('panelI'), lista = porId('mensajes'), caja = porId('chatTexto');
  const enviar = porId('chatEnviar'), indicador = porId('chatEstado');
  const endpoint = document.querySelector('meta[name="asistente-api"]')?.content || '/api/chat';
  const perfil = porId('perfil');
  porId('abrirPerfil').onclick = () => perfil.showModal();
  perfil.onclick = e => { if (e.target === perfil) perfil.close(); };
  let hilo = null;
  let pendiente = false;
  const elemento = (tag, texto) => {
    const n = document.createElement(tag);
    n.textContent = texto;
    return n;
  };
  // Markdown básico, sin interpretar HTML del modelo ni de los usuarios.
  function formato(n, texto) {
    n.style.whiteSpace = 'pre-wrap';
    const fuente = String(texto ?? '').replace(/\r\n?/g, '\n');
    const inline = (destino, linea) => {
      const patron = /(\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_)/g;
      let cursor = 0;
      for (const m of linea.matchAll(patron)) {
        destino.append(linea.slice(cursor,m.index));
        destino.append(elemento(m[2] || m[3] ? 'strong' : 'em', m[2] || m[3] || m[4] || m[5]));
        cursor = m.index + m[0].length;
      }
      destino.append(linea.slice(cursor));
    };
    let grupo = null;
    let previo = false;
    for (const linea of fuente.split('\n')) {
      const item = /^\s*(?:([-+*])|(\d+)[.)])\s+(.+)$/.exec(linea);
      if (item) {
        const tag = item[2] ? 'ol' : 'ul';
        if (!grupo || grupo.tagName.toLowerCase() !== tag) {
          grupo = document.createElement(tag);
          grupo.style.margin = '4px 0';
          grupo.style.paddingLeft = '20px';
          if (item[2]) grupo.start = Number(item[2]);
          n.append(grupo);
        }
        const li = document.createElement('li');
        inline(li,item[3]);
        grupo.append(li);
        previo = false;
        continue;
      }
      grupo = null;
      if (previo) n.append('\n');
      const titulo = /^#{1,6}\s+(.+)$/.exec(linea);
      if (titulo) {
        const strong = document.createElement('strong');
        inline(strong,titulo[1]);
        n.append(strong);
      } else inline(n,linea);
      previo = true;
    }
  }
  const alFinal = () => { lista.scrollTop = lista.scrollHeight; };
  function burbuja(texto, clase = '') {
    const n = elemento('div', texto);
    n.className = 'burbuja ' + clase;
    if (!clase) { n.textContent = ''; formato(n, texto); }
    lista.append(n);
    alFinal();
    return n;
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
        headers:{'Content-Type':'application/json'},body:JSON.stringify({mensaje,hilo})});
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) hilo = null;
        throw Error(data.error || 'No se pudo procesar el mensaje.');
      }
      hilo = data.hilo;
      burbuja(data.texto);
    } catch (err) {
      burbuja(err instanceof TypeError || err.name === 'AbortError' || err instanceof SyntaxError ? 'No hubo respuesta. Podés reenviar tu mensaje.' : err.message,'fallo');
      if (!caja.value) caja.value = mensaje;
    } finally {
      clearTimeout(tiempo);
      puntos.remove();
      indicador.textContent = '🍕';
      pendiente = enviar.disabled = false;
      alFinal();
    }
  });
})();
