// RF-08: el Técnico DAE registra inconsistencias de un censo y lo devuelve al Director.
const LONGITUD_MINIMA_DESCRIPCION = 10;
const PAGINA_CENSOS = 'rf-07.html#/censos';

const NOMBRES_ESTADO = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

// _id del censo del centro; llega en la URL: rf-08.html?id=...
const registroId = new URLSearchParams(location.search).get('id');

let censo = null;             // registro de GET /tecnico/censos
let inconsistencias = [];     // GET /censos-centro/:id/inconsistencias
let accionConfirmada = null;  // lo que se ejecuta al aceptar el modal

// Elementos de la página

const formularioInconsistencia = document.getElementById('formulario-inconsistencia');
const selectCampoAfectado = document.getElementById('campo-afectado');
const textareaDescripcion = document.getElementById('descripcion');
const contadorDescripcion = document.getElementById('contador-descripcion');
const grupoFormulario = document.getElementById('grupo-formulario');
const errorFormulario = document.getElementById('error-formulario');
const botonGuardar = document.getElementById('btn-guardar');
const tbodyInconsistencias = document.getElementById('tbody-inconsistencias');
const botonDevolver = document.getElementById('btn-devolver');
const botonConfirmar = document.getElementById('btn-confirmar');
const contenidoPagina = document.getElementById('contenido-pagina');
const avisoPagina = document.getElementById('aviso-pagina');

//  Utilidades

// El modal se obtiene al usarlo
function obtenerModal() {
    return bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-confirmar'));
}

function mostrarAvisoPagina(texto, tipo) {
    avisoPagina.textContent = texto;
    avisoPagina.className = 'alert alert-' + tipo;
    avisoPagina.hidden = texto === '';
}

// Badge del estado del censo: siempre con texto y color
function crearBadgeEstado(estado) {
    const badge = document.createElement('span');
    badge.className = 'badge badge-estado badge-estado-' + estado.replace(/_/g, '-');
    badge.textContent = NOMBRES_ESTADO[estado];
    return badge;
}

function mostrarToast(texto, tipo) {
    const toast = document.getElementById('toast-mensaje');
    document.getElementById('toast-texto').textContent = texto;
    toast.classList.toggle('text-bg-danger', tipo === 'error');
    toast.classList.toggle('text-bg-success', tipo !== 'error');
    bootstrap.Toast.getOrCreateInstance(toast, { delay: 6000 }).show();
}

// El error de un campo con id "x" va en "error-x"
function resaltarError(campo, mensaje) {
    campo.classList.remove('is-valid');
    campo.classList.add('is-invalid');
    document.getElementById('error-' + campo.id).textContent = mensaje;
}

function resaltarExito(campo) {
    campo.classList.remove('is-invalid');
    campo.classList.add('is-valid');
    document.getElementById('error-' + campo.id).textContent = '';
}

function aplicarValidacion(campo, mensajeError) {
    if (mensajeError !== '') {resaltarError(campo, mensajeError);}
    else {resaltarExito(campo);}
}

function limpiarValidacion(campo) {
    campo.classList.remove('is-valid', 'is-invalid');
    document.getElementById('error-' + campo.id).textContent = '';
}

// Errores del servidor que no pertenecen a un campo en particular
function mostrarErrorFormulario(texto) {
    errorFormulario.textContent = texto;
    errorFormulario.hidden = texto === '';
}

// Validaciones (devuelven '' si todo está bien)

function validarCampoAfectado(valor) {
    if (valor === '') {return 'Seleccione el campo donde está la inconsistencia.';}
    return '';
}

function validarDescripcion(texto) {
    if (texto === '') {return 'Describa qué está mal y cómo corregirlo.';}
    if (texto.length < LONGITUD_MINIMA_DESCRIPCION) {
        return `La descripción debe tener al menos ${LONGITUD_MINIMA_DESCRIPCION} caracteres.`;
    }
    return '';
}

//  Reglas

function periodoActivo(periodo) {
    if (!periodo) {return false;}
    const ahora = new Date();
    return new Date(periodo.fechaApertura) <= ahora && ahora <= new Date(periodo.fechaCierre);
}

// Solo se registra y se devuelve un censo "enviado" y dentro del período
function censoEnRevision() {
    return censo.estado === 'enviado' && periodoActivo(censo.censoId);
}

