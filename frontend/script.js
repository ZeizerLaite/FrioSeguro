const claveApariencia = 'frioseguroApariencia';
const preferenciasBase = {
  negocio: '',
  refrigerador: 'Refrigerador principal',
  tema: 'glaciar',
  acento: 'cielo',
  vidrio: 'escarchado',
  bordes: 'suave',
  escala: 'comodo',
  nieve: true,
  saludo: true
};

const iconoCopo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/></svg>';

function cargarPreferencias() {
  try {
    return { ...preferenciasBase, ...(JSON.parse(localStorage.getItem(claveApariencia)) || {}) };
  } catch {
    return { ...preferenciasBase };
  }
}

const estado = {
  clave: sessionStorage.getItem('frioseguroClave') || '',
  preferencias: cargarPreferencias(),
  pagina: 'inicio',
  periodo: '24h',
  filtro: 'todas',
  lecturas: [],
  registros: [],
  tendencia: [],
  tendenciaInicio: [],
  avisos: [],
  configuracion: null,
  avisoSeleccionado: null,
  editando: false,
  actualizando: false,
  conectado: false
};

const periodos = { '1h': '1 hora', '24h': '24 horas', '7d': '7 días' };
const buscar = selector => document.querySelector(selector);
const buscarTodos = selector => [...document.querySelectorAll(selector)];

function ponerTexto(selector, texto) {
  const elemento = buscar(selector);
  if (elemento) elemento.textContent = texto;
}

function escaparTexto(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[caracter]);
}

function esVerdadero(valor) {
  return valor === true || valor === 1 || valor === '1';
}

