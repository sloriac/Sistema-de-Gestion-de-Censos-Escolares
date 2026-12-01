// RF-07: el Técnico DAE aprueba, rechaza y da seguimiento a los censos de sus centros.

const MIN_CARACTERES_MOTIVO = 10;
const VISTAS = ['inicio', 'censos', 'centro', 'reportes'];

// Categorías de la ERS
const NOMBRES_GRUPO = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    completado: 'Completado'
};

// Clase CSS (rf-07.css) de cada categoría
const CLASE_GRUPO = {
    pendiente: 'estado-pendiente',
    en_proceso: 'estado-en-proceso',
    completado: 'estado-completado'
};

// Estados reales que entrega el backend
const NOMBRES_ESTADO = {
    sin_iniciar: 'Sin iniciar',
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

// ---------- Estado de la pantalla ----------
let avance = [];            // GET /reportes/avance: todos los centros asignados, por período
let censos = [];            // GET /tecnico/censos: solo los centros que ya abrieron el censo
let datosCargados = false;
let censoActualId = null;   // _id del registro abierto en la vista de detalle

// ---------- Utilidades ----------
const $ = id => document.getElementById(id);

function normalizarTexto(texto) {
    return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function agruparEstado(estado) {
    if (estado === 'aprobado') return 'completado';
    if (estado === 'enviado' || estado === 'con_observaciones') return 'en_proceso';
    return 'pendiente'; // borrador, rechazado y sin_iniciar
}

function periodoActivo(periodo) {
    if (!periodo) return false;
    const ahora = new Date();
    return new Date(periodo.fechaApertura) <= ahora && ahora <= new Date(periodo.fechaCierre);
}

// Los modales se obtienen al usarlos
function obtenerModal(id) {
    return bootstrap.Modal.getOrCreateInstance($(id));
}

// tipo: "exito" | "error"
function mostrarToast(texto, tipo) {
    const toast = $('toast-mensaje');
    toast.classList.remove('text-bg-success', 'text-bg-danger');
    toast.classList.add(tipo === 'error' ? 'text-bg-danger' : 'text-bg-success');
    $('toast-texto').textContent = texto;
    bootstrap.Toast.getOrCreateInstance(toast, { delay: 6000 }).show();
}

function mostrarAvisoCarga(texto, tipo) {
    const aviso = $('aviso-carga');
    aviso.textContent = texto;
    aviso.className = 'alert alert-' + tipo;
    aviso.hidden = texto === '';
}

// ---------- Carga de datos ----------
async function cargarDatos() {
    [avance, censos] = await Promise.all([
        FormularioCensal.consultar('/reportes/avance'),
        FormularioCensal.consultar('/tecnico/censos')
    ]);
    datosCargados = true;
    llenarPeriodos();
}

// El reporte ya viene del período más reciente al más antiguo
function llenarPeriodos() {
    const selector = $('filtro-periodo');
    const anterior = selector.value;
    const periodos = [...new Set(avance.map(fila => fila.periodo))];

    selector.replaceChildren(...periodos.map(periodo => new Option(periodo, periodo)));
    if (periodos.includes(anterior)) selector.value = anterior;
}

function filasDelPeriodo() {
    return avance.filter(fila => fila.periodo === $('filtro-periodo').value);
}

// Une una fila del reporte con su registro (el que tiene el _id para revisarlo)
function buscarRegistro(fila) {
    return censos.find(censo =>
        censo.censoId?.periodo === fila.periodo && censo.centroEducativoId.codigo === fila.codigo);
}

function censoActual() {
    return censos.find(censo => censo._id === censoActualId);
}

// ---------- Vista 1: Inicio ----------
function mostrarInicio() {
    const filas = filasDelPeriodo();
    const cantidad = grupo => filas.filter(fila => agruparEstado(fila.estado) === grupo).length;
    const completados = cantidad('completado');
    const porcentaje = filas.length ? Math.round((completados / filas.length) * 100) : 0;

    $('resumen-total').textContent = filas.length;
    $('resumen-completado').textContent = completados;
    $('resumen-en-proceso').textContent = cantidad('en_proceso');
    $('resumen-pendiente').textContent = cantidad('pendiente');

    $('barra-general').style.width = porcentaje + '%';
    $('barra-general').textContent = porcentaje + '%';
    $('progreso-general').setAttribute('aria-valuenow', porcentaje);
}

// ---------- Vista 2: Lista de censos ----------
function mostrarLista() {
    const tbody = $('tbody-censos');
    tbody.replaceChildren();

    const texto = normalizarTexto($('buscador').value.trim());
    const grupo = $('filtro-estado').value;
    const asignados = filasDelPeriodo();

    const lista = asignados.filter(fila => {
        const coincideTexto = !texto ||
            normalizarTexto(fila.centro).includes(texto) ||
            normalizarTexto(fila.codigo).includes(texto);
        const coincideEstado = grupo === 'todos' || agruparEstado(fila.estado) === grupo;
        return coincideTexto && coincideEstado;
    });

    $('sin-resultados').hidden = lista.length > 0;
    $('contador-resultados').textContent = `Mostrando ${lista.length} de ${asignados.length} centros`;

    const plantilla = $('plantilla-censo');
    lista.forEach(fila => {
        const copia = plantilla.content.cloneNode(true);
        copia.querySelector('.centro-nombre').textContent = fila.centro;
        copia.querySelector('.centro-codigo').textContent = fila.codigo;

        const categoria = agruparEstado(fila.estado);
        const insignia = copia.querySelector('.centro-estado');
        insignia.textContent = NOMBRES_GRUPO[categoria];
        insignia.classList.add(CLASE_GRUPO[categoria]);
        copia.querySelector('.centro-estado-real').textContent = NOMBRES_ESTADO[fila.estado];

        // Sin registro no hay nada que revisar
        const registro = buscarRegistro(fila);
        const enlace = copia.querySelector('.centro-ver');
        if (registro) {
            enlace.href = `#/centro/${registro._id}`;
        } else {
            enlace.replaceWith('Sin censo abierto');
        }
        tbody.appendChild(copia);
    });
}

// ---------- Vista 3: Detalle del centro ----------
function mostrarDetalle(id) {
    const censo = censos.find(c => c._id === id);

    // El backend solo entrega centros asignados: si no está, no se puede ver
    censoActualId = censo ? censo._id : null;
    $('aviso-no-asignado').hidden = Boolean(censo);
    $('contenido-centro').hidden = !censo;
    if (!censo) return;

    const centro = censo.centroEducativoId;
    $('titulo-centro').textContent = `Vista de centros educativos - ${centro.nombre}`;
    $('detalle-codigo').textContent = centro.codigo;
    $('detalle-periodo').textContent = censo.censoId?.periodo ?? 'Sin período';

    const categoria = agruparEstado(censo.estado);
    const insignia = $('detalle-estado');
    insignia.textContent = NOMBRES_GRUPO[categoria];
    insignia.className = `badge ${CLASE_GRUPO[categoria]}`;
    $('detalle-estado-real').textContent = `(${NOMBRES_ESTADO[censo.estado]})`;

    $('detalle-fecha').textContent = FormularioCensal.formatearFecha(censo.ultimaModificacion);
    $('detalle-envio').textContent = censo.fechaEnvio
        ? FormularioCensal.formatearFecha(censo.fechaEnvio)
        : 'Aún no se ha enviado';

    $('enlace-inconsistencias').href = `rf-08.html?id=${encodeURIComponent(censo._id)}`;

    // Solo se revisa un censo "enviado" dentro del período
    const enviado = censo.estado === 'enviado';
    const activo = periodoActivo(censo.censoId);
    $('btn-aprobar').disabled = !(enviado && activo);
    $('btn-rechazar').disabled = !(enviado && activo);

    const ayuda = $('detalle-ayuda');
    ayuda.hidden = enviado && activo;
    if (!enviado) {
        ayuda.textContent = `Solo se pueden revisar censos en estado "Enviado". Estado actual: "${NOMBRES_ESTADO[censo.estado]}".`;
    } else if (!activo) {
        ayuda.textContent = 'El período censal no está activo: ya no se puede aprobar ni rechazar.';
    }

    mostrarObservaciones(censo.observaciones);
}

// Observaciones guardadas en el backend: son las que recibe el Director
function mostrarObservaciones(observaciones) {
    $('bloque-observaciones').hidden = observaciones.length === 0;

    const lista = $('lista-observaciones');
    lista.replaceChildren();

    const plantilla = $('plantilla-observacion');
    // Las más recientes primero
    [...observaciones].reverse().forEach(observacion => {
        const copia = plantilla.content.cloneNode(true);
        copia.querySelector('.observacion-mensaje').textContent = observacion.mensaje;
        copia.querySelector('.observacion-fecha').textContent =
            `Registrada el ${FormularioCensal.formatearFecha(observacion.fecha)}`;
        lista.appendChild(copia);
    });
}

// ---------- Modal: ver censo ----------
function abrirModalCenso() {
    const censo = censoActual();
    if (!censo) return;

    $('titulo-modal-censo').textContent = `Censo - ${censo.centroEducativoId.nombre}`;
    $('texto-modal-censo').textContent = censo.respuestas.length
        ? 'Respuestas registradas por el Director.'
        : 'Este censo todavía no tiene respuestas guardadas.';

    // { "Matrícula": [respuesta, respuesta], "Infraestructura": [...] }
    const secciones = new Map();
    censo.respuestas.forEach(respuesta => {
        if (!secciones.has(respuesta.seccion)) secciones.set(respuesta.seccion, []);
        secciones.get(respuesta.seccion).push(respuesta);
    });

    const contenedor = $('lista-secciones-censo');
    contenedor.replaceChildren();

    secciones.forEach((respuestas, nombre) => {
        const seccion = $('plantilla-seccion-censo').content.cloneNode(true);
        seccion.querySelector('.seccion-nombre').textContent = nombre;
        const lista = seccion.querySelector('.seccion-respuestas');

        respuestas.forEach(respuesta => {
            const item = $('plantilla-respuesta').content.cloneNode(true);
            item.querySelector('.respuesta-campo').textContent = respuesta.nombreCampo;
            item.querySelector('.respuesta-valor').textContent = respuesta.valor ?? 'Sin dato';
            lista.appendChild(item);
        });
        contenedor.appendChild(seccion);
    });

    obtenerModal('modal-censo').show();
}

// ---------- Aprobar y rechazar ----------
function abrirModalAprobar() {
    const censo = censoActual();
    if (!censo) return;

    $('texto-modal-aprobar').textContent =
        `¿Aprobar el censo de ${censo.centroEducativoId.nombre}? Su estado pasará a Completado. Esta acción no se puede deshacer.`;
    obtenerModal('modal-aprobar').show();
}

async function aprobarCenso() {
    const boton = $('btn-confirmar-aprobar');
    boton.disabled = true;
    try {
        await FormularioCensal.consultar(`/censos-centro/${censoActualId}/aprobar`, { method: 'PATCH' });
        mostrarToast('Censo aprobado. Estado: Completado.', 'exito');
    } catch (error) {
        mostrarToast(error.message, 'error');
    } finally {
        boton.disabled = false;
        obtenerModal('modal-aprobar').hide();
        // Se recarga también tras un error: el estado pudo cambiar en el servidor
        await actualizarPantalla();
    }
}

function mostrarErrorMotivo(texto) {
    $('motivo-rechazo').classList.toggle('is-invalid', texto !== '');
    $('error-motivo-rechazo').textContent = texto;
}

function abrirModalRechazo() {
    const censo = censoActual();
    if (!censo) return;

    $('texto-modal-rechazo').textContent =
        `${censo.centroEducativoId.nombre}. El motivo quedará visible para el Director. El rechazo no se puede deshacer.`;
    $('motivo-rechazo').value = '';
    mostrarErrorMotivo('');
    $('contador-motivo').textContent = '0 / 500';
    obtenerModal('modal-rechazo').show();
}

async function rechazarCenso() {
    const campo = $('motivo-rechazo');
    const motivo = campo.value.trim();

    if (motivo.length < MIN_CARACTERES_MOTIVO) {
        mostrarErrorMotivo(`Debe indicar el motivo del rechazo (mínimo ${MIN_CARACTERES_MOTIVO} caracteres).`);
        campo.focus();
        return;
    }

    const boton = $('btn-confirmar-rechazo');
    boton.disabled = true;
    try {
        await FormularioCensal.consultar(`/censos-centro/${censoActualId}/rechazar`, {
            method: 'PATCH',
            body: JSON.stringify({ motivo })
        });
        obtenerModal('modal-rechazo').hide();
        mostrarToast('Censo rechazado. El motivo quedó guardado para el Director.', 'exito');
        await actualizarPantalla();
    } catch (error) {
        // El modal sigue abierto para no perder el texto escrito
        mostrarErrorMotivo(error.message);
        await actualizarPantalla();
    } finally {
        boton.disabled = false;
    }
}

// ---------- Enrutador ----------
function navegar() {
    const [vista, parametro] = (location.hash || '#/inicio').replace('#/', '').split('/');
    const destino = VISTAS.includes(vista) ? vista : 'inicio';

    // Reportes no depende de los datos; las demás esperan a que carguen
    const listo = datosCargados || destino === 'reportes';
    VISTAS.forEach(nombre => { $('vista-' + nombre).hidden = !(listo && nombre === destino); });
    $('grupo-periodo').hidden = !(datosCargados && (destino === 'inicio' || destino === 'censos'));

    // Resaltar la opción activa del menú (el detalle cuenta como "Censos")
    const activa = destino === 'centro' ? 'censos' : destino;
    document.querySelectorAll('.menu-lateral a').forEach(enlace => {
        const esActivo = enlace.dataset.vista === activa;
        enlace.classList.toggle('active', esActivo);
        if (esActivo) enlace.setAttribute('aria-current', 'page');
        else enlace.removeAttribute('aria-current');
    });

    if (!datosCargados) return;
    if (destino === 'inicio') mostrarInicio();
    if (destino === 'censos') mostrarLista();
    if (destino === 'centro') mostrarDetalle(parametro);
}

// Pide los datos al backend y vuelve a dibujar la vista actual
async function actualizarPantalla() {
    try {
        await cargarDatos();
        mostrarAvisoCarga(avance.length ? '' : 'No tiene centros asignados o no hay períodos censales.', 'info');
    } catch (error) {
        mostrarAvisoCarga(error.message, 'danger');
    }
    navegar();
}

// ---------- Eventos ----------
function iniciarEventos() {
    window.addEventListener('hashchange', navegar);

    // Período, búsqueda y filtros
    $('filtro-periodo').addEventListener('change', navegar);
    $('buscador').addEventListener('input', mostrarLista);
    $('filtro-estado').addEventListener('change', mostrarLista);
    $('btn-limpiar-filtros').addEventListener('click', () => {
        $('filtro-estado').value = 'todos';
        $('buscador').value = '';
        mostrarLista();
    });

    // Detalle: acciones del técnico
    $('btn-ver-censo').addEventListener('click', abrirModalCenso);
    $('btn-rechazar').addEventListener('click', abrirModalRechazo);
    $('btn-aprobar').addEventListener('click', abrirModalAprobar);
    $('btn-confirmar-aprobar').addEventListener('click', aprobarCenso);
    $('btn-confirmar-rechazo').addEventListener('click', rechazarCenso);

    // Contador y limpieza del error mientras se escribe el motivo
    const campoMotivo = $('motivo-rechazo');
    campoMotivo.addEventListener('input', () => {
        $('contador-motivo').textContent = `${campoMotivo.value.length} / 500`;
        if (campoMotivo.value.trim().length >= MIN_CARACTERES_MOTIVO) mostrarErrorMotivo('');
    });
}

// ---------- Inicio ----------
iniciarEventos();
mostrarAvisoCarga('Cargando censos…', 'info');
navegar();
actualizarPantalla();