// Explica por qué el censo no se puede revisar
function motivoNoRevisable() {
    if (censo.estado !== 'enviado') {
        return `Este censo está en estado "${NOMBRES_ESTADO[censo.estado]}". Solo se pueden registrar inconsistencias mientras esté "Enviado".`;
    }
    return 'El período censal no está activo: ya no se pueden registrar inconsistencias.';
}

function contarPendientes() {
    return inconsistencias.filter((i) => i.estado === 'pendiente').length;
}

//  Carga de datos

// La cabecera sale de la lista del Técnico, que trae el nombre y código del centro
async function cargarDatos() {
    const censos = await FormularioCensal.consultar('/tecnico/censos');
    censo = censos.find((c) => c._id === registroId);
    if (!censo) {
        throw new Error('El censo no existe o su centro no está asignado a usted.');
    }
    inconsistencias = await FormularioCensal.consultar(`/censos-centro/${censo._id}/inconsistencias`);
}

//  Dibujar la pantalla

// Opciones: los nombres de campo (sin repetir) que el Director respondió
function llenarCamposAfectados() {
    const elegido = selectCampoAfectado.value;
    const nombres = [...new Set(censo.respuestas.map((r) => r.nombreCampo))];

    selectCampoAfectado.replaceChildren(
        new Option('Seleccione un campo', ''),
        ...nombres.map((nombre) => new Option(nombre, nombre))
    );
    if (nombres.includes(elegido)) {selectCampoAfectado.value = elegido;}
}

function dibujarCabecera() {
    document.getElementById('centro-nombre').textContent = censo.centroEducativoId.nombre;
    document.getElementById('centro-codigo').textContent = censo.centroEducativoId.codigo;
    document.getElementById('centro-periodo').textContent = censo.censoId?.periodo ?? 'Sin período';
    document.getElementById('centro-estado').replaceChildren(crearBadgeEstado(censo.estado));
    document.getElementById('centro-fecha').textContent = FormularioCensal.formatearFecha(censo.ultimaModificacion);

    const aviso = document.getElementById('aviso-no-revisable');
    grupoFormulario.disabled = !censoEnRevision();
    aviso.hidden = censoEnRevision();
    if (!censoEnRevision()) {aviso.textContent = motivoNoRevisable();}
}

function dibujarInconsistencias() {
    tbodyInconsistencias.replaceChildren();
    document.getElementById('sin-inconsistencias').hidden = inconsistencias.length > 0;

    // Las más recientes primero
    const ordenadas = [...inconsistencias].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    ordenadas.forEach((inconsistencia) => {
        const copia = document.getElementById('plantilla-inconsistencia').content.cloneNode(true);
        copia.querySelector('.inc-campo').textContent = inconsistencia.campoAfectado;
        copia.querySelector('.inc-descripcion').textContent = inconsistencia.descripcion;
        copia.querySelector('.inc-fecha').textContent = FormularioCensal.formatearFecha(inconsistencia.fecha);

        // El estado de la inconsistencia (pendiente o corregida) lleva texto y color
        const badge = copia.querySelector('.inc-estado');
        const corregida = inconsistencia.estado === 'corregida';
        badge.textContent = corregida ? 'Corregida' : 'Pendiente';
        badge.classList.add(corregida ? 'text-bg-success' : 'text-bg-warning');

        const botonCorregir = copia.querySelector('.inc-corregir');
        botonCorregir.dataset.id = inconsistencia._id;
        botonCorregir.hidden = corregida;

        tbodyInconsistencias.appendChild(copia);
    });
}

function dibujarBotonDevolver() {
    const pendientes = contarPendientes();
    const ayuda = document.getElementById('ayuda-devolver');

    botonDevolver.disabled = !(censoEnRevision() && pendientes > 0);

    if (!censoEnRevision()) {ayuda.textContent = 'El censo no está en revisión.';}
    else if (pendientes === 0) {ayuda.textContent = 'Registre al menos una inconsistencia para poder devolver el censo.';}
    else {ayuda.textContent = `${pendientes} inconsistencia(s) pendiente(s) de devolver al Director.`;}
}

function dibujarTodo() {
    llenarCamposAfectados();
    dibujarCabecera();
    dibujarInconsistencias();
    dibujarBotonDevolver();
}