function formatearNumero(valor, decimales = 1) {
  const numero = Number(valor);
  return valor === null || valor === undefined || valor === '' || !Number.isFinite(numero)
    ? '—'
    : numero.toLocaleString('es-MX', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}

function convertirFecha(texto) {
  if (!texto) return null;
  const fecha = new Date(String(texto).replace(' ', 'T'));
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function mostrarFecha(texto, incluirAnio = false) {
  const fecha = convertirFecha(texto);
  return fecha ? fecha.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    ...(incluirAnio ? { year: 'numeric' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }) : '—';
}

function calcularAntiguedad(texto) {
  const fecha = convertirFecha(texto);
  return fecha ? Math.max(0, Date.now() - fecha.getTime()) : Infinity;
}

function lecturaReciente() {
  return estado.lecturas.length > 0 && calcularAntiguedad(estado.lecturas[0].fecha) < 30000;
}

function saludoSegunHora() {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function fechaHoyTexto() {
  return new Date().toLocaleDateString('es-MX', {
    weekday: 'long', day: 'numeric', month: 'long'
  });
}

function calidadSenal(rssi) {
  const valor = Number(rssi);
  if (!Number.isFinite(valor)) return '—';
  if (valor >= -60) return 'Excelente';
  if (valor >= -75) return 'Buena';
  return 'Baja';
}

function motivoTexto(motivo) {
  return ({
    normal: 'Todo en orden',
    temperatura_alta: 'Subió la temperatura',
    temperatura_baja: 'Bajó demasiado la temperatura',
    puerta_abierta: 'La puerta quedó abierta',
    temperatura_y_puerta: 'Temperatura alta y puerta abierta',
    temperatura_baja_y_puerta: 'Temperatura baja y puerta abierta',
    sensor_sin_lectura: 'No se pudo leer la temperatura'
  })[motivo] || String(motivo || 'Aviso').replaceAll('_', ' ');
}

function descripcionMotivo(motivo) {
  if (motivo === 'temperatura_alta') return 'El interior superó el límite máximo configurado.';
  if (motivo === 'temperatura_baja') return 'El interior bajó del límite mínimo y tus productos podrían congelarse.';
  if (motivo === 'puerta_abierta') return 'La puerta duró más tiempo abierta del que configuraste.';
  if (motivo === 'temperatura_y_puerta') return 'Subió la temperatura mientras la puerta estaba abierta.';
  if (motivo === 'temperatura_baja_y_puerta') return 'La temperatura bajó del mínimo mientras la puerta estaba abierta.';
  if (motivo === 'sensor_sin_lectura') return 'Hubo un momento en que no llegó la lectura de temperatura.';
  return 'Se detectó algo fuera de lo normal en tu refrigerador.';
}

function categoriaMotivo(motivo) {
  if (motivo === 'sensor_sin_lectura') return 'sensor';
  if (String(motivo).includes('temperatura')) return 'temperatura';
  if (String(motivo).includes('puerta')) return 'puerta';
  return 'otro';
}

function calcularResumenTemperatura(datos) {
  const valores = datos
    .map(fila => fila.temp_interior == null ? null : Number(fila.temp_interior))
    .filter(valor => valor != null && Number.isFinite(valor));
  if (!valores.length) return null;
  const minima = Math.min(...valores);
  const maxima = Math.max(...valores);
  const promedio = valores.reduce((suma, actual) => suma + actual, 0) / valores.length;
  return { minima, maxima, promedio };
}

function crearParticulasFrio() {
  const capa = buscar('#capaEscarcha');
  if (!capa || capa.childElementCount > 0) return;
  for (let i = 0; i < 22; i++) {
    const copo = document.createElement('span');
    copo.className = 'copoEscarcha';
    const tamano = (Math.random() * 5 + 3).toFixed(1);
    copo.style.width = `${tamano}px`;
    copo.style.height = `${tamano}px`;
    copo.style.left = `${(Math.random() * 100).toFixed(2)}%`;
    copo.style.animationDuration = `${(Math.random() * 14 + 14).toFixed(1)}s`;
    copo.style.animationDelay = `-${(Math.random() * 20).toFixed(1)}s`;
    copo.style.setProperty('--desvioX', `${(Math.random() * 60 - 30).toFixed(0)}px`);
    capa.appendChild(copo);
  }
}

function guardarPreferencias() {
  try { localStorage.setItem(claveApariencia, JSON.stringify(estado.preferencias)); } catch {}
}

function aplicarPreferencias() {
  const prefs = estado.preferencias;
  const raiz = document.documentElement;
  raiz.dataset.tema = prefs.tema;
  raiz.dataset.acento = prefs.acento;
  raiz.dataset.vidrio = prefs.vidrio;
  raiz.dataset.bordes = prefs.bordes;
  raiz.dataset.escala = prefs.escala;

  const coloresTema = { glaciar: '#dff3ff', noche: '#081322', menta: '#ecfaf7', bruma: '#f2f3fc' };
  const metaTema = buscar('meta[name="theme-color"]');
  if (metaTema) metaTema.setAttribute('content', coloresTema[prefs.tema] || '#dff3ff');

  const negocio = prefs.negocio.trim();
  const refri = prefs.refrigerador.trim() || 'Refrigerador principal';

  ponerTexto('#fechaHoy', fechaHoyTexto());
  ponerTexto('#textoSaludo', negocio ? `${saludoSegunHora()}, ${negocio}` : saludoSegunHora());
  ponerTexto('#subtituloMarca', negocio || 'Frescura bajo cuidado');
  ponerTexto('#nombreRefri', refri);
  ponerTexto('#pieNegocio', negocio ? `FríoSeguro · ${negocio}` : 'FríoSeguro');

  const bloqueSaludo = buscar('#bloqueSaludo');
  if (bloqueSaludo) bloqueSaludo.hidden = !prefs.saludo;

  const capa = buscar('#capaEscarcha');
  if (capa) capa.classList.toggle('pausada', !prefs.nieve);

  if (buscar('#entradaNegocio') && buscar('#entradaNegocio').value !== prefs.negocio) buscar('#entradaNegocio').value = prefs.negocio;
  if (buscar('#entradaRefri') && buscar('#entradaRefri').value !== prefs.refrigerador) buscar('#entradaRefri').value = prefs.refrigerador;
  if (buscar('#opcionNieve')) buscar('#opcionNieve').checked = Boolean(prefs.nieve);
  if (buscar('#opcionSaludo')) buscar('#opcionSaludo').checked = Boolean(prefs.saludo);

  buscarTodos('[data-tema]').forEach(boton => boton.classList.toggle('activa', boton.dataset.tema === prefs.tema));
  buscarTodos('[data-acento]').forEach(boton => boton.classList.toggle('activa', boton.dataset.acento === prefs.acento));
  buscarTodos('[data-vidrio]').forEach(boton => boton.classList.toggle('activa', boton.dataset.vidrio === prefs.vidrio));
  buscarTodos('[data-bordes]').forEach(boton => boton.classList.toggle('activa', boton.dataset.bordes === prefs.bordes));
  buscarTodos('[data-escala]').forEach(boton => boton.classList.toggle('activa', boton.dataset.escala === prefs.escala));
}

function abrirPersonalizador() {
  buscar('#fondoPersonalizar').hidden = false;
  document.body.style.overflow = 'hidden';
}

function cerrarPersonalizador() {
  buscar('#fondoPersonalizar').hidden = true;
  document.body.style.overflow = '';
}

function mostrarAviso(mensaje, tipo = '') {
  const aviso = buscar('#avisoGeneral');
  aviso.textContent = mensaje;
  aviso.className = 'aviso' + (tipo ? ` ${tipo}` : '');
  aviso.hidden = false;
}

function ocultarAviso() { buscar('#avisoGeneral').hidden = true; }

async function consultarApi(ruta, opciones = {}) {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 8000);
  try {
    const respuesta = await fetch(ruta, {
      ...opciones,
      signal: controlador.signal,
      headers: { 'X-API-Key': estado.clave, ...(opciones.headers || {}) },
      cache: 'no-store'
    });
    const contenido = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      const error = new Error(contenido.error || `No pudimos conectar (${respuesta.status})`);
      error.status = respuesta.status;
      throw error;
    }
    return contenido;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Tardó demasiado en responder. Intenta de nuevo.');
    throw error;
  } finally {
    clearTimeout(temporizador);
  }
}

function abrirAcceso(error = '') {
  buscar('#fondoAcceso').hidden = false;
  buscar('#errorAcceso').hidden = !error;
  buscar('#errorAcceso').textContent = error;
  buscar('#entradaClave').value = '';
  buscar('#entradaClave').focus();
}

function cerrarAcceso() { buscar('#fondoAcceso').hidden = true; }

async function iniciarSesion(evento) {
  evento.preventDefault();
  const boton = buscar('#botonEntrar');
  const clave = buscar('#entradaClave').value.trim();
  if (!clave) return;
  boton.disabled = true;
  ponerTexto('#errorAcceso', '');
  buscar('#errorAcceso').hidden = true;
  estado.clave = clave;
  try {
    estado.configuracion = await consultarApi('/api/configuracion');
    sessionStorage.setItem('frioseguroClave', clave);
    cerrarAcceso();
    await actualizarTodo();
  } catch (error) {
    sessionStorage.removeItem('frioseguroClave');
    estado.clave = '';
    abrirAcceso(error.status === 401 ? 'Esa clave no coincide. Revísala e intenta otra vez.' : error.message);
  } finally {
    boton.disabled = false;
  }
}

function irPagina(nombre) {
  const equivalencias = {
    inicio: 'paginaInicio',
    historial: 'paginaHistorial',
    avisos: 'paginaAvisos',
    ajustes: 'paginaAjustes'
  };
  if (!equivalencias[nombre]) nombre = 'inicio';
  estado.pagina = nombre;
  buscarTodos('.pagina').forEach(panel => {
    const activo = panel.id === equivalencias[nombre];
    panel.classList.toggle('activa', activo);
    panel.hidden = !activo;
  });
  buscarTodos('.enlaceMenu, .enlaceMovil').forEach(enlace => {
    const activo = enlace.dataset.pagina === nombre;
    enlace.classList.toggle('activa', activo);
    if (activo) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  });
  if (nombre === 'historial' && estado.clave && buscar('#fondoAcceso').hidden) {
    actualizarHistorial().catch(error => mostrarAviso(error.message, 'error'));
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function cambiarPaginaPorHash() {
  const pagina = location.hash.replace(/^#\//, '') || 'inicio';
  irPagina(pagina);
}

function actualizarConexion() {
  const activo = lecturaReciente();
  const pastilla = buscar('#estadoConexion');
  pastilla.classList.toggle('enLinea', activo);
  pastilla.classList.toggle('desconectado', estado.lecturas.length > 0 && !activo);
  ponerTexto('#textoConexion', activo ? 'En vivo' : estado.lecturas.length ? 'Sin señal' : 'Esperando');

  const ultimo = estado.lecturas[0];
  ponerTexto('#equipoNombre', ultimo?.dispositivo || estado.preferencias.refrigerador || 'Refrigerador principal');
  ponerTexto('#equipoConexion', activo ? 'Conectado y midiendo' : estado.lecturas.length ? 'Sin lecturas recientes' : 'Esperando conexión');
  ponerTexto('#equipoWifi', ultimo?.wifi_rssi == null ? '—' : calidadSenal(ultimo.wifi_rssi));
  ponerTexto('#equipoActualizado', ultimo ? mostrarFecha(ultimo.fecha, true) : '—');
}

function mostrarInicio() {
  const ultimo = estado.lecturas[0];
  ponerTexto('#valorTemperatura', formatearNumero(ultimo?.temp_interior));

  const puertaAbierta = ultimo && esVerdadero(ultimo.puerta_abierta);
  ponerTexto('#valorPuerta', ultimo ? (puertaAbierta ? 'Abierta' : 'Cerrada') : '—');
  ponerTexto('#tiempoPuerta', puertaAbierta
    ? `Lleva ${ultimo.segundos_puerta ?? 0} s abierta`
    : ultimo ? 'Bien cerrada' : 'Revisando cierre');

  const tarjetaPuerta = buscar('#tarjetaPuerta');
  if (tarjetaPuerta) tarjetaPuerta.classList.toggle('abierta', Boolean(puertaAbierta));

  const tempActual = ultimo?.temp_interior != null ? Number(ultimo.temp_interior) : null;
  const limMin = estado.configuracion?.tempMin != null ? Number(estado.configuracion.tempMin) : null;
  const limMax = estado.configuracion?.tempMax != null ? Number(estado.configuracion.tempMax) : null;

  const tieneRango = Number.isFinite(limMin) && Number.isFinite(limMax);
  const textoRango = tieneRango ? `${formatearNumero(limMin)}° a ${formatearNumero(limMax)} °C` : '—';
  ponerTexto('#rangoConfigurado', textoRango);
  ponerTexto('#valorRango', textoRango);

  const tarjetaRango = buscar('#tarjetaRango');
  if (Number.isFinite(tempActual) && tieneRango) {
    const fuera = tempActual > limMax || tempActual < limMin;
    if (tarjetaRango) tarjetaRango.classList.toggle('alerta', fuera);
    if (tempActual > limMax) ponerTexto('#detalleRango', 'Por encima del máximo');
    else if (tempActual < limMin) ponerTexto('#detalleRango', 'Por debajo del mínimo');
    else ponerTexto('#detalleRango', 'Dentro del rango ideal');
  } else {
    if (tarjetaRango) tarjetaRango.classList.remove('alerta');
    ponerTexto('#detalleRango', 'Límites configurados');
  }

  const resumen24 = calcularResumenTemperatura(estado.tendenciaInicio);
  if (resumen24) {
    ponerTexto('#resumenDia', `${formatearNumero(resumen24.minima)}° / ${formatearNumero(resumen24.maxima)}°`);
    ponerTexto('#detalleResumenDia', `Promedio: ${formatearNumero(resumen24.promedio)} °C`);
  } else {
    ponerTexto('#resumenDia', '—');
    ponerTexto('#detalleResumenDia', 'Sin lecturas recientes');
  }

  const arco = buscar('#arcoTemperatura');
  if (arco) {
    if (Number.isFinite(tempActual) && tieneRango) {
      const amplitud = Math.max(limMax - limMin, 2);
      const minEscala = limMin - amplitud * 0.4;
      const maxEscala = limMax + amplitud * 0.4;
      const proporcion = Math.max(0.06, Math.min(1, (tempActual - minEscala) / (maxEscala - minEscala)));
      arco.setAttribute('stroke-dashoffset', (235 * (1 - proporcion)).toFixed(1));
    } else {
      arco.setAttribute('stroke-dashoffset', '235');
    }
  }

  ponerTexto('#ultimaLectura', ultimo
    ? `Actualizado: ${mostrarFecha(ultimo.fecha, true)}`
    : 'Buscando la última lectura de tu refrigerador...');
  ponerTexto('#horaLectura', ultimo ? `Lectura de las ${mostrarFecha(ultimo.fecha)}` : 'Esperando lectura');

  const tarjeta = buscar('#tarjetaPrincipal');
  const etiqueta = buscar('#etiquetaEstado');
  tarjeta.className = 'tarjetaCristal tarjetaResumen';
  etiqueta.className = 'etiquetaEstado';

  if (!ultimo) {
    ponerTexto('#textoEstado', 'Esperando señal');
    ponerTexto('#mensajeEstado', 'En cuanto llegue la primera medición verás aquí el estado de refrigeración.');
    ponerTexto('#iconoEstado', '·');
  } else if (!lecturaReciente()) {
    tarjeta.classList.add('sinSenal');
    etiqueta.classList.add('sinSenal');
    ponerTexto('#textoEstado', 'Sin señal reciente');
    ponerTexto('#mensajeEstado', 'Hace un rato que no recibimos novedades. Revisa que tu equipo tenga luz y Wi-Fi.');
    ponerTexto('#iconoEstado', '!');
  } else if (esVerdadero(ultimo.alarma)) {
    tarjeta.classList.add('peligro');
    etiqueta.classList.add('peligro');
    ponerTexto('#textoEstado', 'Conviene revisar');
    ponerTexto('#mensajeEstado', `${motivoTexto(ultimo.motivo)}. ${descripcionMotivo(ultimo.motivo)}`);
    ponerTexto('#iconoEstado', '!');
  } else {
    etiqueta.classList.add('normal');
    ponerTexto('#textoEstado', 'Fresco y seguro');
    ponerTexto('#mensajeEstado', 'La temperatura se mantiene dentro de tu rango seguro y la puerta está bien cerrada.');
    ponerTexto('#iconoEstado', '✓');
  }

  dibujarGrafica('#graficaInicio', '#inicioVacio', estado.tendenciaInicio);

  const lista = buscar('#avisosRecientes');
  lista.replaceChildren();
  if (estado.avisos.length === 0) {
    lista.innerHTML = '<p class="estadoVacio">Todo tranquilo, no hay avisos recientes.</p>';
    return;
  }
  estado.avisos.slice(0, 5).forEach(aviso => {
    const fila = document.createElement('button');
    fila.type = 'button';
    fila.className = 'filaEvento';
    fila.innerHTML = `<span class="iconoEvento ${categoriaMotivo(aviso.motivo) === 'temperatura' ? 'peligro' : ''}">!</span><span class="infoEvento"><strong>${escaparTexto(motivoTexto(aviso.motivo))}</strong><small>${escaparTexto(mostrarFecha(aviso.fecha))}</small></span><span class="flechaEvento">›</span>`;
    fila.addEventListener('click', () => {
      estado.avisoSeleccionado = aviso.id;
      location.hash = '#/avisos';
      mostrarAvisos();
    });
    lista.appendChild(fila);
  });
}

function crearElementoSvg(tipo, atributos = {}, texto = '') {
  const elemento = document.createElementNS('http://www.w3.org/2000/svg', tipo);
  for (const [clave, valor] of Object.entries(atributos)) elemento.setAttribute(clave, String(valor));
  if (texto !== '') elemento.textContent = texto;
  return elemento;
}

function dibujarGrafica(selector, vacio, datos) {
  const lienzo = buscar(selector);
  lienzo.replaceChildren();
  const validos = datos
    .map(fila => ({
      y: fila.temp_interior == null ? null : Number(fila.temp_interior),
      x: convertirFecha(fila.fecha)?.getTime()
    }))
    .filter(punto => punto.y != null && Number.isFinite(punto.y) && Number.isFinite(punto.x));

  buscar(vacio).classList.toggle('visible', validos.length === 0);
  if (!validos.length) return;

  const alto = selector === '#graficaHistorial' ? 300 : 270;
  const ancho = 900;
  const borde = { izquierdo: 56, derecho: 20, arriba: 22, abajo: 38 };
  const rangoAlto = alto - borde.arriba - borde.abajo;
  const rangoAncho = ancho - borde.izquierdo - borde.derecho;
  lienzo.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);

  const idDegradado = `degradado${selector.replace('#', '')}`;
  const definiciones = crearElementoSvg('defs');
  const degradado = crearElementoSvg('linearGradient', { id: idDegradado, x1: '0', y1: '0', x2: '0', y2: '1' });
  degradado.appendChild(crearElementoSvg('stop', { offset: '0%', 'stop-color': 'var(--acento)', 'stop-opacity': '0.32' }));
  degradado.appendChild(crearElementoSvg('stop', { offset: '100%', 'stop-color': 'var(--acento)', 'stop-opacity': '0.01' }));
  definiciones.appendChild(degradado);
  lienzo.appendChild(definiciones);

  let minimo = Math.min(...validos.map(punto => punto.y));
  let maximo = Math.max(...validos.map(punto => punto.y));

  const limMax = estado.configuracion?.tempMax != null ? Number(estado.configuracion.tempMax) : null;
  const limMin = estado.configuracion?.tempMin != null ? Number(estado.configuracion.tempMin) : null;

  if (Number.isFinite(limMax)) {
    minimo = Math.min(minimo, limMax);
    maximo = Math.max(maximo, limMax);
  }
  if (Number.isFinite(limMin)) {
    minimo = Math.min(minimo, limMin);
    maximo = Math.max(maximo, limMin);
  }

  const margen = Math.max((maximo - minimo) * 0.18, 0.8);
  minimo -= margen;
  maximo += margen;

  const primero = validos[0].x;
  const ultimo = validos[validos.length - 1].x;
  const ejeX = x => borde.izquierdo + ((x - primero) / (ultimo - primero || 1)) * rangoAncho;
  const ejeY = y => borde.arriba + ((maximo - y) / (maximo - minimo)) * rangoAlto;

  const coordenadas = validos.map(punto => ({
    x: validos.length === 1 ? borde.izquierdo + rangoAncho / 2 : ejeX(punto.x),
    y: ejeY(punto.y),
    valor: punto.y,
    fecha: punto.x
  }));

  for (let i = 0; i <= 4; i++) {
    const y = borde.arriba + (rangoAlto * i) / 4;
    lienzo.appendChild(crearElementoSvg('line', {
      x1: borde.izquierdo, y1: y, x2: ancho - borde.derecho, y2: y,
      stroke: 'var(--rejillaGrafica)', 'stroke-width': 1
    }));
    const valor = maximo - ((maximo - minimo) * i) / 4;
    lienzo.appendChild(crearElementoSvg('text', {
      x: borde.izquierdo - 10, y: y + 4,
      fill: 'var(--textoGrafica)', 'text-anchor': 'end', 'font-size': 12
    }, formatearNumero(valor, 1)));
  }

  if (Number.isFinite(limMax)) {
    const y = ejeY(limMax);
    lienzo.appendChild(crearElementoSvg('line', {
      x1: borde.izquierdo, y1: y, x2: ancho - borde.derecho, y2: y,
      stroke: 'var(--peligro)', 'stroke-dasharray': '6 6', 'stroke-width': 1.5, opacity: '0.8'
    }));
    lienzo.appendChild(crearElementoSvg('text', {
      x: ancho - borde.derecho - 4, y: y - 7,
      fill: 'var(--peligro)', 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700
    }, `Máx. ${formatearNumero(limMax)} °C`));
  }

  if (Number.isFinite(limMin)) {
    const y = ejeY(limMin);
    lienzo.appendChild(crearElementoSvg('line', {
      x1: borde.izquierdo, y1: y, x2: ancho - borde.derecho, y2: y,
      stroke: 'var(--frio)', 'stroke-dasharray': '6 6', 'stroke-width': 1.5, opacity: '0.85'
    }));
    lienzo.appendChild(crearElementoSvg('text', {
      x: ancho - borde.derecho - 4, y: y + 15,
      fill: 'var(--frio)', 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700
    }, `Mín. ${formatearNumero(limMin)} °C`));
  }

  const trazo = coordenadas.map((punto, i) => `${i ? 'L' : 'M'} ${punto.x.toFixed(2)} ${punto.y.toFixed(2)}`).join(' ');
  const areaCerrada = `${trazo} L ${coordenadas[coordenadas.length - 1].x.toFixed(2)} ${(alto - borde.abajo).toFixed(2)} L ${coordenadas[0].x.toFixed(2)} ${(alto - borde.abajo).toFixed(2)} Z`;

  lienzo.appendChild(crearElementoSvg('path', { d: areaCerrada, fill: `url(#${idDegradado})` }));
  lienzo.appendChild(crearElementoSvg('path', {
    d: trazo, fill: 'none', stroke: 'var(--acento)',
    'stroke-width': 3.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
  }));

  const salto = Math.max(1, Math.ceil(coordenadas.length / 22));
  coordenadas.forEach((punto, i) => {
    if (i % salto !== 0 && i !== coordenadas.length - 1) return;
    const circulo = crearElementoSvg('circle', {
      cx: punto.x, cy: punto.y, r: i === coordenadas.length - 1 ? 4.8 : 3.4,
      fill: 'var(--acento)', stroke: 'var(--tarjetaSolida)', 'stroke-width': 2
    });
    const titulo = crearElementoSvg('title', {}, `${formatearNumero(punto.valor)} °C · ${new Date(punto.fecha).toLocaleString('es-MX')}`);
    circulo.appendChild(titulo);
    lienzo.appendChild(circulo);
  });

  const ejeTiempo = [primero, primero + (ultimo - primero) / 2, ultimo];
  ejeTiempo.forEach((fecha, i) => {
    const x = borde.izquierdo + (i * rangoAncho) / 2;
    const etiqueta = new Date(fecha).toLocaleString('es-MX', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
    });
    lienzo.appendChild(crearElementoSvg('text', {
      x, y: alto - 10, fill: 'var(--textoGrafica)',
      'text-anchor': i === 0 ? 'start' : i === 2 ? 'end' : 'middle', 'font-size': 12
    }, etiqueta));
  });
}

function mostrarHistorial() {
  ponerTexto('#descripcionHistorial', `Resumen de ${periodos[estado.periodo]}`);
  ponerTexto('#subtituloTabla', `Últimas lecturas de ${periodos[estado.periodo]}`);
  buscarTodos('#botonesPeriodo .opcionBoton').forEach(boton => boton.classList.toggle('activa', boton.dataset.periodo === estado.periodo));

  const resumen = calcularResumenTemperatura(estado.tendencia);
  ponerTexto('#resumenHistorial', resumen
    ? `Mín ${formatearNumero(resumen.minima)}° · Prom ${formatearNumero(resumen.promedio)}° · Máx ${formatearNumero(resumen.maxima)} °C`
    : 'Sin datos en el periodo');

  dibujarGrafica('#graficaHistorial', '#historialVacio', estado.tendencia);

  const tabla = buscar('#tablaHistorial');
  tabla.replaceChildren();
  if (!estado.registros.length) {
    tabla.innerHTML = '<tr><td colspan="4" class="tablaVacia">No hay registros en este periodo.</td></tr>';
    return;
  }
  estado.registros.forEach(fila => {
    const renglon = document.createElement('tr');
    renglon.innerHTML = `<td>${escaparTexto(mostrarFecha(fila.fecha, true))}</td><td>${formatearNumero(fila.temp_interior)} °C</td><td><span class="etiqueta ${esVerdadero(fila.puerta_abierta) ? 'roja' : 'verde'}">${esVerdadero(fila.puerta_abierta) ? 'Abierta' : 'Cerrada'}</span></td><td><span class="etiqueta ${esVerdadero(fila.alarma) ? 'roja' : 'verde'}">${esVerdadero(fila.alarma) ? 'Aviso' : 'Bien'}</span></td>`;
    tabla.appendChild(renglon);
  });
}

function mostrarAvisos() {
  const filtrados = estado.avisos.filter(aviso => {
    if (estado.filtro === 'todas') return true;
    if (estado.filtro === 'puerta') return String(aviso.motivo).includes('puerta');
    return categoriaMotivo(aviso.motivo) === estado.filtro;
  });

  buscarTodos('#filtrosAvisos .opcionBoton').forEach(boton => boton.classList.toggle('activa', boton.dataset.filtro === estado.filtro));
  ponerTexto('#totalAvisos', `${filtrados.length} aviso${filtrados.length === 1 ? '' : 's'}`);

  const lista = buscar('#listaAvisos');
  lista.replaceChildren();
  if (!filtrados.length) {
    lista.innerHTML = '<p class="estadoVacio">No hay avisos en esta categoría.</p>';
    buscar('#detalleAviso').innerHTML = `<div class="simboloDetalle" aria-hidden="true">${iconoCopo}</div><p>No hay ningún aviso seleccionado.</p>`;
    buscar('#detalleAviso').className = 'detalleVacio';
    return;
  }

  if (!filtrados.some(aviso => aviso.id === estado.avisoSeleccionado)) estado.avisoSeleccionado = filtrados[0].id;
  filtrados.forEach(aviso => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'itemAviso' + (aviso.id === estado.avisoSeleccionado ? ' activa' : '');
    boton.innerHTML = `<span class="iconoEvento ${categoriaMotivo(aviso.motivo) === 'temperatura' ? 'peligro' : ''}">!</span><span class="textoAviso"><strong>${escaparTexto(motivoTexto(aviso.motivo))}</strong><p>${escaparTexto(mostrarFecha(aviso.fecha, true))}</p><p class="descAviso">${escaparTexto(descripcionMotivo(aviso.motivo))}</p></span><span class="flechaEvento">›</span>`;
    boton.addEventListener('click', () => {
      estado.avisoSeleccionado = aviso.id;
      mostrarAvisos();
    });
    lista.appendChild(boton);
  });

  const aviso = filtrados.find(item => item.id === estado.avisoSeleccionado);
  const detalle = buscar('#detalleAviso');
  detalle.className = 'cuerpoDetalle';
  detalle.innerHTML = `<h4>${escaparTexto(motivoTexto(aviso.motivo))}</h4>
    <p class="subtituloDetalle">${escaparTexto(descripcionMotivo(aviso.motivo))}</p>
    <dl>
      <div><dt>Cuándo pasó</dt><dd>${escaparTexto(mostrarFecha(aviso.fecha, true))}</dd></div>
      <div><dt>Refrigerador</dt><dd>${escaparTexto(estado.preferencias.refrigerador || aviso.dispositivo)}</dd></div>
      <div><dt>Temperatura en ese momento</dt><dd>${formatearNumero(aviso.temp_interior)} °C</dd></div>
      <div><dt>Tiempo de puerta abierta</dt><dd>${escaparTexto(aviso.segundos_puerta ?? '—')} s</dd></div>
    </dl>
    <button type="button" id="botonVerSemana" class="boton botonSuave botonAncho">Ver cómo estuvo esa semana</button>`;

  buscar('#botonVerSemana').addEventListener('click', () => {
    estado.periodo = '7d';
    location.hash = '#/historial';
  });
}

function mostrarAjustes() {
  if (!estado.configuracion) return;
  if (!estado.editando) {
    buscar('#limiteTempMin').value = estado.configuracion.tempMin ?? 2;
    buscar('#limiteTempMax').value = estado.configuracion.tempMax;
    buscar('#limitePuerta').value = estado.configuracion.puertaMax;
  }
  actualizarConexion();
}

async function actualizarHistorial() {
  if (!estado.clave) return;
  const periodo = estado.periodo;
  const [tendencia, registros] = await Promise.all([
    consultarApi(`/api/historial?periodo=${periodo}`),
    consultarApi(`/api/lecturas?periodo=${periodo}&limite=80`)
  ]);
  if (estado.periodo !== periodo) return;
  estado.tendencia = tendencia;
  estado.registros = registros;
  mostrarHistorial();
}

async function actualizarTodo() {
  if (!estado.clave || estado.actualizando) return;
  estado.actualizando = true;
  buscar('#botonActualizar').classList.add('ocupado');
  buscar('#botonActualizar').disabled = true;
  buscar('#actualizarInicio').disabled = true;
  try {
    const [lecturas, avisos, configuracion, tendencia] = await Promise.all([
      consultarApi('/api/lecturas?limite=120'),
      consultarApi('/api/alertas'),
      consultarApi('/api/configuracion'),
      consultarApi('/api/historial?periodo=24h')
    ]);
    estado.lecturas = lecturas;
    estado.avisos = avisos;
    estado.configuracion = configuracion;
    estado.tendenciaInicio = tendencia;
    estado.conectado = true;
    actualizarConexion();
    mostrarInicio();
    mostrarAvisos();
    mostrarAjustes();

    const activa = lecturas[0] && lecturaReciente() && esVerdadero(lecturas[0].alarma);
    const conteo = activa ? 1 : 0;
    ponerTexto('#contadorAvisos', conteo);
    buscar('#contadorAvisos').hidden = !conteo;
    if (buscar('#puntoAvisoMovil')) buscar('#puntoAvisoMovil').hidden = !conteo;

    if (estado.pagina === 'historial') await actualizarHistorial();
    ocultarAviso();
  } catch (error) {
    estado.conectado = false;
    if (error.status === 401) {
      sessionStorage.removeItem('frioseguroClave');
      estado.clave = '';
      abrirAcceso('Tu sesión se cerró. Escribe tu clave de nuevo para entrar.');
    } else {
      mostrarAviso('No pudimos actualizar los datos: ' + error.message, 'error');
    }
  } finally {
    estado.actualizando = false;
    buscar('#botonActualizar').classList.remove('ocupado');
    buscar('#botonActualizar').disabled = false;
    buscar('#actualizarInicio').disabled = false;
  }
}

async function guardarAjustes(evento) {
  evento.preventDefault();
  const tempMin = Number(buscar('#limiteTempMin').value);
  const tempMax = Number(buscar('#limiteTempMax').value);
  const puerta = Number(buscar('#limitePuerta').value);

  if (!Number.isFinite(tempMin) || !Number.isFinite(tempMax) || !Number.isInteger(puerta) ||
      tempMin < -30 || tempMax > 25 || puerta < 5 || puerta > 3600) {
    ponerTexto('#mensajeAjustes', 'Usa temperaturas entre -30 y 25 °C, y entre 5 y 3600 segundos.');
    return;
  }
  if (tempMin >= tempMax) {
    ponerTexto('#mensajeAjustes', 'La temperatura mínima debe ser menor que la máxima.');
    return;
  }

  const boton = buscar('#guardarAjustes');
  boton.disabled = true;
  try {
    const nueva = await consultarApi('/api/configuracion', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tempMin, tempMax, puertaMax: puerta })
    });
    estado.configuracion = nueva;
    estado.editando = false;
    ponerTexto('#mensajeAjustes', 'Listo, tus nuevos límites ya quedaron guardados.');
    mostrarAviso('Ajustes guardados.', 'exito');
    mostrarInicio();
  } catch (error) {
    ponerTexto('#mensajeAjustes', 'No se pudo guardar: ' + error.message);
    mostrarAviso(error.message, 'error');
  } finally {
    boton.disabled = false;
  }
}