// Pide los datos al backend y vuelve a dibujar
async function actualizarPantalla() {
    try {
        await cargarDatos();
        dibujarTodo();
        contenidoPagina.hidden = false;
        mostrarAvisoPagina('', 'info');
    } catch (error) {
        contenidoPagina.hidden = true;
        mostrarAvisoPagina(error.message, 'danger');
    }
}

function actualizarContador() {
    contadorDescripcion.textContent = `${textareaDescripcion.value.length} / ${textareaDescripcion.maxLength}`;
}

function limpiarFormulario() {
    selectCampoAfectado.value = '';
    textareaDescripcion.value = '';
    limpiarValidacion(selectCampoAfectado);
    limpiarValidacion(textareaDescripcion);
    mostrarErrorFormulario('');
    actualizarContador();
}

//  Acciones

async function guardarInconsistencia(evento) {
    evento.preventDefault();

    const campoAfectado = selectCampoAfectado.value;
    const descripcion = textareaDescripcion.value.trim();

    const errorCampo = validarCampoAfectado(campoAfectado);
    const errorDescripcion = validarDescripcion(descripcion);
    aplicarValidacion(selectCampoAfectado, errorCampo);
    aplicarValidacion(textareaDescripcion, errorDescripcion);
    mostrarErrorFormulario('');
    if (errorCampo !== '' || errorDescripcion !== '') {return;}

    botonGuardar.disabled = true;
    try {
        await FormularioCensal.consultar(`/censos-centro/${censo._id}/inconsistencias`, {
            method: 'POST',
            body: JSON.stringify({ campoAfectado, descripcion })
        });
        limpiarFormulario();
        mostrarToast('Inconsistencia registrada correctamente.');
    } catch (error) {
        mostrarErrorFormulario(error.message);
    }
    await actualizarPantalla();
    botonGuardar.disabled = false;
}

// Muestra el modal y guarda la acción que se ejecutará si se confirma
function pedirConfirmacion(titulo, texto, textoBoton, accion) {
    document.getElementById('titulo-modal-confirmar').textContent = titulo;
    document.getElementById('texto-modal-confirmar').textContent = texto;
    botonConfirmar.textContent = textoBoton;
    accionConfirmada = accion;
    obtenerModal().show();
}

// Envía la acción confirmada, avisa el resultado y recarga
async function ejecutarAccion(ruta, metodo, mensajeExito) {
    try {
        await FormularioCensal.consultar(ruta, { method: metodo });
        mostrarToast(mensajeExito);
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
    await actualizarPantalla();
}

//  Eventos

formularioInconsistencia.addEventListener('submit', guardarInconsistencia);
textareaDescripcion.addEventListener('input', actualizarContador);
document.getElementById('btn-cancelar').addEventListener('click', limpiarFormulario);

// Marcar como corregida (un solo escuchador para todos los botones de la tabla)
tbodyInconsistencias.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.inc-corregir');
    if (!boton) {return;}

    const inconsistencia = inconsistencias.find((i) => i._id === boton.dataset.id);
    pedirConfirmacion(
        'Marcar como corregida',
        `¿Marcar como corregida la inconsistencia del campo "${inconsistencia.campoAfectado}"? Esta acción no se puede deshacer.`,
        'Marcar corregida',
        () => ejecutarAccion(`/inconsistencias/${inconsistencia._id}`, 'PATCH', 'Inconsistencia marcada como corregida.')
    );
});

// Devolver con observaciones: primero se pide confirmación
botonDevolver.addEventListener('click', () => {
    pedirConfirmacion(
        'Devolver con observaciones',
        `Se devolverán ${contarPendientes()} inconsistencia(s) pendiente(s) al Director de ${censo.centroEducativoId.nombre}. El censo pasará al estado "Con observaciones".`,
        'Devolver',
        () => ejecutarAccion(
            `/censos-centro/${censo._id}/inconsistencias/devolver-con-observaciones`,
            'POST',
            'Censo devuelto al Director con observaciones.'
        )
    );
});

botonConfirmar.addEventListener('click', () => {
    const accion = accionConfirmada;
    accionConfirmada = null; // evita ejecutarla dos veces con doble clic
    obtenerModal().hide();
    accion?.();
});

//  Inicio
actualizarContador();

if (registroId) {
    actualizarPantalla();
} else {
    mostrarAvisoPagina('No se indicó el censo a revisar. Volviendo a la lista de censos…', 'warning');
    setTimeout(() => location.replace(PAGINA_CENSOS), 2500);
}