function configurarPersonalizacion() {
  buscar('#botonPersonalizar').addEventListener('click', abrirPersonalizador);
  buscar('#abrirPersonalizadorAjustes').addEventListener('click', abrirPersonalizador);
  buscar('#cerrarPersonalizar').addEventListener('click', cerrarPersonalizador);
  buscar('#fondoPersonalizar').addEventListener('click', evento => {
    if (evento.target === buscar('#fondoPersonalizar')) cerrarPersonalizador();
  });
  window.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && !buscar('#fondoPersonalizar').hidden) cerrarPersonalizador();
  });

  buscar('#entradaNegocio').addEventListener('input', evento => {
    estado.preferencias.negocio = evento.target.value;
    guardarPreferencias();
    aplicarPreferencias();
  });
  buscar('#entradaRefri').addEventListener('input', evento => {
    estado.preferencias.refrigerador = evento.target.value;
    guardarPreferencias();
    aplicarPreferencias();
  });

  buscarTodos('[data-tema]').forEach(boton => boton.addEventListener('click', () => {
    estado.preferencias.tema = boton.dataset.tema;
    guardarPreferencias();
    aplicarPreferencias();
  }));
  buscarTodos('[data-acento]').forEach(boton => boton.addEventListener('click', () => {
    estado.preferencias.acento = boton.dataset.acento;
    guardarPreferencias();
    aplicarPreferencias();
  }));
  buscarTodos('[data-vidrio]').forEach(boton => boton.addEventListener('click', () => {
    estado.preferencias.vidrio = boton.dataset.vidrio;
    guardarPreferencias();
    aplicarPreferencias();
  }));
  buscarTodos('[data-bordes]').forEach(boton => boton.addEventListener('click', () => {
    estado.preferencias.bordes = boton.dataset.bordes;
    guardarPreferencias();
    aplicarPreferencias();
  }));
  buscarTodos('[data-escala]').forEach(boton => boton.addEventListener('click', () => {
    estado.preferencias.escala = boton.dataset.escala;
    guardarPreferencias();
    aplicarPreferencias();
  }));

  buscar('#opcionNieve').addEventListener('change', evento => {
    estado.preferencias.nieve = evento.target.checked;
    guardarPreferencias();
    aplicarPreferencias();
  });
  buscar('#opcionSaludo').addEventListener('change', evento => {
    estado.preferencias.saludo = evento.target.checked;
    guardarPreferencias();
    aplicarPreferencias();
  });

  buscar('#restablecerEstilo').addEventListener('click', () => {
    estado.preferencias = { ...preferenciasBase };
    guardarPreferencias();
    aplicarPreferencias();
  });
}

function configurarEventos() {
  buscar('#formularioAcceso').addEventListener('submit', iniciarSesion);
  buscar('#botonActualizar').addEventListener('click', actualizarTodo);
  buscar('#actualizarInicio').addEventListener('click', actualizarTodo);
  buscar('#botonSalir').addEventListener('click', () => {
    sessionStorage.removeItem('frioseguroClave');
    estado.clave = '';
    abrirAcceso();
  });
  buscar('#formularioAjustes').addEventListener('submit', guardarAjustes);
  buscarTodos('#formularioAjustes input').forEach(campo => campo.addEventListener('input', () => {
    estado.editando = true;
    ponerTexto('#mensajeAjustes', 'Tienes cambios sin guardar.');
  }));

  buscarTodos('.chipSugerencia').forEach(chip => chip.addEventListener('click', () => {
    buscar('#limiteTempMin').value = chip.dataset.min;
    buscar('#limiteTempMax').value = chip.dataset.max;
    buscar('#limitePuerta').value = chip.dataset.puerta;
    estado.editando = true;
    ponerTexto('#mensajeAjustes', 'Sugerencia aplicada. Presiona "Guardar ajustes" para confirmarla.');
  }));

  buscarTodos('#botonesPeriodo .opcionBoton').forEach(boton => boton.addEventListener('click', async () => {
    estado.periodo = boton.dataset.periodo;
    buscarTodos('#botonesPeriodo .opcionBoton').forEach(item => item.classList.toggle('activa', item === boton));
    try { await actualizarHistorial(); } catch (error) { mostrarAviso(error.message, 'error'); }
  }));
  buscarTodos('#filtrosAvisos .opcionBoton').forEach(boton => boton.addEventListener('click', () => {
    estado.filtro = boton.dataset.filtro;
    mostrarAvisos();
  }));

  window.addEventListener('hashchange', cambiarPaginaPorHash);
  window.addEventListener('focus', () => { if (estado.clave) actualizarTodo(); });
  setInterval(() => {
    if (document.visibilityState === 'visible' && estado.clave) actualizarTodo();
  }, 10000);
}

crearParticulasFrio();
aplicarPreferencias();
configurarPersonalizacion();
configurarEventos();
cambiarPaginaPorHash();

if (estado.clave) {
  cerrarAcceso();
  actualizarTodo();
} else {
  abrirAcceso();
}
